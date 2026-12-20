/** Every API route, called as each role. Data access is mocked out. */
import { readdirSync } from "node:fs";
import type { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ user: null as null | { id: string; role: string } }));
vi.mock("@/lib/session", () => ({ getCurrentUser: async () => session.user }));
vi.mock("@/lib/audit", () => ({ audit: async () => {} }));
vi.mock("@/lib/warnings", () => ({ warningsFor: async () => [] }));
vi.mock("@/lib/reports", () => ({
  reportSummary: async () => ({ from: "a", to: "b" }),
  prescriptionsCsv: async () => ({ csv: "", count: 0, from: "a", to: "b" }),
}));
vi.mock("@/lib/patient-data", () => ({
  exportPatient: async () => ({}),
  deletePatient: async () => ({ prescriptions: 0 }),
}));
vi.mock("@/lib/db", () => ({
  prisma: {
    drug: { create: async () => ({}), update: async () => ({}) },
    interactionHint: { create: async () => ({}), update: async () => ({}), delete: async () => ({}) },
  },
}));
vi.mock("@/lib/drugs", () => ({
  MAX_CSV_BYTES: 500_000,
  searchDrugs: async () => [],
  importDrugCsv: async () => ({ added: 0, updated: 0 }),
  listTemplates: async () => [],
  addFavourite: async () => ({}),
  removeTemplate: async () => {},
  saveTemplate: async () => ({}),
}));

vi.mock("@/lib/patients", () => ({ searchPatients: async () => [], createPatient: async () => ({}) }));
vi.mock("@/lib/prescriptions", () => ({
  createPrescription: async () => ({}),
  updatePrescription: async () => ({}),
  lockPrescription: async () => ({}),
  revisePrescription: async () => ({}),
  discardRevision: async () => {},
}));

import * as patients from "@/app/api/patients/route";
import * as prescriptions from "@/app/api/prescriptions/route";
import * as prescription from "@/app/api/prescriptions/[id]/route";
import * as hints from "@/app/api/hints/route";
import * as hint from "@/app/api/hints/[id]/route";
import * as print from "@/app/api/prescriptions/[id]/print/route";
import * as revise from "@/app/api/prescriptions/[id]/revise/route";
import * as summary from "@/app/api/reports/summary/route";
import * as csvExport from "@/app/api/export/prescriptions.csv/route";
import * as patientById from "@/app/api/patients/[id]/route";
import * as patientExport from "@/app/api/patients/[id]/export/route";
import * as drugs from "@/app/api/drugs/route";
import * as drug from "@/app/api/drugs/[id]/route";
import * as drugImport from "@/app/api/drugs/import/route";
import * as templates from "@/app/api/templates/route";
import * as template from "@/app/api/templates/[id]/route";

type Handler = (request: Request, context: { params: Promise<any> }) => Promise<Response>;

const EVERYONE: Role[] = ["ADMIN", "DOCTOR", "ASSISTANT"];
const newDrug = JSON.stringify({ genericName: "x", strength: "1 mg", form: "TABLET" });

const newPatient = JSON.stringify({ name: "A", phone: "9000000000", age: 30, sex: "MALE", consent: true });
const draft = JSON.stringify({ patientId: "p1", items: [] });

const newHint = JSON.stringify({ drugAGeneric: "a", drugBGeneric: "b", severity: "INFO", message: "m" });
const lockBody = JSON.stringify({ updatedAt: "2026-12-20T10:00:00.000Z" });

