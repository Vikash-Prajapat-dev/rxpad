import { describe, expect, it, vi } from "vitest";

const db = vi.hoisted(() => ({
  patient: { findMany: vi.fn(), update: vi.fn() },
  prescription: { update: vi.fn() },
  $transaction: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ prisma: db }));

import { summarise } from "@/lib/report-summary";
import { anonymiseOldPatients, retentionDays } from "@/lib/retention";

describe("report summary", () => {
  const item = (genericName: string, drugId: string | null = null) => ({ genericName, drugId });
  const report = summarise(
    [
      { day: "2026-12-20", items: [item("paracetamol", "d1"), item("Dolo")] },
      { day: "2026-12-19", items: [item("herbal mix")] },
      { day: "2026-12-20", items: [item("cetirizine")] },
    ],
    { dolo: "paracetamol" },
    new Set(["paracetamol", "cetirizine"]),
  );

  it("counts prescriptions per day, oldest first", () => {
    expect(report.total).toBe(3);
    expect(report.perDay).toEqual([
      { day: "2026-12-19", count: 1 },
      { day: "2026-12-20", count: 2 },
    ]);
  });

  it("counts a brand under its generic", () => {
    expect(report.topDrugs[0]).toEqual({ name: "paracetamol", count: 2 });
  });

  it("separates generic, brand-only and unlisted entries", () => {
    expect(report.entries).toEqual({ generic: 2, brand: 1, unlisted: 1 });
  });
});

describe("retention", () => {
  it.each([
    [undefined, 365],
    ["", 365],
    ["730", 730],
    ["1", null],
    ["0", null],
    ["abc", null],
  ])("reads RETENTION_DAYS=%j as %j", (value, days) => {
    expect(retentionDays(value)).toBe(days);
  });

  it("removes name, phone and allergies, also from locked copies", async () => {
    db.patient.findMany.mockResolvedValue([
      {
        id: "p1",
        prescriptions: [
          { id: "rx1", snapshot: { patient: { name: "Asha", age: 40, allergies: ["sulfa"] }, clinic: { name: "C" } } },
          { id: "draft", snapshot: null },
        ],
      },
    ]);
    const ids = await anonymiseOldPatients(365, new Date("2026-12-20T00:00:00Z"));

    expect(ids).toEqual(["p1"]);
    const cutoff = new Date("2025-12-20T00:00:00Z");
    expect(db.patient.findMany.mock.calls[0][0].where).toMatchObject({
      anonymised: false,
      createdAt: { lt: cutoff },
      prescriptions: { none: { OR: [{ createdAt: { gte: cutoff } }, { printedAt: { gte: cutoff } }] } },
    });
    expect(db.patient.update.mock.calls[0][0].data).toEqual({ name: "Anonymised", phone: "", allergies: [], anonymised: true });
    expect(db.prescription.update).toHaveBeenCalledTimes(1);
    expect(db.prescription.update.mock.calls[0][0].data.snapshot).toEqual({
      patient: { name: "Anonymised", age: 40, allergies: [] },
      clinic: { name: "C" },
    });
  });
});
