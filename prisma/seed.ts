import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const DEMO_EMAIL = "demo@example.com";
const DEMO_PASSWORD = "demo-password";
const DEMO_ACCOUNTS = [
  { name: "Checking", accountNumber: "0001-CHK", balance: "5000.00" },
  { name: "Savings", accountNumber: "0002-SAV", balance: "12000.00" },
  { name: "Petty Cash", accountNumber: "0003-PET", balance: "300.00" },
];

// Safe to run more than once: it never creates a second demo Company or a
// second copy of a Bank Account, and it leaves existing balances alone.
async function main() {
  const company = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: {},
    create: {
      email: DEMO_EMAIL,
      name: "Demo Company",
      password: await bcrypt.hash(DEMO_PASSWORD, 12),
    },
  });

  for (const account of DEMO_ACCOUNTS) {
    const existing = await prisma.bankAccount.findFirst({
      where: { ownerId: company.id, name: account.name },
    });
    if (!existing) {
      await prisma.bankAccount.create({
        data: { ...account, ownerId: company.id },
      });
    }
  }

  console.log(`Seeded ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
}

main()
  .catch((e) => {
    console.error("Error during seeding:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
