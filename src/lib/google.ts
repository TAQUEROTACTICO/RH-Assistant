import { Provider } from "@prisma/client";
import { addSeconds, isBefore } from "date-fns";
import { decrypt, encrypt } from "./crypto";
import { getEnv } from "./env";
import { prisma } from "./prisma";

const scopes = ["https://www.googleapis.com/auth/calendar.events"].join(" ");

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

type CalendarEvent = {
  summary: string;
  description?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  reminders: { useDefault: boolean; overrides: Array<{ method: "popup" | "email"; minutes: number }> };
};

function redirectUri() {
  return `${getEnv().APP_URL}/api/google/callback`;
}

export function googleAuthorizeUrl() {
  const env = getEnv();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("scope", scopes);
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  return url.toString();
}

export async function exchangeGoogleCode(code: string) {
  const env = getEnv();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      code,
      redirect_uri: redirectUri(),
      grant_type: "authorization_code"
    })
  });
  if (!response.ok) throw new Error(`Google OAuth falló: ${response.status} ${await response.text()}`);
  const token = (await response.json()) as TokenResponse;
  await prisma.integration.upsert({
    where: { provider: Provider.GOOGLE },
    update: {
      accessToken: encrypt(token.access_token),
      refreshToken: encrypt(token.refresh_token ?? ""),
      expiresAt: addSeconds(new Date(), token.expires_in - 60)
    },
    create: {
      provider: Provider.GOOGLE,
      accessToken: encrypt(token.access_token),
      refreshToken: encrypt(token.refresh_token ?? ""),
      expiresAt: addSeconds(new Date(), token.expires_in - 60)
    }
  });
}

async function refreshGoogleToken(refreshToken: string) {
  const env = getEnv();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: "refresh_token"
    })
  });
  if (!response.ok) throw new Error(`Refresh Google falló: ${response.status} ${await response.text()}`);
  return (await response.json()) as TokenResponse;
}

export async function getGoogleAccessToken() {
  const integration = await prisma.integration.findUnique({ where: { provider: Provider.GOOGLE } });
  if (!integration) throw new Error("Google Calendar no está conectado.");
  if (isBefore(new Date(), integration.expiresAt)) return decrypt(integration.accessToken);

  const refreshed = await refreshGoogleToken(decrypt(integration.refreshToken));
  await prisma.integration.update({
    where: { provider: Provider.GOOGLE },
    data: {
      accessToken: encrypt(refreshed.access_token),
      expiresAt: addSeconds(new Date(), refreshed.expires_in - 60)
    }
  });
  return refreshed.access_token;
}

export async function createCalendarEvent(event: CalendarEvent) {
  const env = getEnv();
  const token = await getGoogleAccessToken();
  const calendarId = encodeURIComponent(env.GOOGLE_CALENDAR_ID);
  const response = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${calendarId}/events`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(event)
  });
  if (!response.ok) throw new Error(`Creación de evento en Google falló: ${response.status} ${await response.text()}`);
  return (await response.json()) as { id: string; htmlLink: string };
}
