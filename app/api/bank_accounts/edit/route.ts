import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, updateBankAccountBalance } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { id, balance } = await req.json();
    const accountId = Number(id);
    if (!Number.isInteger(accountId) || accountId <= 0 || balance === undefined) {
      return NextResponse.json(
        { message: "Bank Account id and balance are required or not valid" },
        { status: 400 },
      );
    }

    await updateBankAccountBalance(user.id, accountId, balance);
    return NextResponse.json({ message: "Balance updated." }, { status: 200 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ message: "Request body must be valid JSON" }, { status: 400 });
    }
    if (error instanceof Refused) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    if (error instanceof NotFound) {
      return NextResponse.json({ message: error.message }, { status: 404 });
    }
    console.error("Error updating bank account balance:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
