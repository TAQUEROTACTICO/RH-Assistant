import { NextRequest, NextResponse } from "next/server";
import { requireRouteAuth } from "@/lib/auth";
import { googleAuthorizeUrl } from "@/lib/google";

export async function GET(request: NextRequest) {
  if (!requireRouteAuth(request)) return NextResponse.redirect(new URL("/login", request.url));
  return NextResponse.redirect(googleAuthorizeUrl());
}
