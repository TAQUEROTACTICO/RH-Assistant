import { NextRequest, NextResponse } from "next/server";
import { requireRouteAuth } from "@/lib/auth";
import { exchangeGoogleCode } from "@/lib/google";

export async function GET(request: NextRequest) {
  if (!requireRouteAuth(request)) return NextResponse.redirect(new URL("/login", request.url));
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/?error=google_oauth", request.url));
  await exchangeGoogleCode(code);
  return NextResponse.redirect(new URL("/?connected=google", request.url));
}
