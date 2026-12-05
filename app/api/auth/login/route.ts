import { generateToken, verifyPassword } from "@/app/lib/auth";
import { prisma } from "@/app/lib/db";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();

    if (!email || !password) {
      return new NextResponse(
        JSON.stringify({
          message: "Email and password are required or not valid",
        }),
        { status: 400 },
      );
    }
    const userFromDb = await prisma.user.findUnique({
      where: { email },
    });

    if (!userFromDb) {
      return NextResponse.json(
        { message: "User does not exist" },
        { status: 404 },
      );
    }

    const isValidPassword = await verifyPassword(password, userFromDb.password);

    if (!isValidPassword) {
      return NextResponse.json(
        { message: "Invalid password" },
        { status: 401 },
      );
    }

    const token = generateToken(userFromDb.id.toString());

    const respone = NextResponse.json({
      message: "User logged in successfully",
      userId: userFromDb.id,
      name: userFromDb.name,
      email: userFromDb.email,
      token,
    });

    respone.cookies.set({
      name: "token",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 24 * 7,
    });

    return respone;
  } catch (error) {
    console.error("Error during login:", error);
    return new NextResponse(
      JSON.stringify({ message: "Internal Server Error" }),
      { status: 500 },
    );
  }
}
