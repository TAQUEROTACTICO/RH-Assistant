import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "@/lib/env";
import { setSession } from "@/lib/auth";

export async function POST(request: NextRequest) {
  const form = await request.formData();
  const password = String(form.get("password") ?? "");
  if (password !== getEnv().ADMIN_PASSWORD) {
    return NextResponse.redirect(new URL("/login?error=1", request.url));
  }
  const response = NextResponse.redirect(new URL("/", request.url));
  setSession(response);
  return response;
}
