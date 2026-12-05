import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, editPayment } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

// Changes the amount of a pending Payment.
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { id, amount } = await req.json();
    const paymentId = Number(id);
    if (!Number.isInteger(paymentId) || paymentId <= 0 || amount === undefined) {
      return NextResponse.json(
        { message: "Payment id and amount are required or not valid" },
        { status: 400 },
      );
    }

    await editPayment(user.id, paymentId, amount);
    return NextResponse.json({ message: "Payment updated." }, { status: 200 });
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
    console.error("Error updating payment:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
