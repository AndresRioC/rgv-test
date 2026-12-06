import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, approveExpense } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

// Approve an Expense in one step: creates its Payment already Approved.
// Body: { id, amount }
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { id, amount } = await req.json();
    const expenseId = Number(id);
    if (!Number.isInteger(expenseId) || expenseId <= 0 || amount === undefined) {
      return NextResponse.json(
        { message: "Expense id and amount are required or not valid" },
        { status: 400 },
      );
    }

    const payment = await approveExpense(user.id, expenseId, amount);
    return NextResponse.json({ message: "Payment Approved.", id: payment.id }, { status: 201 });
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
    console.error("Error approving expense:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
