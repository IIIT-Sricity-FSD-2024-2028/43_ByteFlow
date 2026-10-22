import { evaluateAttendanceLocation, haversineMeters } from "./location.util";

describe("Attendance location verification (Feature 6)", () => {
  const farm = { latitude: 13.6288, longitude: 79.4192, radiusMeters: 150 };

  it("computes the haversine distance between two nearby points", () => {
    // ~111 m north of the farm centre (0.001 degrees latitude).
    const distance = haversineMeters(
      { latitude: farm.latitude, longitude: farm.longitude },
      { latitude: farm.latitude + 0.001, longitude: farm.longitude },
    );
    expect(distance).toBeGreaterThan(105);
    expect(distance).toBeLessThan(118);
  });

  it("verifies a position inside the radius with good accuracy", () => {
    const result = evaluateAttendanceLocation(farm, {
      latitude: farm.latitude + 0.0005,
      longitude: farm.longitude,
      accuracy: 20,
    });
    expect(result.status).toBe("verified");
    expect(result.distanceMeters).toBeGreaterThan(45);
    expect(result.distanceMeters).toBeLessThan(65);
  });

  it("flags a position outside the radius", () => {
    const result = evaluateAttendanceLocation(farm, {
      latitude: farm.latitude + 0.01,
      longitude: farm.longitude,
      accuracy: 15,
    });
    expect(result.status).toBe("outside_radius");
    expect(result.distanceMeters).toBeGreaterThan(1000);
  });

  it("flags accuracy larger than the radius", () => {
    const result = evaluateAttendanceLocation(farm, {
      latitude: farm.latitude,
      longitude: farm.longitude,
      accuracy: 500,
    });
    expect(result.status).toBe("low_accuracy");
  });

  it("reports not_configured when the farm has no coordinates", () => {
    const result = evaluateAttendanceLocation(null, { latitude: 1, longitude: 1, accuracy: 5 });
    expect(result.status).toBe("not_configured");
    expect(result.message).toMatch(/configured/i);
  });

  it("reports permission_denied / timeout / unavailable without claiming verification", () => {
    expect(evaluateAttendanceLocation(farm, undefined, "permission_denied").status).toBe("permission_denied");
    expect(evaluateAttendanceLocation(farm, undefined, "timeout").status).toBe("timeout");
    expect(evaluateAttendanceLocation(farm, undefined, "unavailable").status).toBe("location_unavailable");
  });

  it("reports location_unavailable when no coordinates were captured", () => {
    expect(evaluateAttendanceLocation(farm, undefined, undefined).status).toBe("location_unavailable");
  });

  it("rejects nonsensical coordinates instead of verifying them", () => {
    expect(
      evaluateAttendanceLocation(farm, { latitude: 999, longitude: 0, accuracy: 5 }).status,
    ).toBe("invalid_location");
    expect(
      evaluateAttendanceLocation(farm, { latitude: 0, longitude: 999, accuracy: 5 }).status,
    ).toBe("invalid_location");
  });
});
