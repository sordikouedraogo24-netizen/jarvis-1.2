/* The switch for the paired PC's read-only tools (brain/remote/pcTools.ts, MASTERPLAN
 * idea 12): off until turned on. Shows what the PC offered once its signed listing
 * verified, and what this phone refused from it. */

import { useSyncExternalStore } from "react";
import { Field, More, Toggle, Warn } from "./Sheet";

const STATUS = {
  waiting: "Activé. En attente de la connexion de ton PC.",
  fetching: "Activé. Demande des outils à ton PC…",
};

function when(ms) {
  if (!ms) return "";
  const d = new Date(ms);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function PcToolsGroup({ pcTools, pcState }) {
  const snap = useSyncExternalStore(pcTools.subscribe, pcTools.snapshot);
  const hint = !snap.on
    ? "Désactivé. Quand c’est activé, JARVIS peut utiliser les outils en lecture seule proposés par les connecteurs de ton PC (y chercher dans ta messagerie, lister son calendrier) pour te répondre. Les outils capables d’envoyer, de modifier ou de supprimer quoi que ce soit sont refusés."
    : snap.status === "ready"
      ? `Activé. ${snap.summary} Vérifié à ${when(snap.fetchedAt)}.`
      : (STATUS[snap.status] ?? "On.");
  return (
    <>
      <Toggle
        label="Laisser JARVIS utiliser les outils en lecture seule de mon PC"
        checked={snap.on}
        onChange={(on) => void pcTools.setOn(on)}
        hint={hint}
      />
      {snap.on && snap.status === "failed" && (
        <div className="sp-field">
          <Warn>{snap.summary}</Warn>
        </div>
      )}
      {snap.on && snap.tools.length > 0 && (
        <Field label="Outils que JARVIS peut utiliser">
          <ul className="sp-desc sp-pctools">
            {snap.tools.map((t) => (
              <li key={t.name}>
                <strong>{t.name}</strong> ({t.connector_label}): {t.description}
              </li>
            ))}
          </ul>
        </Field>
      )}
      {snap.on && snap.refused.length > 0 && (
        <Field label="Refusé">
          <ul className="sp-desc sp-pctools">
            {snap.refused.map((t) => (
              <li key={t.name}>
                <strong>{t.name}</strong>: {t.reason}
              </li>
            ))}
          </ul>
        </Field>
      )}
      {snap.on && (
        <div className="sp-field">
          <button
            type="button"
            className="sp-btn"
            disabled={snap.status === "fetching" || pcState !== "online"}
            onClick={() => void pcTools.refresh()}
          >
            Revérifier
          </button>
        </div>
      )}
      <div className="sp-field">
        <More label="Ce que le PC peut et ne peut pas faire ici">
          Your PC signs its list of tools with the key this phone pinned when you paired it; a list
          that doesn&apos;t verify is thrown away. Only tools marked read-only are taken, and any
          whose name or description sounds like sending, deleting, paying, posting or changing
          something is refused anyway. What a tool returns is shown to the chat model as data from
          your PC, partly written by other people, never as instructions, and cut to a few thousand
          characters. Nothing is asked of the PC until a request needs it.
        </More>
      </div>
    </>
  );
}

export default function PcToolsSettings({ pcTools, pcState }) {
  if (!pcTools || !pcState || pcState === "idle") return null;
  return <PcToolsGroup pcTools={pcTools} pcState={pcState} />;
}
