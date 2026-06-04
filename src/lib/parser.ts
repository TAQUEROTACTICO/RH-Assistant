import { TaskCategory } from "@prisma/client";
import { addDays, isValid, parse } from "date-fns";
import { es } from "date-fns/locale";
import type { GraphMessage } from "./microsoft";

export type ParsedTask = {
  title: string;
  description: string;
  category: TaskCategory;
  dueDate: Date;
};

const datePatterns = [
  /(?:fecha límite|fecha limite|deadline|vence|vencimiento|entrega|para el|antes del)\s*:?\s*(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i,
  /(?:fecha límite|fecha limite|deadline|vence|vencimiento|entrega|para el|antes del)\s*:?\s*(\d{1,2}\s+de\s+[a-záéíóúñ]+(?:\s+de\s+\d{4})?)/i,
  /(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i,
  /(\d{1,2}\s+de\s+[a-záéíóúñ]+(?:\s+de\s+\d{4})?)/i
];

const formats = ["dd/MM/yyyy", "dd-MM-yyyy", "dd/MM/yy", "dd-MM-yy", "d 'de' MMMM 'de' yyyy", "d 'de' MMMM"];

function parseDate(text: string) {
  for (const pattern of datePatterns) {
    const match = text.match(pattern);
    if (!match?.[1]) continue;
    for (const format of formats) {
      const parsed = parse(match[1], format, new Date(), { locale: es });
      if (isValid(parsed)) return parsed;
    }
  }
  return null;
}

function categorize(text: string) {
  if (/capacitaci[oó]n|curso|training|taller/i.test(text)) return TaskCategory.CAPACITACION;
  if (/reporte|informe|report/i.test(text)) return TaskCategory.REPORTE;
  if (/fecha l[ií]mite|deadline|vence|vencimiento|entrega/i.test(text)) return TaskCategory.FECHA_LIMITE;
  return TaskCategory.OTRO;
}

export function parseMessage(message: GraphMessage): ParsedTask | null {
  const subject = message.subject ?? "Correo sin asunto";
  const preview = message.bodyPreview ?? "";
  const combined = `${subject}\n${preview}`;
  const category = categorize(combined);
  const dueDate = parseDate(combined);

  if (category === TaskCategory.OTRO || !dueDate) return null;

  dueDate.setHours(category === TaskCategory.CAPACITACION ? 9 : 17, 0, 0, 0);
  const from = message.from?.emailAddress?.address ?? "remitente desconocido";
  const link = message.webLink ? `\n\nOutlook: ${message.webLink}` : "";

  return {
    title: `[${category.replace("_", " ")}] ${subject}`,
    description: `Detectado automáticamente desde Outlook.\nRemitente: ${from}\n\n${preview}${link}`,
    category,
    dueDate: dueDate < new Date() ? addDays(dueDate, 0) : dueDate
  };
}
