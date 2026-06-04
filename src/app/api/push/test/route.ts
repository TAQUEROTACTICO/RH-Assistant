import { NextRequest, NextResponse } from "next/server";
import { requireRouteAuth } from "@/lib/auth";
import { sendPushNotification } from "@/lib/push";

export async function POST(request: NextRequest) {
  if (!requireRouteAuth(request)) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  await sendPushNotification("RH Assistant", "Notificaciones activadas correctamente en tu iPhone.", "/");
  return NextResponse.redirect(new URL("/?push=test", request.url));
}
