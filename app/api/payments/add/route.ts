import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, addPayment } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

// Pay: adds a pending Payment to an Expense.
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { expenseId, amount } = await req.json();
    const id = Number(expenseId);
    if (!Number.isInteger(id) || id <= 0 || amount === undefined) {
      return NextResponse.json(
        { message: "Expense id and amount are required or not valid" },
        { status: 400 },
      );
    }

    const payment = await addPayment(user.id, id, amount);
    return NextResponse.json({ message: "Payment added.", id: payment.id }, { status: 201 });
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
    console.error("Error adding payment:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
