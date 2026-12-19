/**
 * Safe to run more than once: rows that already exist are left as they are,
 * so edits made in the app are never overwritten.
 */
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient, type Role, type Sex } from "@prisma/client";
import bcrypt from "bcryptjs";
import { parseDrugCsv, parseHintCsv } from "../src/lib/seed-csv";

const prisma = new PrismaClient();
const CLINIC_ID = "demo-clinic";

const readSeedFile = (name: string) =>
  readFileSync(join(__dirname, "seed-data", name), "utf8");

const USERS: {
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

function initialPassword() {
  const chosen = process.env.SEED_PASSWORD;
  if (chosen && chosen.length < 8) {
    throw new Error("SEED_PASSWORD must be at least 8 characters");
  }
  return { chosen: Boolean(chosen), password: chosen || randomBytes(9).toString("base64url") };
}

const passwordNote = ({ chosen, password }: ReturnType<typeof initialPassword>) =>
  chosen ? "The password is SEED_PASSWORD from .env." : `Password (shown only once): ${password}`;

async function createFirstAdmin() {
  if ((await prisma.user.count({ where: { role: "ADMIN" } })) > 0) return;
  const phone = process.env.ADMIN_PHONE ?? "";
  if (!/^\d{10}$/.test(phone)) {
    throw new Error("Set ADMIN_PHONE in .env to a 10 digit number to create the first admin");
  }
  const initial = initialPassword();
  const clinic = await prisma.clinic.create({
    data: { name: "My Clinic", address: "Set the address", phone },
  });
  await prisma.user.create({
    data: {
      clinicId: clinic.id,
      name: "Admin",
      phone,
      role: "ADMIN",
      passwordHash: await bcrypt.hash(initial.password, 12),
    },
  });
  console.log(`Admin created for phone ${phone}. ${passwordNote(initial)}`);
}

async function main() {
  const drugs = parseDrugCsv(readSeedFile("drugs.csv"));
  const hints = parseHintCsv(readSeedFile("interaction-hints.csv"));

  const addedDrugs = await prisma.drug.createMany({ data: drugs, skipDuplicates: true });
  const addedHints = await prisma.interactionHint.createMany({ data: hints, skipDuplicates: true });
  console.log(`Drugs added: ${addedDrugs.count}. Interaction hints added: ${addedHints.count}.`);

  if (process.env.SEED_DEMO === "false") {
    console.log("SEED_DEMO=false: skipped demo clinic, users and patients.");
    await createFirstAdmin();
    return;
  }

  await prisma.clinic.upsert({
    where: { id: CLINIC_ID },
    update: {},
    create: {
      id: CLINIC_ID,
      name: "RxPad Demo Clinic",
      address: "1 Example Road, Sample Nagar, Jaipur 302000",
      phone: "0000000000",
      footer: "Demo data only",
    },
  });

  const existingUsers = await prisma.user.count({
    where: { phone: { in: USERS.map((user) => user.phone) } },
  });
  if (existingUsers < USERS.length) {
    const initial = initialPassword();
    const passwordHash = await bcrypt.hash(initial.password, 12);
    const added = await prisma.user.createMany({
      data: USERS.map((user) => ({ ...user, clinicId: CLINIC_ID, passwordHash })),
      skipDuplicates: true,
    });
    console.log(`Demo users added: ${added.count} (phones ${USERS[0].phone} to ${USERS.at(-1)?.phone}).`);
    console.log(passwordNote(initial));
  }

  const addedPatients = await prisma.patient.createMany({
    data: PATIENT_NAMES.map((name, i) => ({
      id: `demo-patient-${i + 1}`,
      clinicId: CLINIC_ID,
      name: `${name}`,
      phone: `00000${String(i + 1).padStart(5, "0")}`,
      age: 6 + ((i * 7) % 70),
      sex: (i % 2 === 0 ? "MALE" : "FEMALE") satisfies Sex,
      allergies: i % 9 === 0 ? ["amoxicillin"] : [],
      consentAt: new Date(),
    })),
    skipDuplicates: true,
  });
  console.log(`Demo patients added: ${addedPatients.count}.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
