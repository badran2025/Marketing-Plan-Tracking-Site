import { describe, expect, it } from "vitest";
import { canTransitionTaskStatus, isTaskOverdue } from "../workflow";
import { planDateSchema, saudiMobileSchema } from "../validation";

describe("Task Status Workflow & Two-Tier Approval", () => {
  const staffActor = { id: 1, role: "branch_staff" as const, canApprove: false, approvalLevel: "none" as const };
  const marketingApprover = { id: 2, role: "marketing_manager" as const, canApprove: true, approvalLevel: "initial" as const };
  const adminApprover = { id: 3, role: "admin_manager" as const, canApprove: true, approvalLevel: "final" as const };

  it("allows owner to start and submit with evidence", () => {
    const start = canTransitionTaskStatus({
      from: "not_started",
      to: "in_progress",
      actor: staffActor,
      taskRole: "branch_staff",
    });
    expect(start.allowed).toBe(true);

    const submitNoEvidence = canTransitionTaskStatus({
      from: "in_progress",
      to: "submitted",
      actor: staffActor,
      taskRole: "branch_staff",
    });
    expect(submitNoEvidence.allowed).toBe(false);

    const submitWithEvidence = canTransitionTaskStatus({
      from: "in_progress",
      to: "submitted",
      actor: staffActor,
      taskRole: "branch_staff",
      evidenceNotes: "تم تسليم 12 تقييم",
    });
    expect(submitWithEvidence.allowed).toBe(true);
  });

  it("prevents non-approver from approving or closing", () => {
    const res = canTransitionTaskStatus({
      from: "submitted",
      to: "approved_closed",
      actor: staffActor,
      taskRole: "branch_staff",
    });
    expect(res.allowed).toBe(false);
  });

  it("enforces initial approval by Marketing Manager and final approval by Admin Manager", () => {
    const initial = canTransitionTaskStatus({
      from: "submitted",
      to: "initial_approved",
      actor: marketingApprover,
      taskRole: "branch_staff",
    });
    expect(initial.allowed).toBe(true);

    const marketingFinal = canTransitionTaskStatus({
      from: "initial_approved",
      to: "approved_closed",
      actor: marketingApprover,
      taskRole: "branch_staff",
    });
    expect(marketingFinal.allowed).toBe(false);

    const adminFinal = canTransitionTaskStatus({
      from: "initial_approved",
      to: "approved_closed",
      actor: adminApprover,
      taskRole: "branch_staff",
    });
    expect(adminFinal.allowed).toBe(true);
  });

  it("requires mandatory comment when returning for correction", () => {
    const noComment = canTransitionTaskStatus({
      from: "submitted",
      to: "returned_for_correction",
      actor: marketingApprover,
      taskRole: "branch_staff",
    });
    expect(noComment.allowed).toBe(false);

    const withComment = canTransitionTaskStatus({
      from: "submitted",
      to: "returned_for_correction",
      actor: marketingApprover,
      taskRole: "branch_staff",
      comment: "يرجى إرفاق صورة الكرت",
    });
    expect(withComment.allowed).toBe(true);
  });

  it("computes overdue correctly", () => {
    expect(isTaskOverdue("2026-12-03", "in_progress", "2026-12-05")).toBe(true);
    expect(isTaskOverdue("2026-12-03", "approved_closed", "2026-12-05")).toBe(false);
    expect(isTaskOverdue("2026-12-06", "in_progress", "2026-12-05")).toBe(false);
  });
});

describe("Validation Schemas", () => {
  it("validates Saudi mobile numbers", () => {
    expect(saudiMobileSchema.safeParse("0551234567").success).toBe(true);
    expect(saudiMobileSchema.safeParse("+966551234567").success).toBe(true);
    expect(saudiMobileSchema.safeParse("12345").success).toBe(false);
  });

  it("validates dates within Dec 2 - Dec 31, 2026", () => {
    expect(planDateSchema.safeParse("2026-12-02").success).toBe(true);
    expect(planDateSchema.safeParse("2026-12-31").success).toBe(true);
    expect(planDateSchema.safeParse("2026-12-01").success).toBe(false);
    expect(planDateSchema.safeParse("2027-01-01").success).toBe(false);
  });
});
