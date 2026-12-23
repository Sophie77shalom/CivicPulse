import { describe, expect, it } from "vitest";
import { apiError } from "@/lib/api/errors";
import { ReportError } from "@/lib/reports/service";

describe("apiError", () => {
  it("maps a ReportError to its status and field errors", async () => {
    const response = apiError(
      new ReportError("Check the action details.", 422, { type: "Required" }),
    );
    expect(response.status).toBe(422);
    await expect(response.json()).resolves.toEqual({
      error: "Check the action details.",
      fieldErrors: { type: "Required" },
    });
  });

  it("recognizes a ReportError copy from another bundle chunk", async () => {
    const foreign = Object.assign(new Error("Already resolved."), {
      name: "ReportError",
      status: 409,
    });
    expect(foreign instanceof ReportError).toBe(false);
    const response = apiError(foreign);
    expect(response.status).toBe(409);
    await expect(response.json()).resolves.toEqual({
      error: "Already resolved.",
      fieldErrors: {},
    });
  });
});
