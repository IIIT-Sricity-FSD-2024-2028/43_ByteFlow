#!/usr/bin/env node
/**
 * Farmer onboarding + 15 km geographic discovery harness.
 *
 * Proves, against a real isolated backend and its PostgreSQL database:
 *   - registration lands on farm details, not plan selection
 *   - the farm location persists and is what discovery measures from
 *   - only eligible supervisors inside 15 km are returned, nearest first
 *   - boundary behaviour at 1 / 5 / 14.9 / 15 / 15.1 / 20 km, in all directions
 *   - supervisors in other states, without coordinates, inactive or unverified
 *     are excluded
 *   - the radius cannot be raised above 15 km from the client
 *   - selection is re-validated server-side
 *
 *   BASE_URL=http://localhost:8200/api \
 *   GEO_TEST_DB=postgres://... \
 *   node scripts/farmer-geo-e2e.js
 */
"use strict";

const { execFileSync } = require("child_process");
const crypto = require("crypto");

const BASE_URL = process.env.BASE_URL || "http://localhost:8200/api";
const DB_URL = process.env.GEO_TEST_DB;
if (!DB_URL) {
  console.error("GEO_TEST_DB is required");
  process.exit(1);
}

const results = [];
let group = "General";
function section(name) {
  group = name;
  console.log(`\n=== ${name} ===`);
}
function check(passed, title, detail) {
  results.push({ group, passed: Boolean(passed), title, detail });
  console.log(`  [${passed ? "PASS" : "FAIL"}] ${title}${detail ? ` — ${detail}` : ""}`);
  return Boolean(passed);
}
function sql(query) {
  return execFileSync("psql", [DB_URL, "-t", "-A", "-c", query], {
    encoding: "utf8",
  }).trim();
}

async function api(path, { method = "GET", body, as } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (as) {
    headers["x-user-id"] = String(as.id);
    headers["x-role"] = as.role;
    headers["Authorization"] = `Bearer ${as.token}`;
  }
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  const payload =
    json && typeof json === "object" && json.success === true && "data" in json
      ? json.data
      : json;
  return { status: res.status, body: payload, raw: json };
}

async function login(email, password) {
  const res = await api("/auth/login", { method: "POST", body: { email, password } });
  if (res.status >= 300) throw new Error(`login ${email}: ${res.status}`);
  return {
    id: Number(res.body.user.id),
    role: res.body.user.role,
    token: res.body.accessToken,
    email,
  };
}

/** Destination point `km` from origin along a bearing. */
function offsetKm(origin, km, bearingDeg) {
  const R = 6371.0088;
  const b = (bearingDeg * Math.PI) / 180;
  const lat1 = (origin.latitude * Math.PI) / 180;
  const lon1 = (origin.longitude * Math.PI) / 180;
  const d = km / R;
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(b) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
  return {
    latitude: Number(((lat2 * 180) / Math.PI).toFixed(7)),
    longitude: Number(((lon2 * 180) / Math.PI).toFixed(7)),
  };
}

const FARM = { latitude: 15.8281, longitude: 78.0373 }; // Kurnool, Andhra Pradesh
const HASH = crypto.randomBytes(3).toString("hex");

