import { getCurrentUser } from "@/app/lib/auth";
import { prisma } from "@/app/lib/db";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { message: "User not authenticated" },
        { status: 401 },
      );
    }
    const expenses = await prisma.expense.findMany({
      where: { ownerId: user.id },
      include: { payments: true },
      orderBy: { date: "desc" },
    });
    return NextResponse.json({
      expenses: expenses.map((expense) => ({
        ...expense,
        section: section(expense),
      })),
    });
  } catch (error) {
    console.error("Error fetching expenses:", error);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
}
