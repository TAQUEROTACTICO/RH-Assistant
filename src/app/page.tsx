import { Provider } from "@prisma/client";
import { endOfWeek, format, isBefore, startOfDay } from "date-fns";
import { es } from "date-fns/locale";
import { requireAuth } from "@/lib/auth";
import { getOptionalEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import PushSetup from "./push-setup";

function TaskCard({ task }: { task: Awaited<ReturnType<typeof getDashboardData>>["today"][number] }) {
  return (
    <article className="task">
      <h4>{task.title}</h4>
      <p><strong>Vence:</strong> {format(task.dueDate, "EEEE dd/MM/yyyy HH:mm", { locale: es })}</p>
      <p><strong>Categoría:</strong> {task.category.replace("_", " ")}</p>
      <p><strong>Origen:</strong> {task.sourceFrom ?? "Outlook"}</p>
      <div className="actions">
        <form action={`/api/tasks/${task.id}/complete`} method="post"><button className="secondary" type="submit">Marcar listo</button></form>
        <form action={`/api/tasks/${task.id}/notify`} method="post"><button className="secondary" type="submit">Recordar ahora</button></form>
      </div>
    </article>
  );
}

async function getDashboardData() {
  const now = new Date();
  const todayStart = startOfDay(now);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const weekEnd = endOfWeek(now, { weekStartsOn: 1 });

  const [integrations, today, week, overdue, done, pushCount] = await Promise.all([
    prisma.integration.findMany(),
    prisma.task.findMany({ where: { status: "OPEN", dueDate: { gte: todayStart, lt: tomorrowStart } }, orderBy: { dueDate: "asc" } }),
    prisma.task.findMany({ where: { status: "OPEN", dueDate: { gte: tomorrowStart, lte: weekEnd } }, orderBy: { dueDate: "asc" } }),
    prisma.task.findMany({ where: { status: "OPEN", dueDate: { lt: todayStart } }, orderBy: { dueDate: "asc" } }),
    prisma.task.count({ where: { status: "DONE" } }),
    prisma.pushSubscription.count()
  ]);

  return {
    today,
    week,
    overdue,
    done,
    pushCount,
    microsoftConnected: integrations.some((item) => item.provider === Provider.MICROSOFT),
    googleConnected: integrations.some((item) => item.provider === Provider.GOOGLE)
  };
}

export default async function Home({ searchParams }: { searchParams: { sync?: string; connected?: string; push?: string } }) {
  requireAuth();
  const data = await getDashboardData();
  const optionalEnv = getOptionalEnv();

  return (
    <main className="container">
      <header className="header">
        <div className="brand">
          <span className="eyebrow">Recursos Humanos</span>
          <h1>RH Assistant</h1>
          <p className="subtitle">Lee correos de Outlook 365 sobre capacitaciones, reportes y fechas límite; crea eventos en Google Calendar y envía recordatorios al iPhone.</p>
        </div>
        <form action="/api/auth/logout" method="post"><button className="secondary" type="submit">Salir</button></form>
      </header>

      {searchParams.sync ? <p className="badge ok">Sincronización ejecutada: creados-omitidos-recordados = {searchParams.sync}</p> : null}
      {searchParams.connected ? <p className="badge ok">Cuenta conectada: {searchParams.connected}</p> : null}
      {searchParams.push ? <p className="badge ok">Notificación procesada</p> : null}

      <section className="grid">
        <div className="card">
          <h2>1. Conexiones</h2>
          <p>Outlook 365: <span className={data.microsoftConnected ? "badge ok" : "badge warn"}>{data.microsoftConnected ? "Conectado" : "Pendiente"}</span></p>
          <p>Google Calendar: <span className={data.googleConnected ? "badge ok" : "badge warn"}>{data.googleConnected ? "Conectado" : "Pendiente"}</span></p>
          <div className="actions">
            <a className="button" href="/api/microsoft/connect">Conectar Outlook 365</a>
            <a className="button" href="/api/google/connect">Conectar Google</a>
          </div>
        </div>
        <div className="card">
          <h2>2. Sincronización</h2>
          <p>Escanea los últimos 30 días de correos relevantes y evita duplicados por ID de correo.</p>
          <form action="/api/sync" method="post"><button type="submit">Sincronizar ahora</button></form>
          <p className="small">Programa <code>/api/cron/sync</code> con CRON_SECRET para automatizarlo.</p>
        </div>
        <div className="card">
          <h2>3. iPhone</h2>
          <p>Suscripciones push activas: <strong>{data.pushCount}</strong></p>
          <PushSetup vapidPublicKey={optionalEnv.vapidPublicKey} />
          <form action="/api/push/test" method="post"><button className="secondary" type="submit">Enviar prueba</button></form>
        </div>
      </section>

      <section className="columns">
        <div className="card">
          <h3>Vencidos ({data.overdue.length})</h3>
          <div className="task-list">{data.overdue.map((task) => <TaskCard key={task.id} task={task} />)}</div>
        </div>
        <div className="card">
          <h3>Hoy ({data.today.length})</h3>
          <div className="task-list">{data.today.map((task) => <TaskCard key={task.id} task={task} />)}</div>
        </div>
        <div className="card">
          <h3>Esta semana ({data.week.length})</h3>
          <div className="task-list">{data.week.map((task) => <TaskCard key={task.id} task={task} />)}</div>
        </div>
      </section>

      <p className="footer">Completados: {data.done}. Última carga del panel: {format(new Date(), "dd/MM/yyyy HH:mm")}. {isBefore(new Date(), startOfDay(new Date())) ? "" : ""}</p>
    </main>
  );
}
