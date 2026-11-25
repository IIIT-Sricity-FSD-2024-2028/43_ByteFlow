import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { DecisionReasonDto } from "./dto/submit-verification.dto";

/**
 * Contract tests for the reject / request-info bodies.
 *
 * The browser workflow exposed that these routes validated against a DTO that
 * required `action`, so the documented payload (just a reason) was rejected
 * with "action must be one of ...". These tests pin the real contract.
 */
describe("DecisionReasonDto", () => {
  async function errorsFor(payload: any) {
    const dto = plainToInstance(DecisionReasonDto, payload);
    return validate(dto, { whitelist: true, forbidNonWhitelisted: true });
  }

  it("accepts an information request with only a reason", async () => {
    expect(await errorsFor({ infoRequestReason: "Upload a clearer CCA scan." })).toHaveLength(0);
  });

  it("accepts a rejection with only a reason", async () => {
    expect(await errorsFor({ rejectionReason: "Degree does not match." })).toHaveLength(0);
  });

  it("accepts reviewer notes alongside a reason", async () => {
    expect(
      await errorsFor({ infoRequestReason: "Missing page 2.", reviewerNotes: "Checked v1." }),
    ).toHaveLength(0);
  });

  it("rejects a stray action field (the route decides the action)", async () => {
    const errors = await errorsFor({ action: "APPROVED", infoRequestReason: "x" });
    expect(errors.some((e) => e.property === "action")).toBe(true);
  });

  it("rejects an over-long reason", async () => {
    const errors = await errorsFor({ rejectionReason: "x".repeat(2001) });
    expect(errors.some((e) => e.property === "rejectionReason")).toBe(true);
  });
});
