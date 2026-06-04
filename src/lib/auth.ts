import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { NextRequest, NextResponse } from "next/server";
import { getEnv } from "./env";

const cookieName = "rh_session";

function signature(payload: string) {
  return crypto.createHmac("sha256", getEnv().SESSION_SECRET).update(payload).digest("base64url");
}

export function createSessionCookie() {
  const payload = Buffer.from(JSON.stringify({ authenticated: true, createdAt: Date.now() })).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function isValidSession(value?: string) {
  if (!value) return false;
  const [payload, sig] = value.split(".");
  if (!payload || !sig) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(signature(payload)));
}

export function requireAuth() {
  if (!isValidSession(cookies().get(cookieName)?.value)) {
    redirect("/login");
  }
}

export function setSession(response: NextResponse) {
  response.cookies.set(cookieName, createSessionCookie(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  });
}

export function clearSession(response: NextResponse) {
  response.cookies.set(cookieName, "", { path: "/", maxAge: 0 });
}

export function requireRouteAuth(request: NextRequest) {
  return isValidSession(request.cookies.get(cookieName)?.value);
}
