import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, deleteBankAccount } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

// Deletes a Bank Account that has no Made Payments. Body: { id }
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { id } = await req.json();
    const accountId = Number(id);
    if (!Number.isInteger(accountId) || accountId <= 0) {
      return NextResponse.json(
        { message: "Bank Account id is required or not valid" },
        { status: 400 },
      );
    }

    await deleteBankAccount(user.id, accountId);
    return NextResponse.json({ message: "Bank Account deleted." }, { status: 200 });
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
    console.error("Error deleting bank account:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
