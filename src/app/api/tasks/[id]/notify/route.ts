import { format } from "date-fns";
import { NextRequest, NextResponse } from "next/server";
import { requireRouteAuth } from "@/lib/auth";
import { sendPushNotification } from "@/lib/push";
import { prisma } from "@/lib/prisma";

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  if (!requireRouteAuth(request)) return NextResponse.redirect(new URL("/login", request.url));
  const task = await prisma.task.findUniqueOrThrow({ where: { id: params.id } });
  await sendPushNotification("Recordatorio RH", `${task.title} vence ${format(task.dueDate, "dd/MM/yyyy HH:mm")}`, "/");
  return NextResponse.redirect(new URL("/?push=sent", request.url));
}
