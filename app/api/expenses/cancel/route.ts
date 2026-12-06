import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, cancelExpense } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

// Cancel an Expense. Final; its Active Payment is Canceled with it.
// Body: { id }
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { id } = await req.json();
    const expenseId = Number(id);
    if (!Number.isInteger(expenseId) || expenseId <= 0) {
      return NextResponse.json({ message: "Expense id is required or not valid" }, { status: 400 });
    }

    await cancelExpense(user.id, expenseId);
    return NextResponse.json({ message: "Expense Canceled." }, { status: 200 });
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
    console.error("Error canceling expense:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
