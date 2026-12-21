import { lazy, Suspense, useState } from "react";
import ModalPanel from "./ModalPanel";
import Sheet, { ActionRow, Field, Group, More, Warn } from "./Sheet";
import CastDevicesGroup from "./CastDevicesGroup";

// jsQR is ~127 kB and is only reachable once the user actually taps "scan" during
// pairing — a one-time action most sessions never perform. Loading it on demand
// keeps it out of every cold start. The camera permission prompt and stream setup
// already make this screen non-instant, so the fetch hides inside that.
const QrScanner = lazy(() => import("./QrScanner"));

/* ANDROID FORK — Remote-PC pairing (Phase 3).
 *
 * Pairs the phone to the user's Windows PC so "do X on my PC" runs the whole task
 * on the PC's JARVIS backend over a WebSocket. Pairing is two steps: scan the QR the
 * desktop shows (Settings → Remote Access), then type the 6-digit PIN shown beside it.
 * The QR carries public identity material only (host, host_id/fingerprint/public_key,
 * one-use challenge id, scopes) — the PIN is kept OUT of the QR so a shoulder-surfer or
 * tailnet peer who only photographed the code can't complete the pairing.
 *
 * The QR advertises the PC's Tailscale address; brain/remote/pc.ts connects over it and
 * uses it from any network. Direct LAN fallback requires a TLS-protected link.
 *
 * Built from the shared Sheet pieces, so it reads like Settings and the dock's menus.
 */

// tone = the readout lamp (sp-readout--on/off/warn).
const STATE_META = {
  idle: { label: "Non associé", tone: "off" },
  connecting: { label: "Connexion…", tone: "off" },
  online: { label: "En ligne", tone: "on" },
  offline: { label: "Hors ligne, nouvelle tentative", tone: "off" },
  unauthorized: { label: "Identité rejetée", tone: "warn" },
};

