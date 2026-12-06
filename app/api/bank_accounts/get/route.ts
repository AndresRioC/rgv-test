import { getCurrentUser } from "@/app/lib/auth";
import { listBankAccounts } from "@/app/lib/domain";
import { NextResponse, connection } from "next/server";

export async function GET() {
  // Answer per request; stops the build from trying to prerender this route.
  await connection();
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ message: "User not authenticated" }, { status: 401 });
    }

    const { bankAccounts, inAccounts, heldByApproved, availableBalance } =
      await listBankAccounts(user.id);
    return NextResponse.json(
      { bankAccounts, inAccounts, heldByApproved, availableBalance },
      { status: 200 },
    );
  } catch (error) {
    console.error("Error fetching bank accounts:", error);
    return NextResponse.json({ message: "Internal Server Error" }, { status: 500 });
  }
}
