"use client";

import { useState } from "react";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map((char) => char.charCodeAt(0)));
}

export default function PushSetup({ vapidPublicKey }: { vapidPublicKey: string }) {
  const [status, setStatus] = useState("");

  async function enablePush() {
    if (!vapidPublicKey) {
      setStatus("Falta VAPID_PUBLIC_KEY en variables de entorno.");
      return;
    }
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setStatus("Este navegador no soporta Web Push. En iPhone instala la app desde Safari.");
      return;
    }
    const registration = await navigator.serviceWorker.register("/sw.js");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      setStatus("Permiso de notificaciones denegado.");
      return;
    }
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
    });
    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subscription)
    });
    setStatus(response.ok ? "Notificaciones activadas." : "No se pudo guardar la suscripción.");
  }

  return (
    <div>
      <button type="button" onClick={enablePush}>Activar notificaciones</button>
      {status ? <p className="small">{status}</p> : <p className="small">En iPhone: abre en Safari, comparte y elige “Agregar a inicio”.</p>}
    </div>
  );
}
