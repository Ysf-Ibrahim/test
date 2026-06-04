import { assertStatusTransition, canAccessRequest } from "../../src/services/workflow.service";

describe("assertStatusTransition", () => {
  it("allows the phase 1 happy path", () => {
    expect(() => assertStatusTransition("started", "answers_validated")).not.toThrow();
    expect(() => assertStatusTransition("answers_validated", "draft_generated")).not.toThrow();
    expect(() => assertStatusTransition("draft_generated", "submitted_to_office")).not.toThrow();
    expect(() => assertStatusTransition("submitted_to_office", "approved_by_office")).not.toThrow();
    expect(() => assertStatusTransition("approved_by_office", "archived")).not.toThrow();
  });

  it("rejects signing and review-era transitions not in phase 1", () => {
    expect(() => assertStatusTransition("started", "submitted_to_office")).toThrow(
      "Cannot transition request from started to submitted_to_office"
    );
    expect(() => assertStatusTransition("archived", "draft_generated")).toThrow(
      "Cannot transition request from archived to draft_generated"
    );
  });
});

describe("canAccessRequest", () => {
  it("allows owners and Innovation Center admins", () => {
    expect(canAccessRequest({ id: "user-1", role: "inventor" }, { userId: "user-1" })).toBe(true);
    expect(
      canAccessRequest({ id: "admin-1", role: "innovation_center_admin" }, { userId: "user-1" })
    ).toBe(true);
  });

  it("denies another end user's request", () => {
    expect(canAccessRequest({ id: "user-2", role: "founder" }, { userId: "user-1" })).toBe(false);
  });
});
