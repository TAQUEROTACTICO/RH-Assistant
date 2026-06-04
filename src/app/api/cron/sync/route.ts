import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { sendDueReminders, syncInboxToCalendar } from "@/lib/sync";

export async function GET(request: NextRequest) {
  const secret = request.headers.get("authorization")?.replace("Bearer ", "") ?? request.nextUrl.searchParams.get("secret");
  if (secret !== getEnv().CRON_SECRET) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  const synced = await syncInboxToCalendar();
  const reminders = await sendDueReminders();
  return NextResponse.json({ synced, reminders });
}
