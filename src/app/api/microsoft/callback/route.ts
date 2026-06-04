import { NextRequest, NextResponse } from "next/server";
import { requireRouteAuth } from "@/lib/auth";
import { exchangeMicrosoftCode } from "@/lib/microsoft";

export async function GET(request: NextRequest) {
  if (!requireRouteAuth(request)) return NextResponse.redirect(new URL("/login", request.url));
  const code = request.nextUrl.searchParams.get("code");
  if (!code) return NextResponse.redirect(new URL("/?error=microsoft_oauth", request.url));
  await exchangeMicrosoftCode(code);
  return NextResponse.redirect(new URL("/?connected=microsoft", request.url));
}
