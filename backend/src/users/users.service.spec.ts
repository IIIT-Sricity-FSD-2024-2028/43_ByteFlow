import { buildDisplayName } from "./name.utils";

describe("buildDisplayName", () => {
  it("keeps a single-word name from being duplicated", () => {
    expect(buildDisplayName("Ananya", "", "Ananya")).toBe("Ananya");
    expect(buildDisplayName("Ananya", "Ananya", "Ananya")).toBe("Ananya");
  });

  it("joins first and last names without repeating the same value", () => {
    expect(buildDisplayName("Ananya", "Verma", "Ananya Verma")).toBe(
      "Ananya Verma",
    );
  });
});
