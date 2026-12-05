import { getCurrentUser } from "@/app/lib/auth";
import { Refused, createBankAccount } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

// Adds a Bank Account to the signed-in Company. Body: { name, accountNumber, balance? }
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { name, accountNumber, balance } = await req.json();
    if (!name || !accountNumber) {
      return NextResponse.json(
        { message: "Name and account number are required or not valid" },
        { status: 400 },
      );
    }

    const bankAccount = await createBankAccount(user.id, { name, accountNumber, balance });
    return NextResponse.json({ message: "Bank Account added.", bankAccount }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ message: "Request body must be valid JSON" }, { status: 400 });
    }
    if (error instanceof Refused) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    console.error("Error adding bank account:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
