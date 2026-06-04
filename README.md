# RH Assistant

Aplicación web privada para Recursos Humanos que:

- Se conecta a **Outlook 365** mediante Microsoft Graph.
- Lee correos recientes relacionados con **capacitaciones**, **reportes** y **fechas límite**.
- Detecta fechas en español como `15/06/2026` o `15 de junio de 2026`.
- Crea eventos automáticamente en **Google Calendar** con recordatorios.
- Envía notificaciones Web Push a iPhone cuando la app está instalada como PWA.
- Muestra pendientes **vencidos**, **de hoy** y **de esta semana**.

## Arquitectura

- **Next.js 14** con App Router.
- **Prisma + PostgreSQL** para integraciones, pendientes y suscripciones push.
- **Microsoft Graph OAuth** para leer Outlook 365.
- **Google OAuth** para crear eventos en Google Calendar.
- **Web Push / VAPID** para recordatorios en iPhone.

## Requisitos

1. Node.js 20 o superior.
2. Una base PostgreSQL pública o privada accesible desde el hosting.
3. Una app en Microsoft Entra ID.
4. Un proyecto OAuth en Google Cloud.
5. Un dominio HTTPS para producción. Las notificaciones push en iPhone requieren HTTPS y que el usuario agregue la PWA a la pantalla de inicio.

## Configuración local

```bash
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate dev
npm run dev
```

Abre `http://localhost:3000`, inicia sesión con `ADMIN_PASSWORD` y conecta Outlook 365 y Google Calendar.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `APP_URL` | URL pública de la app, por ejemplo `https://rh-assistant.tudominio.com`. |
| `ADMIN_PASSWORD` | Contraseña del panel privado. |
| `SESSION_SECRET` | Secreto largo para firmar la cookie de sesión. |
| `CRON_SECRET` | Secreto para proteger `/api/cron/sync`. |
| `TOKEN_ENCRYPTION_KEY` | Secreto para cifrar tokens OAuth en base de datos. |
| `DATABASE_URL` | URL PostgreSQL. |
| `MICROSOFT_CLIENT_ID` | Client ID de Microsoft Entra. |
| `MICROSOFT_CLIENT_SECRET` | Client secret de Microsoft Entra. |
| `MICROSOFT_TENANT_ID` | `common`, `organizations` o el tenant ID de tu empresa. |
| `GOOGLE_CLIENT_ID` | Client ID OAuth de Google Cloud. |
| `GOOGLE_CLIENT_SECRET` | Client secret OAuth de Google Cloud. |
| `GOOGLE_CALENDAR_ID` | Usualmente `primary`; también puede ser el ID de un calendario compartido. |
| `VAPID_PUBLIC_KEY` | Llave pública para Web Push. |
| `VAPID_PRIVATE_KEY` | Llave privada para Web Push. |
| `VAPID_SUBJECT` | Contacto, por ejemplo `mailto:rrhh@empresa.com`. |

Genera llaves VAPID con:

```bash
npm run vapid:keys
```

## Paso a paso: Microsoft Outlook 365

1. Entra a [Microsoft Entra admin center](https://entra.microsoft.com/).
2. Crea una aplicación en **App registrations**.
3. Agrega como redirect URI web:
   - Local: `http://localhost:3000/api/microsoft/callback`
   - Producción: `https://TU_DOMINIO/api/microsoft/callback`
4. Crea un client secret.
5. En **API permissions**, habilita permisos delegados:
   - `User.Read`
   - `Mail.Read`
   - `offline_access`
6. Copia `Application (client) ID`, `Directory (tenant) ID` y el secret a las variables `MICROSOFT_*`.

## Paso a paso: Google Calendar

1. Entra a [Google Cloud Console](https://console.cloud.google.com/).
2. Crea un proyecto o usa uno existente.
3. Habilita **Google Calendar API**.
4. Configura la pantalla de consentimiento OAuth.
5. Crea credenciales OAuth tipo **Web application**.
6. Agrega redirect URI:
   - Local: `http://localhost:3000/api/google/callback`
   - Producción: `https://TU_DOMINIO/api/google/callback`
7. Copia `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.

## Paso a paso: despliegue en Vercel

1. Crea una base PostgreSQL en Neon, Supabase, Railway, Render o similar.
2. Sube este repositorio a GitHub.
3. En Vercel, crea un nuevo proyecto desde el repositorio.
4. Configura todas las variables de entorno listadas arriba.
5. Usa estos comandos de build:
   - Install command: `npm install`
   - Build command: `npm run build`
6. Ejecuta migraciones en producción desde tu terminal:

```bash
DATABASE_URL="postgresql://..." npx prisma migrate deploy
```

7. Actualiza en Microsoft Entra y Google Cloud las redirect URI de producción con el dominio final de Vercel.
8. Abre la URL de producción, inicia sesión, conecta Outlook 365 y Google Calendar.
9. En tu iPhone, abre la URL en Safari, pulsa compartir y elige **Agregar a inicio**. Luego abre la app instalada y pulsa **Activar notificaciones**.

## Automatizar sincronización

Puedes sincronizar manualmente desde el panel o programar una llamada cada 15-60 minutos a:

```text
GET https://TU_DOMINIO/api/cron/sync?secret=TU_CRON_SECRET
```

Opciones comunes:

- Cron-job.org
- GitHub Actions programado
- UptimeRobot con monitor HTTP
- Cloud Scheduler

## Cómo funciona la detección

La sincronización consulta los últimos 30 días de Outlook 365 y busca palabras clave como:

- capacitación, capacitacion, curso, training, taller
- reporte, informe, report
- fecha límite, fecha limite, deadline, vence, vencimiento, entrega

Cuando encuentra una fecha, crea un pendiente y un evento en Google Calendar. El ID del correo queda guardado para no duplicar pendientes en futuras sincronizaciones.

## Seguridad recomendada

- Usa un `ADMIN_PASSWORD` largo y único.
- Rota periódicamente `SESSION_SECRET`, `CRON_SECRET` y `TOKEN_ENCRYPTION_KEY`.
- Limita permisos OAuth a los mínimos incluidos en este proyecto.
- Hospeda solo sobre HTTPS.
- Usa una base de datos administrada con backups.
