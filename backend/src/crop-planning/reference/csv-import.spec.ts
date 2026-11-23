import { convertCalendars, convertCosts, convertCrops, monthDay, parseCsv } from "./csv-import";

describe("Crop reference CSV import", () => {
  it("parses quoted fields, commas and newlines", () => {
    const rows = parseCsv('name,notes,source_title,source_url\r\n"Foxtail millet","a, ""b""\nc",TNAU,https://x.test\n');
    expect(rows).toEqual([{ name: "Foxtail millet", notes: 'a, "b"\nc', source_title: "TNAU", source_url: "https://x.test" }]);
  });

  it("reads month-day in several forms", () => {
    expect(monthDay("06-15", false)).toBe("06-15");
    expect(monthDay("6/5", false)).toBe("06-05");
    expect(monthDay("June", false)).toBe("06-01");
    expect(monthDay("Feb", true)).toBe("02-28");
    expect(monthDay("Jun 31", false)).toBeNull();
  });

  it("rejects rows without a source", () => {
    const { rows, errors } = convertCrops([{ name: "Foxtail millet", family: "Poaceae", source_title: "", source_url: "" }]);
    expect(rows).toHaveLength(0);
    expect(errors[0]).toMatch(/source/);
  });

  it("converts calendar rows and keeps national rows provisional", () => {
    const ids = new Set(["rice"]);
    const { rows, errors } = convertCalendars(
      [
        { crop: "Rice", level: "district", state: "Punjab", districts: "Ludhiana;Patiala", season: "Kharif", sow_start: "Jun 15", sow_end: "Jul 15", source_title: "PAU", source_url: "https://pau.test" },
        { crop: "rice", level: "national", season: "Kharif", sow_start: "06-01", sow_end: "07-31", source_title: "X", source_url: "https://x.test" },
        { crop: "wheat", season: "Rabi", sow_start: "11-01", sow_end: "11-30", source_title: "X", source_url: "https://x.test" },
      ],
      ids,
    );
    expect(rows[0]).toMatchObject({ cropId: "rice", districts: ["Ludhiana", "Patiala"], sowStart: "06-15", sowEnd: "07-15", provisional: false });
    expect(rows[1]).toMatchObject({ state: null, provisional: true });
    expect(errors[0]).toMatch(/unknown crop/);
  });

  it("converts cost rows with components", () => {
    const { rows } = convertCosts(
      [{ crop_id: "rice", state: "Punjab", cost_year: "2023-24", per_hectare: "60000", seed: "3000", labour: "20000", source_title: "CACP", source_url: "https://cacp.test" }],
      new Set(["rice"]),
    );
    expect(rows[0]).toMatchObject({ perHectare: 60000, components: { seed: 3000, labour: 20000 } });
  });
});
