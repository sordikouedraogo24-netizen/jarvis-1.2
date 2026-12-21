import { useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import Icon from "./Icon";
import Orb from "../hud/Orb";
import { useAndroidBack } from "../hooks/useAndroidBack";
import { checkKey } from "../brain/providers/models";
import { extractProjectId } from "../brain/providers/vertexAuth";
import { splitKeys } from "../brain/resolveConfig";
import { inTauri } from "../brain/tools/httpClient";
import Blip from "../pet/Blip";
import { usePetEnabled, usePetIdentity } from "../pet/usePet";
import "./onboarding.css";

/* ANDROID FORK first-run setup. Step 1 picks how JARVIS reaches a model (free keys,
 * or a Google Cloud service account); step 2 takes the credentials and checks each
 * one against its provider as it is pasted, so a bad key shows up here instead of
 * as a failed first conversation. */

const PROVIDERS = {
  groq: { name: "Groq", url: "https://console.groq.com/keys", host: "console.groq.com" },
  gemini: {
    name: "Google AI Studio",
    url: "https://aistudio.google.com/apikey",
    host: "aistudio.google.com",
  },
  vertex: {
    name: "Google Cloud",
    url: "https://console.cloud.google.com/iam-admin/serviceaccounts",
    host: "console.cloud.google.com",
  },
};

// The phone's browser, not JARVIS's own WebView (same command as the update notice).
function openExternal(e, url) {
  if (!inTauri()) return; // browser preview: the link's own target=_blank opens it
  e.preventDefault();
  void invoke("plugin:phone|open_url", { url }).catch(() => {});
}

/** Live verdict for one field: empty | checking | ok | unverified | partial | rejected. */
function useKeyCheck(provider, raw) {
  const keys = useMemo(
    () => (provider === "vertex" ? [raw.trim()].filter(Boolean) : splitKeys(raw)),
    [provider, raw],
  );
  const [done, setDone] = useState({ raw: null, states: [] });
  useEffect(() => {
    if (!keys.length) return undefined;
    let live = true;
    // Wait for typing/pasting to settle so each keystroke isn't a network call.
    const t = setTimeout(() => {
      void Promise.all(keys.map((k) => checkKey(provider, k))).then(
        (states) => live && setDone({ raw, states }),
      );
    }, 600);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [provider, raw, keys]);

  const total = keys.length;
  if (!total) return { state: "empty", total };
  if (done.raw !== raw) return { state: "checking", total };
  const count = (s) => done.states.filter((x) => x === s).length;
  const bad = count("rejected");
  const state =
    bad === total ? "rejected" : bad ? "partial" : count("ok") === total ? "ok" : "unverified";
  return { state, total, bad };
}

const usable = (c) => c.state === "ok" || c.state === "unverified" || c.state === "partial";

function lampText({ state, total, bad }, okText) {
  switch (state) {
    case "empty":
      return "Non ajouté";
    case "checking":
      return "Checking…";
    case "ok":
      return okText || (total > 1 ? `${total} keys working` : "Working");
    case "unverified":
      return "Vérification impossible";
    case "partial":
      return `${bad} sur ${total} non acceptée`;
    default:
      return "Non accepté";
  }
}

function fieldNote(provider, { state, total }) {
  const p = PROVIDERS[provider];
  if (state === "rejected" || state === "partial") {
    if (provider === "vertex") {
      return "Google Cloud n’a pas accepté ceci. Utilise le fichier de clé JSON du compte de service tel qu’il a été téléchargé.";
    }
    return `${p.name} n’a pas accepté ${total > 1 ? "l’une de ces clés" : "this key"}. Copie-la de nouveau depuis ${p.host}.`;
  }
  if (state === "unverified") {
    return `Impossible de joindre ${p.name} pour vérifier. Ce sera essayé au démarrage.`;
  }
  return "";
}

function KeyField({ provider, label, purpose, optional, value, onChange, check, okText, json }) {
  const p = PROVIDERS[provider];
  const note = fieldNote(provider, check);
  const readFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // picking the same file again should still fire
    if (file) onChange(await file.text());
  };
  return (
    <section className={`ob-field ob-field--${check.state}`}>
      <div className="ob-field-hd">
        <div className="ob-field-title">
          <span className="ob-field-name">
            {label}
            {optional && <span className="ob-opt">Facultatif</span>}
          </span>
          <span className="ob-field-purpose">{purpose}</span>
        </div>
        <span className={`ob-lamp ob-lamp--${check.state}`}>{lampText(check, okText)}</span>
      </div>
      <textarea
        className={`ob-input${json ? " ob-input--json" : ""}`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={json ? '{ "type": "service_account", … }' : "Colle ta clé"}
        rows={json ? 4 : 1}
        autoComplete="off"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        aria-label={json ? `Clé JSON ${label}` : `Clé API ${label}`}
      />
      {note && (
        <p className="ob-note" role={check.state === "unverified" ? undefined : "alert"}>
          {note}
        </p>
      )}
      <div className="ob-field-actions">
        <a
          className="ob-link"
          href={p.url}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => openExternal(e, p.url)}
        >
          {json ? "Ouvrir Google Cloud" : "Obtenir une clé gratuite"}
          <Icon name="external" size={14} />
        </a>
        {json && (
          <label className="ob-link">
            Choisir un fichier
            <Icon name="folder" size={14} />
            <input type="file" className="ob-file" onChange={readFile} />
          </label>
        )}
      </div>
    </section>
  );
}

function Privacy() {
  return (
    <p className="ob-privacy">
      <Icon name="lock" size={14} />
      Les clés sont chiffrées sur ce téléphone et envoyées uniquement au fournisseur auquel elles appartiennent.
    </p>
  );
}

/* Blip keeps you company through setup, its mood following the step: it waves hello,
   thinks while a key is checked, is pleased when one works and worried when one is
   refused. Decorative: the words on screen say all of it. */
function SetupPet({ mood = "idle", act = null, className }) {
  const on = usePetEnabled();
  const pet = usePetIdentity();
  if (!on) return null;
  return <Blip identity={pet} mood={mood} act={act} size={46} className={className} />;
}

export default function MobileOnboarding({ onSave, onExplore }) {
  const [path, setPath] = useState(null); // null = choose | "keys" | "vertex"
  const [groq, setGroq] = useState("");
  const [gemini, setGemini] = useState("");
  const [vertex, setVertex] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  useAndroidBack(path !== null, () => setPath(null));

  const groqCheck = useKeyCheck("groq", groq);
  const geminiCheck = useKeyCheck("gemini", gemini);
  const vertexCheck = useKeyCheck("vertex", vertex);

  const isVertex = path === "vertex";
  const fields = isVertex ? [vertexCheck, groqCheck] : [groqCheck, geminiCheck];
  const required = isVertex ? [vertexCheck] : fields;
  const checking = fields.some((c) => c.state === "checking");
  // A field you filled that nothing in accepted would only fail later, mid-sentence.
  const blocked = fields.some((c) => c.state === "rejected");
  const ready = required.some(usable);
  const canStart = ready && !checking && !blocked && !saving;

  const startLabel = saving
    ? "Starting…"
    : checking
      ? "Vérification des clés…"
      : blocked
        ? "Corrige la clé signalée ci-dessus"
        : !ready
          ? isVertex
            ? "Ajoute ton compte de service"
            : "Ajoute une clé pour continuer"
          : "Démarrer JARVIS";

  const petMood =
    saveFailed || blocked
      ? "concerned"
      : saving
        ? "working"
        : checking
          ? "thinking"
          : fields.some((c) => c.state === "ok")
            ? "proud"
            : "idle";

  const start = async () => {
    if (!canStart) return;
    const keys = (raw) => splitKeys(raw).join("\n");
    const cfg = { provider_mode: isVertex ? "vertex" : "auto" };
    if (isVertex) cfg.vertex_sa_json = vertex.trim();
    if (keys(groq)) cfg.groq_api_key = keys(groq);
    if (!isVertex && keys(gemini)) cfg.gemini_api_key = keys(gemini);
    setSaving(true);
    setSaveFailed(false);
    // Success flips needs_setup and unmounts this screen; only a failure lands here.
    if ((await onSave(cfg)) === false) {
      setSaving(false);
      setSaveFailed(true);
    }
  };

  if (!path) {
    return (
      <div className="ob" role="dialog" aria-modal="true" aria-labelledby="ob-title">
        <div className="ob-inner ob-inner--intro">
          <header className="ob-hero">
            <div className="ob-orb">
              <Orb label="JARVIS" />
              <SetupPet act="wave" className="ob-pet" />
            </div>
            <div className="ob-word">J.A.R.V.I.S</div>
            <h1 id="ob-title" className="ob-title">
              Let&apos;s get you set up
            </h1>
            <p className="ob-lede">
              JARVIS réfléchit avec un modèle d’IA dans le cloud. Connecte-en un et il pourra discuter avec toi, utiliser tes applis, et piloter ton PC et ta TV.
            </p>
          </header>

          <div className="ob-choices">
            <button type="button" className="ob-choice" onClick={() => setPath("keys")}>
              <span className="ob-choice-ic">
                <Icon name="key" size={22} />
              </span>
              <span className="ob-choice-body">
                <span className="ob-choice-name">
                  Clés API gratuites <span className="ob-tag">Recommandé</span>
                </span>
                <span className="ob-choice-desc">
                  Groq et Google AI Studio. Pas de carte nécessaire, environ deux minutes.
                </span>
              </span>
              <Icon name="chevronRight" size={18} className="ob-choice-go" />
            </button>
            <button type="button" className="ob-choice" onClick={() => setPath("vertex")}>
              <span className="ob-choice-ic">
                <Icon name="cloud" size={22} />
              </span>
              <span className="ob-choice-body">
                <span className="ob-choice-name">Google Cloud</span>
                <span className="ob-choice-desc">
                  Vertex AI avec ton crédit Google Cloud. Nécessite un fichier de clé de compte de service.
                </span>
              </span>
              <Icon name="chevronRight" size={18} className="ob-choice-go" />
            </button>
          </div>

          <button type="button" className="ob-choice" onClick={onExplore}>Explorer sans clé d’IA</button>
          <p className="ob-lede">Lis du texte et suis des étapes dès maintenant. Connecte un fournisseur d’IA plus tard dans les paramètres.</p>
          <Privacy />
        </div>
      </div>
    );
  }

  return (
    <div className="ob" role="dialog" aria-modal="true" aria-labelledby="ob-title">
      <div className="ob-inner" key={path}>
        <nav className="ob-nav">
          <button type="button" className="ob-back" onClick={() => setPath(null)}>
            <Icon name="chevronLeft" size={18} />
            Retour
          </button>
          <span className="ob-crumb">{isVertex ? "Google Cloud" : "Clés API gratuites"}</span>
        </nav>

        <h1 id="ob-title" className="ob-title ob-title--pet">
          {isVertex ? "Connecter Google Cloud" : "Ajoute tes clés"}
          <SetupPet mood={petMood} className="ob-title-pet" />
        </h1>
        <p className="ob-lede">
          {isVertex
            ? "Colle ou choisis la clé JSON d’un compte de service qui a le rôle Utilisateur Vertex AI."
            : "Une suffit pour commencer. Avec les deux, JARVIS dispose de la voix, de la discussion et de la recherche web."}
        </p>

        {isVertex ? (
          <>
            <KeyField
              provider="vertex"
              label="Compte de service"
              purpose="Gemini chat and voice on Vertex AI"
              value={vertex}
              onChange={setVertex}
              check={vertexCheck}
              okText={extractProjectId(vertex) || undefined}
              json
            />
            <details className="ob-how">
              <summary>Comment obtenir ce fichier ?</summary>
              <ol>
                <li>In Google Cloud, open IAM &amp; Admin → Service accounts.</li>
                <li>Crée un compte de service et donne-lui le rôle Utilisateur Vertex AI.</li>
                <li>Ouvre-le, puis Clés → Ajouter une clé → Créer une clé → JSON.</li>
                <li>Choisis ici le fichier téléchargé avec Choisir un fichier.</li>
              </ol>
            </details>
            <KeyField
              provider="groq"
              label="Groq"
              purpose="Faster voice recognition with Whisper"
              optional
              value={groq}
              onChange={setGroq}
              check={groqCheck}
            />
          </>
        ) : (
          <>
            <KeyField
              provider="groq"
              label="Groq"
              purpose="Voice, “Hey Jarvis” and fast chat"
              value={groq}
              onChange={setGroq}
              check={groqCheck}
            />
            <KeyField
              provider="gemini"
              label="Google AI Studio"
              purpose="Gemini chat, web search and images"
              value={gemini}
              onChange={setGemini}
              check={geminiCheck}
            />
            {groqCheck.state === "empty" && usable(geminiCheck) && (
              <p className="ob-hint">
                <Icon name="mic" size={15} />
                Without a Groq key JARVIS can&apos;t hear you, so you&apos;ll type instead. You can
                add one later in Settings.
              </p>
            )}
            <p className="ob-hint">
              <Icon name="info" size={15} />
              Tu as plusieurs clés ? Mets-en une par ligne. Les limites gratuites sont comptées par clé, donc JARVIS passe à la suivante quand l’une est épuisée.
            </p>
          </>
        )}

        <div className="ob-foot">
          {saveFailed && (
            <p className="ob-error" role="alert">
              Couldn&apos;t save to this phone&apos;s secure storage. Try again.
            </p>
          )}
          <button type="button" className="ob-start" disabled={!canStart} onClick={start}>
            {startLabel}
          </button>
          <Privacy />
        </div>
      </div>
    </div>
  );
}
