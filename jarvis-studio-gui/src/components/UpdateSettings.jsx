import { ActionRow, Field, Toggle } from "./Sheet";

export default function UpdateSettings({ updater, onCloseSettings }) {
  const { state, busy, act, open, check } = updater;
  return <>
    <Field label={`JARVIS ${state.currentVersion || "…"}`} hint={state.currentCode ? `Build ${state.currentCode}` : undefined} />
    <ActionRow icon="refresh" title="Vérifier maintenant" disabled={busy} desc={state.checkedAt ? `Dernière vérification ${new Date(state.checkedAt).toLocaleString()}` : "Chercher une version plus récente sur GitHub"} onClick={() => { onCloseSettings(); void check(); }} />
    {state.release && <ActionRow icon="download" title={`JARVIS ${state.release.versionName} disponible`} desc={state.phase === "ready" ? "Téléchargé et prêt à installer" : "Voir les nouveautés et mettre à jour"} onClick={() => { onCloseSettings(); open(); }} />}
    <Toggle label="Vérifier automatiquement les mises à jour" checked={state.automatic !== false} onChange={(automatic) => void act("preferences", { automatic })} hint="Vérifie à l’ouverture de JARVIS et régulièrement en arrière-plan." />
    <Toggle label="Télécharger automatiquement en Wi-Fi" checked={state.autoDownload === true} onChange={(autoDownload) => void act("preferences", { autoDownload })} hint="Prépare les mises à jour en Wi-Fi. L’installation demande toujours ta confirmation." />
    {state.error && <Field label="État de la mise à jour" hint={state.error} />}
  </>;
}
