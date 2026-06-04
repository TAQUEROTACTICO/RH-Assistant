import { NextRequest, NextResponse } from "next/server";
import { requireRouteAuth } from "@/lib/auth";
import { sendDueReminders, syncInboxToCalendar } from "@/lib/sync";

export async function POST(request: NextRequest) {
  if (!requireRouteAuth(request)) return NextResponse.redirect(new URL("/login", request.url));
  const synced = await syncInboxToCalendar();
  const reminders = await sendDueReminders();
  const url = new URL("/", request.url);
  url.searchParams.set("sync", `${synced.created}-${synced.skipped}-${reminders.reminded}`);
  return NextResponse.redirect(url);
}
