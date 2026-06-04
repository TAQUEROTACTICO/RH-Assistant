import { addHours, format } from "date-fns";
import { createCalendarEvent } from "./google";
import { readRelevantMessages } from "./microsoft";
import { parseMessage } from "./parser";
import { sendPushNotification } from "./push";
import { prisma } from "./prisma";

export async function syncInboxToCalendar() {
  const messages = await readRelevantMessages();
  let created = 0;
  let skipped = 0;

  for (const message of messages) {
    const parsed = parseMessage(message);
    if (!parsed) {
      skipped += 1;
      continue;
    }

    const existing = await prisma.task.findUnique({ where: { sourceEmailId: message.id } });
    if (existing) {
      skipped += 1;
      continue;
    }

    const event = await createCalendarEvent({
      summary: parsed.title,
      description: parsed.description,
      start: { dateTime: parsed.dueDate.toISOString(), timeZone: "America/Mexico_City" },
      end: { dateTime: addHours(parsed.dueDate, 1).toISOString(), timeZone: "America/Mexico_City" },
      reminders: {
        useDefault: false,
        overrides: [
          { method: "popup", minutes: 24 * 60 },
          { method: "popup", minutes: 60 },
          { method: "email", minutes: 24 * 60 }
        ]
      }
    });

    await prisma.task.create({
      data: {
        ...parsed,
        sourceEmailId: message.id,
        sourceFrom: message.from?.emailAddress?.address,
        sourceSubject: message.subject ?? "Correo sin asunto",
        googleEventId: event.id
      }
    });
    created += 1;
  }

  return { created, skipped, scanned: messages.length };
}

export async function sendDueReminders() {
  const now = new Date();
  const soon = addHours(now, 24);
  const tasks = await prisma.task.findMany({
    where: {
      status: "OPEN",
      reminderSent: false,
      dueDate: { lte: soon }
    },
    orderBy: { dueDate: "asc" }
  });

  for (const task of tasks) {
    await sendPushNotification(
      "Recordatorio RH",
      `${task.title} vence ${format(task.dueDate, "dd/MM/yyyy HH:mm")}`,
      "/"
    );
    await prisma.task.update({ where: { id: task.id }, data: { reminderSent: true } });
  }

  return { reminded: tasks.length };
}
