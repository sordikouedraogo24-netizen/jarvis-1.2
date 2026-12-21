import { useCallback, useEffect, useState } from "react";
import {
  readEcosystemHealth,
  exportDiagnostics,
  androidPlatform,
  requestNotificationAccess,
} from "../brain/platform";
import { diagnosticReport, ecosystemHealth } from "../brain/ecosystemHealth";
import { Group } from "./Sheet";

export default function EcosystemHealth({
  sysInfo,
  pcState,
  pcVersion,
  tasks,
  onNavigate,
  onPair,
  onTest,
}) {
  const [native, setNative] = useState(null);
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    const value = await readEcosystemHealth();
    setNative(value);
    if (!value?.ok)
      setMessage("L’état de santé natif est indisponible. Rouvre JARVIS sur le téléphone et actualise.");
  }, []);
  useEffect(() => {
    let disposed = false;
    const read = () => {
      if (document.visibilityState !== "hidden")
        void readEcosystemHealth().then((value) => {
          if (!disposed) setNative(value);
        });
    };
    read();
    document.addEventListener("visibilitychange", read);
    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", read);
    };
  }, []);
  const rows = ecosystemHealth(native, sysInfo, pcState, pcVersion);
  const repair = async (action) => {
    if (action === "refresh") return refresh();
    if (action === "keys") return onNavigate("keys");
    if (action === "pair") return onPair();
    if (action === "test") return onTest?.();
    const result =
      action === "notification_access"
        ? await requestNotificationAccess()
        : action === "accessibility"
          ? await androidPlatform.openAccessibilitySettings()
          : await androidPlatform.system.control(action);
    setMessage(result.summary);
  };
  return (
    <>
      <Group title="Santé de l’écosystème">
        {rows.map((row) => (
          <div className="sp-field" key={row.id}>
            <div className="sp-row">
              <span className="sp-label">{row.label}</span>
              <span
                className={`sp-lamp ${row.status === "ready" ? "sp-lamp--on" : "sp-lamp--warn"}`}
              >
                {row.status === "ready"
                  ? "Prêt"
                  : row.status === "attention"
                    ? "Demande ton attention"
                    : row.status === "unknown"
                      ? "Non vérifié"
                      : "Indisponible"}
              </span>
            </div>
            <p className="sp-desc">{row.detail}</p>
            {row.repair && (
              <button className="sp-btn" onClick={() => void repair(row.repair)}>
                {row.repair === "refresh"
                  ? "Actualiser"
                  : row.repair === "test"
                    ? "Lancer le test de connexion"
                    : row.repair === "pair"
                      ? "Ouvrir la connexion au PC"
                      : row.repair === "keys"
                        ? "Ouvrir les clés API"
                        : `Ouvrir les paramètres de ${row.label.toLowerCase()}`}
              </button>
            )}
          </div>
        ))}
      </Group>
      <Group title="Export de diagnostic">
        <div className="sp-field">
          <p className="sp-desc">
            Contient les versions, les durées, les catégories d’erreurs et des identifiants de tâche propres au rapport. Les identifiants, requêtes, messages, captures d’écran et contenus de documents sont exclus.
          </p>
          <button
            className="sp-btn"
            onClick={async () => {
              const report = diagnosticReport(
                rows,
                tasks || [],
                native?.appVersion || "",
                pcVersion || "",
              );
              const result = await exportDiagnostics(JSON.stringify(report));
              setMessage(result.summary);
            }}
          >
            Exporter les diagnostics
          </button>
          {message && (
            <p className="sp-desc" role="status">
              {message}
            </p>
          )}
        </div>
      </Group>
    </>
  );
}