const routes: { name: string; method: string; handler: Handler; allowed: Role[]; body?: string }[] = [
  { name: "GET /api/drugs", method: "GET", handler: drugs.GET, allowed: EVERYONE },
  { name: "POST /api/drugs", method: "POST", handler: drugs.POST, allowed: ["ADMIN"], body: newDrug },
  { name: "PATCH /api/drugs/:id", method: "PATCH", handler: drug.PATCH, allowed: ["ADMIN"], body: "{}" },
  { name: "POST /api/drugs/import", method: "POST", handler: drugImport.POST, allowed: ["ADMIN"], body: "a" },
  { name: "GET /api/templates", method: "GET", handler: templates.GET, allowed: ["DOCTOR"] },
  {
    name: "POST /api/templates",
    method: "POST",
    handler: templates.POST,
    allowed: ["DOCTOR"],
    body: JSON.stringify({ kind: "FAVOURITE", drugId: "d1" }),
  },
  { name: "POST /api/hints", method: "POST", handler: hints.POST, allowed: ["ADMIN"], body: newHint },
  { name: "PATCH /api/hints/:id", method: "PATCH", handler: hint.PATCH, allowed: ["ADMIN"], body: newHint },
  { name: "DELETE /api/hints/:id", method: "DELETE", handler: hint.DELETE, allowed: ["ADMIN"] },
  {
    name: "POST /api/prescriptions/:id/print",
    method: "POST",
    handler: print.POST,
    allowed: ["DOCTOR"],
    body: lockBody,
  },
  { name: "POST /api/prescriptions/:id/revise", method: "POST", handler: revise.POST, allowed: ["DOCTOR"] },
  { name: "DELETE /api/prescriptions/:id", method: "DELETE", handler: prescription.DELETE, allowed: ["DOCTOR"] },
  { name: "GET /api/reports/summary", method: "GET", handler: summary.GET, allowed: ["ADMIN", "DOCTOR"] },
  { name: "GET /api/export/prescriptions.csv", method: "GET", handler: csvExport.GET, allowed: ["ADMIN", "DOCTOR"] },
  { name: "GET /api/patients/:id/export", method: "GET", handler: patientExport.GET, allowed: ["ADMIN", "DOCTOR"] },
  { name: "DELETE /api/patients/:id", method: "DELETE", handler: patientById.DELETE, allowed: ["ADMIN"] },
  { name: "DELETE /api/templates/:id", method: "DELETE", handler: template.DELETE, allowed: ["DOCTOR"] },
  { name: "GET /api/patients", method: "GET", handler: patients.GET, allowed: EVERYONE },
  { name: "POST /api/patients", method: "POST", handler: patients.POST, allowed: EVERYONE, body: newPatient },
  {
    name: "POST /api/prescriptions",
    method: "POST",
    handler: prescriptions.POST,
    allowed: ["DOCTOR", "ASSISTANT"],
    body: draft,
  },
  {
    name: "PATCH /api/prescriptions/:id",
    method: "PATCH",
    handler: prescription.PATCH,
    allowed: ["DOCTOR", "ASSISTANT"],
    body: draft,
  },
];

const call = (route: (typeof routes)[number], headers: Record<string, string> = {}) =>
  route.handler(
    new Request("http://clinic.test/api", {
      method: route.method,
      body: route.body,
      headers: { host: "clinic.test", ...headers },
    }),
    { params: Promise.resolve({ id: "1" }) },
  );

beforeEach(() => {
  session.user = null;
});

describe.each(routes)("$name", (route) => {
  it("refuses a visitor who is not signed in", async () => {
    expect((await call(route)).status).toBe(401);
  });

  it.each(EVERYONE)("applies the rule for %s", async (role) => {
    session.user = { id: "u1", role };
    const { status } = await call(route);
    if (route.allowed.includes(role)) expect([200, 201]).toContain(status);
    else expect(status).toBe(403);
  });
});

describe("cross-site requests", () => {
  const post = routes[1];

  it("refuses a write from another origin", async () => {
    session.user = { id: "u1", role: "ADMIN" };
    expect((await call(post, { origin: "http://evil.test" })).status).toBe(403);
    expect((await call(post, { origin: "http://clinic.test" })).status).toBe(201);
  });
});

it("covers every API route file", () => {
  const files = (readdirSync("src/app/api", { recursive: true }) as string[])
    .map((path) => path.replaceAll("\\", "/"))
    .filter((path) => path.endsWith("route.ts"))
    .sort();
  expect(files).toEqual([
    "auth/[...nextauth]/route.ts", // public: sign in
    "cron/demo-reset/route.ts", // demo only: CRON_SECRET, tested in demo.test.ts
    "drugs/[id]/route.ts",
    "drugs/import/route.ts",
    "drugs/route.ts",
    "export/prescriptions.csv/route.ts",
    "health/route.ts", // public: health check
    "hints/[id]/route.ts",
    "hints/route.ts",
    "patients/[id]/export/route.ts",
    "patients/[id]/route.ts",
    "patients/route.ts",
    "prescriptions/[id]/print/route.ts",
    "prescriptions/[id]/revise/route.ts",
    "prescriptions/[id]/route.ts",
    "prescriptions/route.ts",
    "reports/summary/route.ts",
    "templates/[id]/route.ts",
    "templates/route.ts",
  ]);
});
