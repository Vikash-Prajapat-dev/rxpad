/**
 * The starter and demo data, used by `prisma db seed` and by the demo's nightly
 * reset. Imports are relative so the seed script can load this file.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Prisma, PrismaClient, Role, Sex } from "@prisma/client";
import { parseDrugCsv, parseHintCsv } from "./seed-csv";

type Db = PrismaClient | Prisma.TransactionClient;

export const DEMO_CLINIC_ID = "demo-clinic";

export const DEMO_USERS: {
  name: string;
  phone: string;
  role: Role;
  qualification?: string;
  registrationNo?: string;
}[] = [
  { name: "Demo Admin", phone: "9000000001", role: "ADMIN" },
  { name: "Dr. Asha Verma (Demo)", phone: "9000000002", role: "DOCTOR", qualification: "MBBS, MD (Medicine)", registrationNo: "DEMO-0001" },
  { name: "Dr. Rahul Nair (Demo)", phone: "9000000003", role: "DOCTOR", qualification: "MBBS, DCH", registrationNo: "DEMO-0002" },
  { name: "Dr. Imran Shaikh (Demo)", phone: "9000000004", role: "DOCTOR", qualification: "MBBS, MS (Orthopaedics)", registrationNo: "DEMO-0003" },
  { name: "Demo Assistant", phone: "9000000005", role: "ASSISTANT" },
];

// Invented people. Phone numbers start with 00000 so they can never be real.
const PATIENT_NAMES = [
  "Aarav Testwala", "Diya Sampleton", "Kabir Demoji", "Ananya Mockar", "Vihaan Trialkar",
  "Ishita Placeholder", "Arjun Namuna", "Meera Udaharan", "Reyansh Testani", "Saanvi Demopur",
  "Aditya Sampat Demo", "Kiara Mockwani", "Rohan Trialia", "Priya Namunekar", "Dev Fictora",
  "Nisha Testergaonkar", "Manav Demowal", "Riya Sampleshwar", "Yash Mockjee", "Tara Fictani",
  "Harsh Trialwala", "Pooja Demoskar", "Nikhil Testpande", "Sneha Mockraj", "Om Fictkumar",
  "Lata Sampledevi", "Suresh Demolal", "Farida Testbano", "Gurpreet Mocksingh", "Joseph Fictdsouza",
];

const readSeedFile = (name: string) =>
  readFileSync(join(process.cwd(), "prisma", "seed-data", name), "utf8");

/** Drug list and interaction hints. Rows that exist are left alone. */
export async function seedCatalogue(db: Db) {
  const drugs = await db.drug.createMany({ data: parseDrugCsv(readSeedFile("drugs.csv")), skipDuplicates: true });
  const hints = await db.interactionHint.createMany({
    data: parseHintCsv(readSeedFile("interaction-hints.csv")),
    skipDuplicates: true,
  });
  return { drugs: drugs.count, hints: hints.count };
}

export async function seedDemoClinic(db: Db, passwordHash: () => Promise<string>) {
  await db.clinic.upsert({
    where: { id: DEMO_CLINIC_ID },
    update: {},
    create: {
      id: DEMO_CLINIC_ID,
      name: "RxPad Demo Clinic",
      address: "1 Example Road, Sample Nagar, Jaipur 302000",
      phone: "0000000000",
      footer: "Demo data only",
    },
  });

  let users = 0;
  const existing = await db.user.count({ where: { phone: { in: DEMO_USERS.map((user) => user.phone) } } });
  if (existing < DEMO_USERS.length) {
    const hash = await passwordHash();
    const added = await db.user.createMany({
      data: DEMO_USERS.map((user) => ({ ...user, clinicId: DEMO_CLINIC_ID, passwordHash: hash })),
      skipDuplicates: true,
    });
    users = added.count;
  }

  const patients = await db.patient.createMany({
    data: PATIENT_NAMES.map((name, i) => ({
      id: `demo-patient-${i + 1}`,
      clinicId: DEMO_CLINIC_ID,
      name,
      phone: `00000${String(i + 1).padStart(5, "0")}`,
      age: 6 + ((i * 7) % 70),
      sex: (i % 2 === 0 ? "MALE" : "FEMALE") satisfies Sex,
      allergies: i % 9 === 0 ? ["amoxicillin"] : [],
      consentAt: new Date(),
    })),
    skipDuplicates: true,
  });
  return { users, patients: patients.count };
}
