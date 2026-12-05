import { getCurrentUser } from "@/app/lib/auth";
import { Refused, createExpense } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { description, supplier, amount, date } = await req.json();
    if (!description || !supplier || amount === undefined || !date) {
      return NextResponse.json(
        { message: "Description, supplier, amount and date are required or not valid" },
        { status: 400 },
      );
    }

    const expense = await createExpense(user.id, { description, supplier, amount, date });
    return NextResponse.json({ message: "Expense added.", id: expense.id }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json({ message: "Request body must be valid JSON" }, { status: 400 });
    }
    if (error instanceof Refused) {
      return NextResponse.json({ message: error.message }, { status: 400 });
    }
    console.error("Error adding expense:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
