/** Demo mode: what it locks, and the guards on the reset that deletes everything. */
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session", () => ({ getCurrentUser: async () => ({ id: "a", role: "ADMIN" }) }));
vi.mock("@/lib/db", () => ({ prisma: {} }));

import { assertNotDemo, withRole } from "@/lib/api";
import { isDemoPhone } from "@/lib/demo";
import { resetDemo } from "@/lib/demo-reset";

afterEach(() => vi.unstubAllEnvs());

/** Records every table that gets emptied. */
function fakeDb(otherClinics: number) {
  const deleted: string[] = [];
  const table = (name: string) => ({
    deleteMany: async () => void deleted.push(name),
    createMany: async () => ({ count: 0 }),
    upsert: async () => ({}),
    count: async () => (name === "clinic" ? otherClinics : 0),
  });
  const tx = Object.fromEntries(
    ["auditLog", "prescriptionItem", "prescription", "template", "patient", "interactionHint", "drug", "user", "clinic"].map(
      (name) => [name, table(name)],
    ),
  );
  const db = { ...tx, $transaction: async (work: (t: unknown) => Promise<void>) => work(tx) };
  return { db: db as never, deleted };
}

describe("resetDemo", () => {
  it("does nothing outside demo mode", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    const { db, deleted } = fakeDb(0);
    await expect(resetDemo(db)).rejects.toThrow("Not in demo mode");
    expect(deleted).toEqual([]);
  });

  it("does nothing if the database holds a real clinic", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    const { db, deleted } = fakeDb(1);
    await expect(resetDemo(db)).rejects.toThrow("not the demo");
    expect(deleted).toEqual([]);
  });

  it("empties every table in a demo", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    const { db, deleted } = fakeDb(0);
    await resetDemo(db);
    expect(deleted).toHaveLength(9);
  }, 20_000);
});

describe("GET /api/cron/demo-reset", () => {
  const secret = "s".repeat(32);
  const call = async (header?: string) => {
    const { GET } = await import("@/app/api/cron/demo-reset/route");
    return (await GET(new Request("http://demo.test", { headers: header ? { authorization: header } : {} }))).status;
  };

  it("does not exist outside demo mode, even with the right secret", async () => {
    vi.stubEnv("CRON_SECRET", secret);
    expect(await call(`Bearer ${secret}`)).toBe(404);
  });

  it("does not exist without a long enough secret", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("CRON_SECRET", "short");
    expect(await call("Bearer short")).toBe(404);
  });

  it("refuses a missing or wrong secret", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    vi.stubEnv("CRON_SECRET", secret);
    expect(await call()).toBe(401);
    expect(await call("Bearer wrong")).toBe(401);
  });
});

describe("demo locks", () => {
  const handler = withRole(["ADMIN"], async () => {
    assertNotDemo();
    return new Response("done");
  });
  const call = () => handler(new Request("http://demo.test", { method: "POST" }), { params: Promise.resolve({}) });

  it("refuses the change in demo mode only", async () => {
    expect((await call()).status).toBe(200);
    vi.stubEnv("DEMO_MODE", "true");
    const response = await call();
    expect(response.status).toBe(403);
    expect((await response.json()).error.code).toBe("DEMO_LOCKED");
  });

  it("exempts only demo accounts from the sign-in lock", () => {
    expect(isDemoPhone("9000000002")).toBe(false);
    vi.stubEnv("DEMO_MODE", "true");
    expect(isDemoPhone("9000000002")).toBe(true);
    expect(isDemoPhone("9876543210")).toBe(false);
  });
});