export default function MobileRemotePC({
  pcConfig,
  pcState,
  onPair,
  onUnpair,
  onViewScreen,
  onSendTask,
  taskBusy = false,
  onClose,
  tvConfig,
  onTvPair,
  onTvUnpair,
  cast,
}) {
  const [tvHost, setTvHost] = useState(tvConfig?.host ?? "");
  const [tvBusy, setTvBusy] = useState(false);
  const [tvResult, setTvResult] = useState(null);
  const connectTv = async () => {
    setTvBusy(true);
    setTvResult(null);
    try {
      setTvResult(await onTvPair(tvHost));
    } finally {
      setTvBusy(false);
    }
  };
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [task, setTask] = useState("");
  // After a valid QR scan we hold the parsed pairing config here and ask for the
  // 6-digit PIN shown on the PC (which is deliberately NOT in the QR) before pairing.
  const [pendingPair, setPendingPair] = useState(null);
  const [pin, setPin] = useState("");
  const [confirmUnpair, setConfirmUnpair] = useState(false); // two taps: re-pairing needs the PC

  const paired = Boolean(
    pcConfig?.host && pcConfig?.hostId && pcConfig?.hostFingerprint && pcConfig?.hostPublicKey,
  );
  const online = pcState === "online";
  const meta = STATE_META[pcState] || STATE_META.idle;

  // Parse the scanned QR (public identity material only — no PIN, no token). On
  // success we stage the config and ask for the on-screen PIN before pairing.
  const handleScanned = (text) => {
    setScanning(false);
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      setScanError(
        "Ce code QR n’est pas un code d’association JARVIS — essaie celui affiché dans la fenêtre JARVIS.",
      );
      return;
    }
    const payload = parsed?.payload && typeof parsed.payload === "object" ? parsed.payload : parsed;
    const hostId = payload?.host_id || payload?.hostId;
    const hostFingerprint = payload?.host_fingerprint || payload?.hostFingerprint;
    const hostPublicKey = payload?.host_public_key || payload?.hostPublicKey;
    const challengeId = payload?.challenge_id || payload?.pairingChallengeId;
    const expiresAt = Number(payload?.expires_at || payload?.expiresAt || 0);
    const scopes = Array.isArray(payload?.scopes) ? payload.scopes : [];
    if (
      payload?.kind !== "aura.pairing" ||
      !payload?.host ||
      !hostId ||
      !hostFingerprint ||
      !hostPublicKey ||
      !challengeId ||
      !Number.isSafeInteger(expiresAt) ||
      expiresAt * 1000 <= Date.now() ||
      !scopes.includes("tasks")
    ) {
      setScanError("Il manque l’adresse du PC ou le code d’association dans ce code QR — réessaie.");
      return;
    }
    setScanError("");
    // Stage the config; pairing needs the on-screen PIN too (not in the QR).
    setPin("");
    setPendingPair({
      host: String(payload.host),
      altHost: payload.altHost ? String(payload.altHost) : "",
      port: payload.port ? String(payload.port) : "8765",
      secure: Boolean(payload.secure),
      hostId: String(hostId),
      hostFingerprint: String(hostFingerprint),
      hostPublicKey: String(hostPublicKey),
      pairingChallengeId: String(challengeId),
      deviceName: "Aura Android",
    });
  };

  const confirmPin = () => {
    const clean = pin.replace(/\D/g, "");
    if (clean.length !== 6) {
      setScanError("Saisis le code PIN à 6 chiffres affiché sur ton PC.");
      return;
    }
    setScanError("");
    onPair({ ...pendingPair, pin: clean });
    setPendingPair(null);
    setPin("");
  };

  if (scanning) {
    return (
      <Suspense fallback={<ModalPanel title="Scanner le code QR">Démarrage de la caméra…</ModalPanel>}>
        <QrScanner onResult={handleScanned} onCancel={() => setScanning(false)} />
      </Suspense>
    );
  }

  if (pendingPair) {
    const ready = pin.replace(/\D/g, "").length === 6;
    return (
      <Sheet
        open
        title="Saisir le code PIN d’association"
        onClose={onClose}
        onBack={() => setPendingPair(null)}
        backLabel="Remote PC & TV"
      >
        <div className="sp-sheet">
          <h2 className="sp-page-title">Saisir le code PIN</h2>
          <p className="sp-lede">
            Ton PC affiche un code PIN à 6 chiffres à côté du code que tu viens de scanner. Il expire en deux minutes environ.
          </p>
          <Group>
            <div className="sp-field">
              <input
                className="sp-input rpc-pin"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="123456"
                aria-label="Code PIN d’association"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                onKeyDown={(e) => e.key === "Enter" && ready && confirmPin()}
              />
            </div>
          </Group>
          {scanError && <Warn>{scanError}</Warn>}
          <button
            type="button"
            className="sp-btn sp-btn--primary rpc-wide"
            disabled={!ready}
            onClick={confirmPin}
          >
            Associer ce PC
          </button>
        </div>
      </Sheet>
    );
  }

  const address = paired ? `${pcConfig.host}:${pcConfig.port || 8765}` : "";
  return (
    <Sheet open title="PC et TV distants" onClose={onClose}>
      <div className="sp-sheet">
        <p className="sp-lede">
          Confie des tâches entières à ton PC Windows et pilote une Android TV sur ce Wi-Fi, d’ici ou à la voix.
        </p>

        <Group title="PC">
          <div className="sp-field sp-row">
            <span className="rpc-name">
              <span className="sp-label">{paired ? "PC Windows" : "Aucun PC associé"}</span>
              {paired && <span className="sp-desc sp-mono">{address}</span>}
            </span>
            {paired && <span className={`sp-readout sp-readout--${meta.tone}`}>{meta.label}</span>}
          </div>
          {paired && (
            <ActionRow
              icon="monitor"
              title="Voir et contrôler l’écran"
              desc={
                online
                  ? "Écran en direct, avec contrôle approuvé sur ce téléphone."
                  : "Disponible une fois le PC en ligne."
              }
              disabled={!online}
              onClick={onViewScreen}
            />
          )}
          {paired && onSendTask && (
            <ActionRow
              icon="camera"
              title="Faire une capture d’écran"
              desc="Approve the capture on this phone. The image appears in chat."
              disabled={taskBusy || pcState === "unauthorized"}
              onClick={() => onSendTask("fais une capture d’écran")}
            />
          )}
          {paired && onSendTask && (
            <Field
              label="Envoyer une tâche à ton PC"
              hint={
                pcState === "unauthorized"
                  ? "Scanne un nouveau code d’association pour reconnecter ce téléphone."
                  : online
                    ? "Confirme sur ce téléphone quand on te le demande. La progression et le résultat apparaissent dans la discussion."
                    : "JARVIS essaiera de se reconnecter avant d’envoyer. Garde le PC et Tailscale allumés."
              }
            >
              <form onSubmit={(event) => {
                event.preventDefault();
                if (task.trim() && !taskBusy && pcState !== "unauthorized") onSendTask(task.trim());
              }}>
                <textarea
                  className="sp-input"
                  rows={3}
                  value={task}
                  onChange={(event) => setTask(event.target.value)}
                  placeholder="Ouvre le Bloc-notes et écris une liste de courses"
                  aria-label="Tâche pour ton PC Windows"
                />
                <button
                  type="submit"
                  className="sp-btn"
                  disabled={!task.trim() || taskBusy || pcState === "unauthorized"}
                >
                  {taskBusy ? "Termine d’abord la demande en cours" : "Envoyer au PC"}
                </button>
              </form>
            </Field>
          )}
          <ActionRow
            icon="camera"
            title={paired ? "Scanner un nouveau code d’association" : "Scanne le code sur ton PC"}
            desc="On the PC: JARVIS, Settings, Remote Access."
            onClick={() => {
              setScanError("");
              setScanning(true);
            }}
          />
          {scanError && (
            <div className="sp-field">
              <Warn>{scanError}</Warn>
            </div>
          )}
          <div className="sp-field">
            <More label="Comment fonctionne l’association">
              The code carries the PC&apos;s address and an expiring identity challenge, never a
              password. When Tailscale is set up it includes that address too, so JARVIS reaches the
              PC from any network. Keep Tailscale connected on both devices.
              {paired && pcConfig.hostFingerprint && (
                <> This PC&apos;s identity: {pcConfig.hostFingerprint.slice(0, 24)}…</>
              )}
            </More>
          </div>
        </Group>
        {paired && (
          <button
            type="button"
            className={`sp-btn sp-btn--danger rpc-wide ${confirmUnpair ? "is-armed" : ""}`}
            onClick={() => {
              if (!confirmUnpair) return setConfirmUnpair(true);
              onUnpair();
              onClose();
            }}
            onBlur={() => setConfirmUnpair(false)}
          >
            {confirmUnpair ? "Touche encore pour dissocier" : "Dissocier ce PC"}
          </button>
        )}

        {/* The user's TV — network ADB from this phone; nothing is installed on the TV. */}
        <Group title="TV">
          <div className="sp-field sp-row">
            <span className="sp-label">
              {tvConfig ? tvConfig.model || "Android TV" : "Aucune TV configurée"}
            </span>
            {tvConfig && <span className="sp-readout sp-readout--on">{tvConfig.host}</span>}
          </div>
          <Field
            label="Adresse IP de la TV"
            hint="On the TV: Settings, Network shows it. Two routers at home? Add the TV's Tailscale address after a comma; JARVIS uses whichever answers."
          >
            <div className="sp-inline">
              <input
                className="sp-input sp-mono"
                type="text"
                inputMode="text"
                placeholder="192.168.0.50"
                aria-label="Adresse IP de la TV"
                value={tvHost}
                onChange={(e) => setTvHost(e.target.value.trim())}
              />
              <button
                type="button"
                className="sp-btn"
                disabled={tvBusy || !tvHost}
                onClick={connectTv}
              >
                {tvBusy ? "En attente…" : tvConfig ? "Se reconnecter" : "Connecter"}
              </button>
            </div>
          </Field>
          {tvBusy && (
            <div className="sp-field">
              <span className="sp-desc">
                Si la TV demande « Autoriser le débogage USB ? », coche Toujours autoriser et appuie sur OK.
              </span>
            </div>
          )}
          {tvResult && (
            <div className="sp-field">
              <span className={`sp-desc ${tvResult.ok ? "skill-out" : "skill-err"}`}>
                {tvResult.summary}
              </span>
            </div>
          )}
          <div className="sp-field">
            <More label="Première fois sur cette TV">
              Sur la TV : Paramètres, Préférences de l’appareil, À propos. Appuie 7 fois sur Numéro de build, puis active le débogage USB dans les options pour les développeurs. Saisis ensuite son adresse IP ci-dessus et touche Connecter.
            </More>
          </div>
        </Group>
        {tvConfig && (
          <button
            type="button"
            className="sp-btn sp-btn--danger rpc-wide"
            onClick={() => {
              onTvUnpair();
              setTvResult(null);
            }}
          >
            Oublier cette TV
          </button>
        )}

        {/* A Google Cast device (Chromecast / Google TV) — found on the Wi-Fi, nothing to pair. */}
        <CastDevicesGroup cast={cast} adbTv={Boolean(tvConfig)} />
      </div>
    </Sheet>
  );
}
