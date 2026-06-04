import { NextRequest, NextResponse } from "next/server";
import { requireRouteAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!requireRouteAuth(request)) return NextResponse.redirect(new URL("/login", request.url));
  await prisma.task.update({ where: { id: params.id }, data: { status: "OPEN", reminderSent: false } });
  return NextResponse.redirect(new URL("/", request.url));
}
