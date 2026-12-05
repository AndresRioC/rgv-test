import { PrismaClient } from "@prisma/client/extension";

const prisma = new PrismaClient();
async function main() {
  console.log("Seeding database...");
  await prisma.user.createMany({
    data: [
      {
        name: "John Doe",
        email: "john.doe@example.com",
        bankAccounts: {
          create: [
            {
              accountNumber: "1234567890",
              bankName: "Bank A",
              balance: 1000.0,
            },
            {
              accountNumber: "0987654321",
              bankName: "Bank B",
              balance: 500.0,
            },
          ],
        },
        expenses: {
          create: [
            {
              description: "Groceries",
              amount: 50.0,
              date: new Date("2023-01-01"),
            },
            {
              description: "Rent",
              amount: 1000.0,
              date: new Date("2023-01-05"),
            },
          ],
        },
      },
    ],
  });
}

main().catch((e) => {
  console.error("Error during seeding:", e);
  process.exit(1);
});
