import { describe, expect, it } from "vitest";
import { checkTransition, missingForSubmit, isOverdue } from "../workflow";
import { dueDatesFor } from "../schedule";

const task = (status: any) => ({ status, templateRole: "customer_service" as const, ownerUserId: 5, approverUserId: 9 });

describe("workflow", () => {
  it("owner can submit but not approve", () => {
    expect(checkTransition({ to: "submitted", actor: { id: 5, role: "customer_service" }, task: task("in_progress") }).ok).toBe(true);
    expect(checkTransition({ to: "approved", actor: { id: 5, role: "customer_service" }, task: task("submitted") }).ok).toBe(false);
  });
  it("only the named approver approves", () => {
    expect(checkTransition({ to: "approved", actor: { id: 9, role: "admin_manager" }, task: task("submitted") }).ok).toBe(true);
    expect(checkTransition({ to: "approved", actor: { id: 8, role: "admin_manager" }, task: task("submitted") }).ok).toBe(false);
    expect(checkTransition({ to: "approved", actor: { id: 1, role: "system_admin" }, task: task("submitted") }).ok).toBe(true);
  });
  it("cannot approve before submit; return needs comment", () => {
    expect(checkTransition({ to: "approved", actor: { id: 9, role: "admin_manager" }, task: task("in_progress") }).ok).toBe(false);
    expect(checkTransition({ to: "returned", actor: { id: 9, role: "admin_manager" }, task: task("submitted") }).ok).toBe(false);
    expect(checkTransition({ to: "returned", actor: { id: 9, role: "admin_manager" }, task: task("submitted"), comment: "ناقص" }).ok).toBe(true);
  });
  it("blocked needs reason; approved is final", () => {
    expect(checkTransition({ to: "blocked", actor: { id: 5, role: "customer_service" }, task: task("in_progress") }).ok).toBe(false);
  });
  it("submission requires the exact links and fields", () => {
    const links = [{ key: "sheet", label: "شيت الردود" }];
    const fields = [{ key: "n", label: "العدد", type: "number" as const }];
    expect(missingForSubmit({ links, fields, linkValues: {}, formData: {} }).length).toBe(2);
    expect(missingForSubmit({ links, fields, linkValues: { sheet: "not a url" }, formData: { n: 3 } })[0]).toContain("غير صحيح");
    expect(missingForSubmit({ links, fields, linkValues: { sheet: "https://x.co/a" }, formData: { n: 0 } })).toEqual([]);
  });
  it("reopen is for approver/sysadmin only", () => {
    expect(checkTransition({ to: "in_progress", actor: { id: 5, role: "customer_service" }, task: task("approved") }).ok).toBe(false);
    expect(checkTransition({ to: "in_progress", actor: { id: 9, role: "admin_manager" }, task: task("approved") }).ok).toBe(true);
    expect(checkTransition({ to: "in_progress", actor: { id: 1, role: "system_admin" }, task: task("submitted") }).ok).toBe(true);
  });
  it("overdue", () => {
    expect(isOverdue("2026-12-05", "in_progress", "2026-12-06")).toBe(true);
    expect(isOverdue("2026-12-05", "approved", "2026-12-06")).toBe(false);
  });
});

describe("schedule", () => {
  it("daily covers 2..31 Dec", () => {
    expect(dueDatesFor({ recurrence: "daily" }).length).toBe(30);
  });
  it("weekly sundays and neighbours", () => {
    expect(dueDatesFor({ recurrence: "weekly_sunday" })).toEqual(["2026-12-06", "2026-12-13", "2026-12-20", "2026-12-27"]);
    expect(dueDatesFor({ recurrence: "weekly_saturday" })[0]).toBe("2026-12-05");
    expect(dueDatesFor({ recurrence: "monday_after_sunday" })[3]).toBe("2026-12-28");
    expect(dueDatesFor({ recurrence: "event" })).toEqual([]);
  });
});

describe("per-branch breakdown", () => {
  const links = [{ key: "receipt", label: "إيصال" }];
  const fields = [{ key: "n", label: "العدد", type: "number" as const }];
  const branches = [{ id: 1, name: "النزهة" }, { id: 2, name: "الدمام" }];
  it("needs every branch complete", () => {
    const m = missingForSubmit({ links, fields, linkValues: {}, formData: {}, perBranch: true, branches, branchData: { "1": { receipt: "https://a.co/x", n: 5 } } });
    expect(m.length).toBe(2);
    expect(m[0]).toContain("الدمام");
  });
  it("passes when all branches are filled", () => {
    const bd = { "1": { receipt: "https://a.co/x", n: 5 }, "2": { receipt: "https://a.co/y", n: 3 } };
    expect(missingForSubmit({ links, fields, linkValues: {}, formData: {}, perBranch: true, branches, branchData: bd })).toEqual([]);
  });
});