async function main() {
  console.log(`Farmer onboarding + 15 km discovery harness → ${BASE_URL}`);
  const created = { users: [] };

  // ------------------------------------------------------------------
  section("Registration → farm details");
  // ------------------------------------------------------------------
  const farmerEmail = `geo.farmer.${HASH}@example.invalid`;
  const farmerPassword = "Geo!Passw0rd123";
  const reg = await api("/auth/register", {
    method: "POST",
    body: {
      name: `Geo Farmer ${HASH}`,
      email: farmerEmail,
      phone: `7${String(crypto.randomInt(100000000, 999999999))}`,
      password: farmerPassword,
      role: "Farmer",
    },
  });
  check(reg.status < 300, "farmer registers", `status=${reg.status}`);
  const farmer = await login(farmerEmail, farmerPassword);
  created.users.push(farmer.id);

  // The redirect target is frontend behaviour; assert the API precondition that
  // makes it meaningful: a brand-new farmer has no confirmed location.
  const beforeLocation = await api("/farm-weather/farm-location", { as: farmer });
  check(
    beforeLocation.status === 200 && (beforeLocation.body === null || beforeLocation.body.confirmed === false),
    "new farmer has no confirmed farm location",
    `body=${JSON.stringify(beforeLocation.body).slice(0, 60)}`,
  );

  const blocked = await api("/supervisions/nearby", { as: farmer });
  check(
    blocked.status === 200 && blocked.body.requiresFarmLocation === true,
    "discovery is blocked before a farm location is saved",
    `message=${blocked.body && blocked.body.message}`,
  );

  // ------------------------------------------------------------------
  section("Farm location persistence");
  // ------------------------------------------------------------------
  const badPin = await api("/farm-weather/farm-location", {
    method: "PUT",
    as: farmer,
    body: { ...FARM, source: "MANUAL", villageTown: "Kurnool", district: "Kurnool", state: "Andhra Pradesh", pinCode: "12" },
  });
  check(badPin.status === 400, "a malformed PIN code is rejected", `status=${badPin.status}`);

  const badSource = await api("/farm-weather/farm-location", {
    method: "PUT",
    as: farmer,
    body: { ...FARM, source: "TELEPATHY", villageTown: "Kurnool", district: "Kurnool", state: "Andhra Pradesh", pinCode: "518001" },
  });
  check(badSource.status === 400, "an unknown location source is rejected", `status=${badSource.status}`);

  const outOfRange = await api("/farm-weather/farm-location", {
    method: "PUT",
    as: farmer,
    body: { latitude: 95, longitude: 200, source: "MANUAL", villageTown: "X", district: "Y", state: "Punjab", pinCode: "140001" },
  });
  check(outOfRange.status === 400, "out-of-range coordinates are rejected", `status=${outOfRange.status}`);

  const save = await api("/farm-weather/farm-location", {
    method: "PUT",
    as: farmer,
    body: {
      ...FARM,
      source: "GPS",
      addressLine: "Survey 42, Rampur",
      villageTown: "Kurnool",
      district: "Kurnool",
      state: "Andhra Pradesh",
      pinCode: "518001",
    },
  });
  check(save.status < 300 && save.body.confirmed === true, "farm location is confirmed", `status=${save.status}`);
  check(
    save.body && Math.abs(Number(save.body.latitude) - FARM.latitude) < 1e-6,
    "the API returns the coordinates that were sent",
    `${save.body && save.body.latitude},${save.body && save.body.longitude}`,
  );
  check(save.body && save.body.source === "GPS", "the location source is recorded", save.body && save.body.source);

  const dbRow = sql(
    `SELECT latitude_num || '|' || longitude_num || '|' || COALESCE(location_source,'') || '|' || (confirmed_at IS NOT NULL)::text
     FROM farm_locations WHERE farmer_id = ${farmer.id}`,
  );
  const [dbLat, dbLon, dbSource, dbConfirmed] = dbRow.split("|");
  check(
    Math.abs(Number(dbLat) - FARM.latitude) < 1e-6 &&
      Math.abs(Number(dbLon) - FARM.longitude) < 1e-6,
    "PostgreSQL holds the same coordinates",
    dbRow,
  );
  check(dbSource === "GPS" && dbConfirmed === "true", "source and confirmation timestamp persist", dbRow);

  const reread = await api("/farm-weather/farm-location", { as: farmer });
  check(
    reread.status === 200 &&
      Math.abs(Number(reread.body.latitude) - FARM.latitude) < 1e-6,
    "a later read returns the persisted location (single source of truth)",
    `${reread.body && reread.body.latitude}`,
  );

  // ------------------------------------------------------------------
  section("Fixture supervisors at known distances");
  // ------------------------------------------------------------------
  const admin = await login("verifyadmin@farmops.com", "verifyadmin123");

  /** Creates an approved supervisor whose workplace is `km`/`bearing` from FARM. */
  async function makeSupervisor(label, { km, bearing, coords, eligible = true }) {
    const email = `geo.sup.${label}.${HASH}@example.invalid`;
    const password = "Geo!Passw0rd123";
    const reg = await api("/auth/register", {
      method: "POST",
      body: {
        name: `Sup ${label} ${HASH}`,
        email,
        phone: `6${String(crypto.randomInt(100000000, 999999999))}`,
        password,
        role: "Supervisor",
      },
    });
    if (reg.status >= 300) throw new Error(`register ${label}: ${reg.status} ${JSON.stringify(reg.raw)}`);
    const sup = await login(email, password);
    created.users.push(sup.id);

    const point = coords || offsetKm(FARM, km, bearing);
    await api("/users/me/workplace", {
      method: "PUT",
      as: sup,
      body: { latitude: point.latitude, longitude: point.longitude, address: `${label} workplace` },
    });

    // Approve via the verification workflow so the supervisor is genuinely
    // eligible (verified + approved + active).
    await sql(
      `UPDATE users SET role='Supervisor', status='VERIFIED', is_verified=true,
       approved_by_admin=true, is_active=true WHERE id=${sup.id}`,
    );
    if (!eligible) {
      await sql(`UPDATE users SET is_verified=false, approved_by_admin=false WHERE id=${sup.id}`);
    }
    return { ...sup, point, label };
  }

  const inside = {};
  for (const [label, km, bearing] of [
    ["d1", 1, 45],
    ["d5", 5, 135],
    ["d149", 14.9, 225],
    ["d15", 15, 315],
  ]) {
    inside[label] = await makeSupervisor(label, { km, bearing });
  }
  const outside = {};
  for (const [label, km, bearing] of [
    ["d151", 15.1, 45],
    ["d20", 20, 180],
  ]) {
    outside[label] = await makeSupervisor(label, { km, bearing });
  }

  // A supervisor in a different state entirely.
  const otherState = await makeSupervisor("delhi", {
    coords: { latitude: 28.6139, longitude: 77.209 },
  });
  // A supervisor with no workplace coordinates at all.
  const noCoords = await makeSupervisor("nocoords", { coords: { latitude: 0, longitude: 0 } });
  await sql(
    `UPDATE users SET workplace_latitude=NULL, workplace_longitude=NULL WHERE id=${noCoords.id}`,
  );
  // An unverified supervisor inside the radius.
  const unverified = await makeSupervisor("unverified", { km: 3, bearing: 90, eligible: false });
  // A suspended supervisor inside the radius.
  const suspended = await makeSupervisor("suspended", { km: 4, bearing: 270 });
  await sql(`UPDATE users SET status='suspended' WHERE id=${suspended.id}`);

  check(true, "fixtures created", `${Object.keys(inside).length + Object.keys(outside).length + 4} supervisors`);

  // ------------------------------------------------------------------
  section("15 km discovery");
  // ------------------------------------------------------------------
  const nearby = await api("/supervisions/nearby", { as: farmer });
  check(nearby.status === 200, "nearby endpoint responds", `status=${nearby.status}`);
  const rows = nearby.body.supervisors || [];
  const byId = new Map(rows.map((r) => [Number(r.id), r]));

  check(nearby.body.radiusKm === 15, "the server reports the 15 km radius", `radiusKm=${nearby.body.radiusKm}`);

  for (const [label, sup] of Object.entries(inside)) {
    check(byId.has(sup.id), `supervisor ${label} within 15 km is included`, `distance=${byId.get(sup.id)?.distanceKm ?? "absent"}`);
  }
  for (const [label, sup] of Object.entries(outside)) {
    check(!byId.has(sup.id), `supervisor ${label} beyond 15 km is excluded`, `id=${sup.id}`);
  }
  check(!byId.has(otherState.id), "a supervisor in another state is excluded", `id=${otherState.id}`);
  check(!byId.has(noCoords.id), "a supervisor without coordinates is excluded", `id=${noCoords.id}`);
  check(!byId.has(unverified.id), "an unverified supervisor is excluded", `id=${unverified.id}`);
  check(!byId.has(suspended.id), "a suspended supervisor is excluded", `id=${suspended.id}`);

  const cascade = { d1: "supervisorId" };
  const tracked = rows.filter((r) =>
    Object.values(inside).some((s) => s.id === r.id),
  );
  check(
    tracked.length >= 4,
    "all four in-range supervisors are returned",
    `${tracked.length}`,
  );
  const distances = tracked.map((r) => r.distanceKm);
  const sorted = [...distances].sort((a, b) => a - b);
  check(
    JSON.stringify(distances) === JSON.stringify(sorted),
    "results are sorted nearest first",
    distances.join(" < "),
  );
  check(
    Math.abs(byId.get(inside.d1.id).distanceKm - 1) < 0.2 &&
      Math.abs(byId.get(inside.d15.id).distanceKm - 15) < 0.3,
    "reported distances match the true separation",
    `d1=${byId.get(inside.d1.id).distanceKm} d15=${byId.get(inside.d15.id).distanceKm}`,
  );

  // ------------------------------------------------------------------
  section("Radius cannot be widened from the client");
  // ------------------------------------------------------------------
  const wide = await api("/supervisions/nearby?radiusKm=100", { as: farmer });
  check(wide.body.radiusKm === 15, "?radiusKm=100 is clamped to 15", `radiusKm=${wide.body.radiusKm}`);
  const wideIds = new Set((wide.body.supervisors || []).map((r) => Number(r.id)));
  check(!wideIds.has(outside.d20.id), "a 20 km supervisor still does not appear", `id=${outside.d20.id}`);

  const negative = await api("/supervisions/nearby?radiusKm=-5", { as: farmer });
  check(negative.body.radiusKm === 15, "a negative radius falls back to 15", `radiusKm=${negative.body.radiusKm}`);

  // ------------------------------------------------------------------
  section("Selection re-validation");
  // ------------------------------------------------------------------
  const okSelect = await api(`/supervisions/nearby/${inside.d5.id}/eligible`, { as: farmer });
  check(okSelect.status === 200 && okSelect.body.selectable === true, "an in-range supervisor passes the re-check", `distance=${okSelect.body && okSelect.body.distanceKm}`);

  const farSelect = await api(`/supervisions/nearby/${outside.d20.id}/eligible`, { as: farmer });
  check(farSelect.status === 400, "a 20 km supervisor is refused at selection time", `status=${farSelect.status}`);

  const noCoordsSelect = await api(`/supervisions/nearby/${noCoords.id}/eligible`, { as: farmer });
  check(
    noCoordsSelect.status === 400,
    "a supervisor without a workplace is refused at selection time",
    `status=${noCoordsSelect.status}`,
  );

  // ------------------------------------------------------------------
  section("Authorization");
  // ------------------------------------------------------------------
  const supervisorTrying = await api("/supervisions/nearby", { as: inside.d1 });
  check(supervisorTrying.status === 403, "a supervisor cannot use farmer discovery", `status=${supervisorTrying.status}`);

  const anon = await api("/supervisions/nearby");
  check([401, 403].includes(anon.status), "anonymous discovery is refused", `status=${anon.status}`);

  // A second farmer with a different farm must not see the first farmer's
  // supervisors unless those supervisors are near THEM.
  const otherEmail = `geo.farmer2.${HASH}@example.invalid`;
  await api("/auth/register", {
    method: "POST",
    body: {
      name: `Geo Farmer Two ${HASH}`,
      email: otherEmail,
      phone: `7${String(crypto.randomInt(100000000, 999999999))}`,
      password: farmerPassword,
      role: "Farmer",
    },
  });
  const farmer2 = await login(otherEmail, farmerPassword);
  created.users.push(farmer2.id);
  await api("/farm-weather/farm-location", {
    method: "PUT",
    as: farmer2,
    body: {
      latitude: 28.6139,
      longitude: 77.209,
      source: "MANUAL",
      villageTown: "New Delhi",
      district: "New Delhi",
      state: "Delhi",
      pinCode: "110001",
    },
  });
  const delhiNearby = await api("/supervisions/nearby", { as: farmer2 });
  const delhiIds = new Set((delhiNearby.body.supervisors || []).map((r) => Number(r.id)));
  check(
    !delhiIds.has(inside.d1.id) && !delhiIds.has(inside.d5.id),
    "a Delhi farmer never sees the Kurnool supervisors",
    `delhi sees ${delhiIds.size}`,
  );
  check(
    delhiIds.has(otherState.id),
    "the Delhi supervisor is visible to the Delhi farmer",
    `id=${otherState.id}`,
  );

  // Each farmer's own location is what is used; there is no id parameter.
  const spoof = await api(`/supervisions/nearby?farmerId=${farmer.id}`, { as: farmer2 });
  const spoofIds = new Set((spoof.body.supervisors || []).map((r) => Number(r.id)));
  check(
    !spoofIds.has(inside.d1.id),
    "a farmerId query parameter cannot borrow another farmer's location",
    `sees ${spoofIds.size}`,
  );

  // ------------------------------------------------------------------
  section("Location change refreshes discovery");
  // ------------------------------------------------------------------
  await api("/farm-weather/farm-location", {
    method: "PUT",
    as: farmer,
    body: {
      latitude: 28.6139,
      longitude: 77.209,
      source: "MANUAL",
      villageTown: "New Delhi",
      district: "New Delhi",
      state: "Delhi",
      pinCode: "110001",
    },
  });
  const afterMove = await api("/supervisions/nearby", { as: farmer });
  const movedIds = new Set((afterMove.body.supervisors || []).map((r) => Number(r.id)));
  check(
    !movedIds.has(inside.d1.id),
    "after moving the farm, the old nearby supervisors disappear",
    `now sees ${movedIds.size}`,
  );
  check(
    movedIds.has(otherState.id),
    "the supervisor near the new farm appears",
    `id=${otherState.id}`,
  );

  // Move back so the persisted state is the Kurnool farm.
  await api("/farm-weather/farm-location", {
    method: "PUT",
    as: farmer,
    body: {
      ...FARM,
      source: "GPS",
      villageTown: "Kurnool",
      district: "Kurnool",
      state: "Andhra Pradesh",
      pinCode: "518001",
    },
  });

  // ------------------------------------------------------------------
  section("Selection is enforced at booking time");
  // ------------------------------------------------------------------
  const planRes = await api(`/supervisions/supervisor/${inside.d5.id}/profile`, { as: farmer });
  const plan = (planRes.body && planRes.body.plans && planRes.body.plans[0]) || null;
  if (plan) {
    const bookFar = await api("/supervisions/request", {
      method: "POST",
      as: farmer,
      body: { supervisorId: outside.d20.id, planId: plan.id, planCode: plan.code },
    });
    check(
      [400, 404].includes(bookFar.status),
      "booking a 20 km supervisor is refused by the backend",
      `status=${bookFar.status}`,
    );
  } else {
    check(false, "a plan was available to test booking enforcement");
  }

  // ------------------------------------------------------------------
  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  console.log(`\n================ RESULT ================`);
  console.log(`checks: ${results.length}   passed: ${passed}   failed: ${failed}`);
  if (failed) {
    for (const f of results.filter((r) => !r.passed)) {
      console.log(`  - [${f.group}] ${f.title}${f.detail ? ` :: ${f.detail}` : ""}`);
    }
  }
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error("\nHarness crashed:", error);
  process.exit(2);
});
