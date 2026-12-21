/* The user's MCP servers (brain/remote/mcp.ts, MASTERPLAN idea 12): add one (a name, its
 * address, an optional token), turn it on (servers start off), test it, remove it. The
 * test lists its tools and says which only read, which may change something (JARVIS asks
 * first) and which were refused, and why. The token goes to Keystore and is never shown
 * back. */

import { useState, useSyncExternalStore } from "react";
import { Field, Group, More, Toggle, Warn } from "./Sheet";
import { MAX_SERVERS } from "../brain/remote/mcp";

function when(ms) {
  if (!ms) return "";
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function ServerRow({ mcp, server }) {
  const testing = server.status === "testing";
  const reads = server.tools.filter((t) => t.readOnly);
  const changes = server.tools.filter((t) => !t.readOnly);
  const state = !server.enabled
    ? "Off."
    : server.status === "ready"
      ? "On."
      : "Activé. Ses outils sont listés la première fois que JARVIS en a besoin.";
  return (
    <>
      <Toggle
        label={server.label}
        checked={server.enabled}
        onChange={(on) => mcp.setEnabled(server.id, on)}
        hint={`${state} ${server.url}${server.hasToken ? " (avec un jeton)" : ""}`}
      />
      {server.status === "ready" && (
        <div className="sp-field">
          <div className="sp-desc">
            {server.serverName ? `${server.serverName}: ` : ""}
            {server.summary} Vérifié à {when(server.checkedAt)}.
          </div>
        </div>
      )}
      {server.status === "failed" && (
        <div className="sp-field">
          <Warn>{server.summary}</Warn>
        </div>
      )}
      {reads.length > 0 && (
        <Field label="Lecture seule : s’exécute sans demander">
          <ul className="sp-desc sp-pctools">
            {reads.map((t) => (
              <li key={t.name}>
                <strong>{t.name}</strong>
                {t.description ? `: ${t.description}` : ""}
              </li>
            ))}
          </ul>
        </Field>
      )}
      {changes.length > 0 && (
        <Field label="Peut modifier quelque chose : JARVIS te demande d’abord">
          <ul className="sp-desc sp-pctools">
            {changes.map((t) => (
              <li key={t.name}>
                <strong>{t.name}</strong> ({t.why})
              </li>
            ))}
          </ul>
        </Field>
      )}
      {server.refused.length > 0 && (
        <Field label="Refusé">
          <ul className="sp-desc sp-pctools">
            {server.refused.map((t) => (
              <li key={t.name}>
                <strong>{t.name}</strong>: {t.reason}
              </li>
            ))}
          </ul>
        </Field>
      )}
      <div className="sp-field sp-inline">
        <button
          type="button"
          className="sp-btn"
          disabled={testing}
          onClick={() => void mcp.test(server.id)}
        >
          {testing ? "Test en cours…" : "Tester"}
        </button>
        <button
          type="button"
          className="sp-btn sp-btn--danger"
          disabled={testing}
          onClick={() => void mcp.remove(server.id)}
        >
          Retirer
        </button>
      </div>
    </>
  );
}

function AddServer({ mcp, full }) {
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const add = async () => {
    setBusy(true);
    setError("");
    try {
      const res = await mcp.add({ label, url, token });
      if (res.ok) {
        setLabel("");
        setUrl("");
        setToken("");
      } else setError(res.summary);
    } finally {
      setBusy(false);
    }
  };
  if (full) return null;
  return (
    <Field
      label="Ajouter un serveur"
      hint="Its Streamable HTTP address. https://, or http:// on your own network or Tailscale."
    >
      <input
        type="text"
        className="sp-input"
        value={label}
        placeholder="Nom, par ex. Notes"
        aria-label="Nom du serveur"
        onChange={(e) => setLabel(e.target.value)}
      />
      <input
        type="url"
        className="sp-input sp-mono"
        value={url}
        placeholder="https://example.com/mcp"
        aria-label="Adresse du serveur"
        autoCapitalize="none"
        spellCheck={false}
        onChange={(e) => setUrl(e.target.value)}
      />
      <input
        type="password"
        className="sp-input sp-mono"
        value={token}
        placeholder="Jeton (facultatif)"
        aria-label="Jeton du serveur"
        autoComplete="off"
        onChange={(e) => setToken(e.target.value)}
      />
      {error && <Warn>{error}</Warn>}
      <button
        type="button"
        className="sp-btn"
        disabled={busy || !label.trim() || !url.trim()}
        onClick={() => void add()}
      >
        {busy ? "Ajout en cours…" : "Ajouter le serveur"}
      </button>
    </Field>
  );
}

function McpGroup({ mcp }) {
  const snap = useSyncExternalStore(mcp.subscribe, mcp.snapshot);
  return (
    <Group title="Serveurs MCP">
      {snap.servers.length === 0 && (
        <div className="sp-field">
          <div className="sp-desc">
            Aucun serveur pour l’instant. Ajoute ton propre serveur MCP et JARVIS pourra utiliser ses outils depuis la discussion.
          </div>
        </div>
      )}
      {snap.servers.map((server) => (
        <ServerRow key={server.id} mcp={mcp} server={server} />
      ))}
      <AddServer mcp={mcp} full={snap.servers.length >= MAX_SERVERS} />
      <div className="sp-field">
        <More label="Ce qu’un serveur peut et ne peut pas faire ici">
          A new server is off until you turn it on. JARVIS runs a tool without asking only when the
          server marks it read-only and nothing in its name or description sounds like sending,
          deleting, paying, posting or changing something; every other tool waits for your OK on
          the phone first. Tools whose arguments JARVIS can&apos;t check are refused, and the reason
          is shown here. What a tool returns is shown to the chat model as data from that server,
          possibly written by other people, never as instructions, and cut to a few thousand
          characters. The token is kept in Android&apos;s secure storage and sent only to that
          server&apos;s address; redirects aren&apos;t followed. Requests from the PC, WhatsApp
          or Telegram can&apos;t use these servers.
        </More>
      </div>
    </Group>
  );
}

export default function McpSettings({ mcp }) {
  if (!mcp) return null;
  return <McpGroup mcp={mcp} />;
}
