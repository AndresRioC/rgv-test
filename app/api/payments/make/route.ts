import { getCurrentUser } from "@/app/lib/auth";
import { NotFound, Refused, makePayment } from "@/app/lib/domain";
import { NextRequest, NextResponse } from "next/server";

// Makes an Approved Payment, debiting the chosen Bank Account.
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { id, bankAccountId } = await req.json();
    const paymentId = Number(id);
    if (!Number.isInteger(paymentId) || paymentId <= 0) {
      return NextResponse.json({ message: "Payment id is required or not valid" }, { status: 400 });
    }

    // A missing bankAccountId is refused by the domain with
    // "Choose a Bank Account to make this Payment."
    await makePayment(user.id, paymentId, bankAccountId);
    return NextResponse.json({ message: "Payment Made." }, { status: 200 });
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
    console.error("Error making payment:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
