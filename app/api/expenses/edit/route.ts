import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, updateExpense } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { id, description, supplier, amount, date } = await req.json();
    const expenseId = Number(id);
    if (
      !Number.isInteger(expenseId) ||
      expenseId <= 0 ||
      !description ||
      !supplier ||
      amount === undefined ||
      !date
    ) {
      return NextResponse.json(
        { message: "Expense id, description, supplier, amount and date are required or not valid" },
        { status: 400 },
      );
    }

    await updateExpense(user.id, expenseId, { description, supplier, amount, date });
    return NextResponse.json({ message: "Expense updated." }, { status: 200 });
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
    console.error("Error updating expense:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
