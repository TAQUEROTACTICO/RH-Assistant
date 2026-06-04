import webpush from "web-push";
import { getEnv } from "./env";
import { prisma } from "./prisma";

export function configureWebPush() {
  const env = getEnv();
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY || !env.VAPID_SUBJECT) {
    throw new Error("Configura VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY y VAPID_SUBJECT para notificaciones push.");
  }
  webpush.setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

export async function sendPushNotification(title: string, body: string, url = "/") {
  configureWebPush();
  const subscriptions = await prisma.pushSubscription.findMany();
  const payload = JSON.stringify({ title, body, url });
  await Promise.all(
    subscriptions.map((subscription) =>
      webpush.sendNotification(
        {
          endpoint: subscription.endpoint,
          keys: { p256dh: subscription.p256dh, auth: subscription.auth }
        },
        payload
      )
    )
  );
}
