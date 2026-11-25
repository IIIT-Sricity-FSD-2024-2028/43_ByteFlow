import { sanitizeUser } from "./user-sanitize.utils";

describe("sanitizeUser", () => {
  it("removes credentials and the private workplace location from a user payload", () => {
    const sanitized = sanitizeUser({
      id: 42,
      name: "Supervisor",
      password: "hashed",
      generatedPassword: "plain",
      resetTokenHash: "hash",
      workplaceLatitude: "15.8281234",
      workplaceLongitude: "78.0373456",
      workplaceAccuracyM: "12.5",
      workplaceAddress: "Plot 14, Market Road",
      workplaceLocality: "Rampur",
      workplaceCity: "Sricity",
      workplaceDistrict: "Tirupati",
      workplaceState: "Andhra Pradesh",
      workplacePin: "518001",
      workplaceSource: "GPS",
      workplaceConfirmed: true,
      workplaceSetAt: new Date("2026-01-01T00:00:00Z"),
      serviceRadiusKm: "12.0",
    });

    expect(sanitized).toEqual({ id: 42, name: "Supervisor" });
  });

  it("leaves harmless user fields untouched", () => {
    const sanitized = sanitizeUser({ id: 7, role: "Farmer", name: "Demo" });
    expect(sanitized).toEqual({ id: 7, role: "Farmer", name: "Demo" });
  });
});
