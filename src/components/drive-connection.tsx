"use client";

import { useEffect, useState } from "react";
import { Cloud, CloudCheck } from "lucide-react";

const messages: Record<string, string> = {
  expired: "La solicitud venció. Vuelve a conectar.",
  cancelled: "Autorización cancelada.",
  denied: "Falta el permiso de Drive.",
  forbidden: "Revisa que Drive API esté habilitada y que tengas acceso.",
  error: "No se pudo verificar Drive. Intenta conectar de nuevo.",
};

export function DriveConnection() {
  const [state, setState] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const url = new URL(window.location.href);
    const result = url.searchParams.get("drive");
    if (result) {
      setNotice(messages[result] ?? "");
      url.searchParams.delete("drive");
      window.history.replaceState(null, "", url);
    }
    const controller = new AbortController();
    fetch("/api/auth/google/status", { cache: "no-store", signal: controller.signal })
      .then(response => response.json())
      .then(data => setState(data.state))
      .catch(() => { if (!controller.signal.aborted) setState("error"); });
    return () => controller.abort();
  }, []);
  if (!state || state === "unconfigured") return null;
  return (
    <div>
      {state === "connected" ? (
        <div className="nav-item"><CloudCheck size={20} /> Drive conectado</div>
      ) : (
        <a className="nav-item" href="/api/auth/google/connect"><Cloud size={20} /> Conectar Drive</a>
      )}
      {(notice || messages[state]) && <small role="status">{notice || messages[state]}</small>}
    </div>
  );
}
