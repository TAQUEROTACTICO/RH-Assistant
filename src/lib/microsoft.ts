import { Provider } from "@prisma/client";
import { addSeconds, isBefore } from "date-fns";
import { decrypt, encrypt } from "./crypto";
import { getEnv } from "./env";
import { prisma } from "./prisma";

const scopes = ["offline_access", "User.Read", "Mail.Read"].join(" ");

type TokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

export type GraphMessage = {
  id: string;
  subject?: string;
  receivedDateTime?: string;
  from?: { emailAddress?: { address?: string; name?: string } };
  bodyPreview?: string;
  webLink?: string;
};

function redirectUri() {
  return `${getEnv().APP_URL}/api/microsoft/callback`;
}

export function microsoftAuthorizeUrl() {
  const env = getEnv();
  const url = new URL(`https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/oauth2/v2.0/authorize`);
  url.searchParams.set("client_id", env.MICROSOFT_CLIENT_ID);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("redirect_uri", redirectUri());
  url.searchParams.set("scope", scopes);
  return url.toString();
}

export async function exchangeMicrosoftCode(code: string) {
  const env = getEnv();
  const body = new URLSearchParams({
    client_id: env.MICROSOFT_CLIENT_ID,
    client_secret: env.MICROSOFT_CLIENT_SECRET,
    code,
    redirect_uri: redirectUri(),
    grant_type: "authorization_code",
    scope: scopes
  });
  const response = await fetch(`https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  if (!response.ok) throw new Error(`Microsoft OAuth falló: ${response.status} ${await response.text()}`);
  const token = (await response.json()) as TokenResponse;
  await prisma.integration.upsert({
    where: { provider: Provider.MICROSOFT },
    update: {
      accessToken: encrypt(token.access_token),
      refreshToken: encrypt(token.refresh_token ?? ""),
      expiresAt: addSeconds(new Date(), token.expires_in - 60)
    },
    create: {
      provider: Provider.MICROSOFT,
      accessToken: encrypt(token.access_token),
      refreshToken: encrypt(token.refresh_token ?? ""),
      expiresAt: addSeconds(new Date(), token.expires_in - 60)
    }
  });
}

async function refreshMicrosoftToken(refreshToken: string) {
  const env = getEnv();
  const body = new URLSearchParams({
    client_id: env.MICROSOFT_CLIENT_ID,
    client_secret: env.MICROSOFT_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: "refresh_token",
    scope: scopes
  });
  const response = await fetch(`https://login.microsoftonline.com/${env.MICROSOFT_TENANT_ID}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  if (!response.ok) throw new Error(`Refresh Microsoft falló: ${response.status} ${await response.text()}`);
  return (await response.json()) as TokenResponse;
}

export async function getMicrosoftAccessToken() {
  const integration = await prisma.integration.findUnique({ where: { provider: Provider.MICROSOFT } });
  if (!integration) throw new Error("Outlook 365 no está conectado.");
  if (isBefore(new Date(), integration.expiresAt)) return decrypt(integration.accessToken);

  const refreshed = await refreshMicrosoftToken(decrypt(integration.refreshToken));
  await prisma.integration.update({
    where: { provider: Provider.MICROSOFT },
    data: {
      accessToken: encrypt(refreshed.access_token),
      refreshToken: encrypt(refreshed.refresh_token ?? decrypt(integration.refreshToken)),
      expiresAt: addSeconds(new Date(), refreshed.expires_in - 60)
    }
  });
  return refreshed.access_token;
}

export async function readRelevantMessages() {
  const token = await getMicrosoftAccessToken();
  const filter = encodeURIComponent("receivedDateTime ge " + new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString());
  const search = encodeURIComponent('"capacitación" OR "capacitacion" OR "reporte" OR "fecha límite" OR "deadline" OR "vencimiento"');
  const url = `https://graph.microsoft.com/v1.0/me/messages?$top=50&$filter=${filter}&$search=${search}&$select=id,subject,receivedDateTime,from,bodyPreview,webLink`;
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
      ConsistencyLevel: "eventual"
    }
  });
  if (!response.ok) throw new Error(`Lectura de Outlook falló: ${response.status} ${await response.text()}`);
  const data = (await response.json()) as { value: GraphMessage[] };
  return data.value ?? [];
}
