import { z } from "zod";

const schema = z.object({
  APP_URL: z.string().url().default("http://localhost:3000"),
  ADMIN_PASSWORD: z.string().min(8),
  SESSION_SECRET: z.string().min(16),
  CRON_SECRET: z.string().min(16),
  TOKEN_ENCRYPTION_KEY: z.string().min(16),
  DATABASE_URL: z.string().min(1),
  MICROSOFT_CLIENT_ID: z.string().min(1),
  MICROSOFT_CLIENT_SECRET: z.string().min(1),
  MICROSOFT_TENANT_ID: z.string().min(1).default("common"),
  GOOGLE_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),
  GOOGLE_CALENDAR_ID: z.string().min(1).default("primary"),
  VAPID_PUBLIC_KEY: z.string().optional(),
  VAPID_PRIVATE_KEY: z.string().optional(),
  VAPID_SUBJECT: z.string().optional()
});

export function getEnv() {
  return schema.parse(process.env);
}

export function getOptionalEnv() {
  return {
    appUrl: process.env.APP_URL ?? "http://localhost:3000",
    vapidPublicKey: process.env.VAPID_PUBLIC_KEY ?? ""
  };
}
