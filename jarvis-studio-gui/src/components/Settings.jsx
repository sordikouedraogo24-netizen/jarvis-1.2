import { useState, useEffect } from "react";
import { IS_MOBILE } from "../hooks/useAssistant";
import {
  androidPlatform,
  getGrantedFolder,
  pickGrantedFolder,
  requestCalendarPermission,
  requestNotificationAccess,
} from "../brain/platform";
import { modelClassFor } from "../brain/modelPolicy";
import * as quota from "../brain/quota";
import { normalizeWakeSensitivity } from "../brain/platform/wakeword";
import {
  loadSkills,
  parseSkillFile,
  saveSkills,
  MAX_SKILLS,
  MAX_SKILL_FILE_CHARS,
} from "../brain/skillStore";
import Icon from "./Icon";
import EcosystemHealth from "./EcosystemHealth";
import AboutYou from "./AboutYou";
import SetupCheck from "./SetupCheck";
import UpdateSettings from "./UpdateSettings";
import { IntentLogGroup, SelfTestGroup } from "./SelfTest";
import StateMessage from "./StateMessage";
import EventLogSettings from "./EventLogSettings";
import PcToolsSettings from "./PcToolsSettings";
import DeviceLinkSettings from "./DeviceLinkSettings";
import McpSettings from "./McpSettings";
import AlarmClashSetting from "./AlarmClashSetting";
import GestureControls from "./GestureControls";
import VoicePicker from "./VoicePicker";
import { ActionRow, Field, Group, More, Toggle, WIDE_QUERY, Warn } from "./Sheet";
import { useAndroidBack } from "../hooks/useAndroidBack";

// Fallback model groups — used only until the backend's per-key discovery arrives
// via sysInfo.available_models (Phase 3), which lists ONLY models the active keys
// can actually serve (Vertex curated / Gemini-key / Groq / local Ollama). Kept
// deliberately tiny; the live discovered list supersedes it.
const FALLBACK_GROUPS = [
  { label: "Auto", opts: [{ value: "auto", label: "Auto — choisir le meilleur modèle pour chaque requête" }] },
];

const MOBILE_FALLBACK_GROUPS = [
  { label: "Auto", opts: [{ value: "auto", label: "Auto — choisir le meilleur modèle de l’offre gratuite" }] },
];

// Settings ▸ Voice ▸ Languages I speak: what speech-to-text listens for (stt.ts
// speechOptions). The values are SPEECH_LANGUAGES there.
const SPEECH_LANGUAGE_OPTS = [
  {
    value: "fr",
    label: "Français",
    hint: "Ce que tu dis est écrit en français, et JARVIS te répond à voix haute avec une voix française. Les commandes instantanées du téléphone (lampe, volume…) sont encore en anglais : en français, c'est l'IA qui s'en charge.",
  },
  {
    value: "en",
    label: "Anglais",
    hint: "Ce que tu dis est écrit en anglais, même quand un mot n’en est pas.",
  },
  {
    value: "en-hi",
    label: "Anglais et hindi",
    hint: "Le hinglish s’écrit en lettres romaines, comme tu le taperais : « torch on karo aur volume kam karo ».",
  },
  {
    value: "auto",
    label: "Toutes les langues (détection automatique)",
    hint: "Each request is written in the language you spoke. Instant phone commands are English only; anything else is answered by the AI model.",
  },
];

const TTS_OPTS = [
  { value: "piper", label: "Piper — voix neuronale hors ligne, gratuite", short: "Piper" },
  { value: "elevenlabs", label: "ElevenLabs — cloud premium, nécessite une clé", short: "ElevenLabs" },
  { value: "chirp", label: "Google Chirp 3 HD — sur tes crédits GCP", short: "Chirp 3 HD" },
  { value: "edge-tts", label: "Edge TTS — en ligne", short: "Edge TTS" },
  { value: "pyttsx3", label: "pyttsx3 — hors ligne, robotique", short: "pyttsx3" },
  { value: "off", label: "Désactivé", short: "Désactivé" },
];

const PROVIDER_NAME = {
  auto: "Auto",
  vertex: "Vertex AI",
  gemini: "Gemini",
  groq: "Groq",
  openrouter: "OpenRouter",
  nvidia: "NVIDIA NIM",
  mistral: "Mistral",
  offline: "Offline",
};

// The phone's index: the everyday pages, then the rest folded under one Advanced row.
const MOBILE_SECTIONS = [
  ["", ["voice", "keys", "models", "linked", "interface", "about", "doctor"]],
  ["Advanced", ["location", "calendar", "files", "skills", "routing", "gestures", "diagnostics"]],
];
const ADVANCED_IDS = MOBILE_SECTIONS[1][1];

const isGemini = (m) => /^(gemini|gemma)/i.test(m || "");

/* ── Building blocks (shared ones live in Sheet.jsx) ─────────────────────────── */

/** Two-click Remove for a saved key (the first click arms, the second deletes). */
function RemoveKey({ name, configured, onSave }) {
  const [armed, setArmed] = useState(false);
  if (!configured) return null;
  return (
    <button
      type="button"
      className={`key-remove ${armed ? "key-remove--armed" : ""}`}
      onClick={() => {
        if (!armed) return setArmed(true);
        setArmed(false);
        onSave({ [name]: "" }); // an empty value deletes the stored secret
      }}
      onBlur={() => setArmed(false)}
      title="Supprimer cette clé enregistrée"
    >
      {armed ? "Confirmer la suppression" : "Retirer"}
    </button>
  );
}

/** A secret: name, whether one is stored, and a write-only field to replace it. */
function KeyField({
  label,
  note,
  configured,
  status,
  value,
  onChange,
  placeholder,
  multiline,
  removeName,
  onSave,
}) {
  const Input = multiline ? "textarea" : "input";
  return (
    <div className="sp-field sp-key">
      <div className="sp-key-hd">
        <span className="sp-label">{label}</span>
        <span className={`sp-lamp ${configured ? "sp-lamp--on" : ""}`}>
          {status || (configured ? "Connecté" : "Non défini")}
        </span>
        {removeName && <RemoveKey name={removeName} configured={configured} onSave={onSave} />}
      </div>
      {note && <div className="sp-desc">{note}</div>}
      <Input
        className="sp-input sp-mono"
        type={multiline ? undefined : "password"}
        rows={multiline ? 2 : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={configured ? "Enregistré. Colle une nouvelle clé pour la remplacer" : placeholder}
        autoComplete="off"
        spellCheck={false}
      />
    </div>
  );
}

/* ── Routing + quota readouts ──────────────────────────────────────────────── */

/**
 * Free-tier route health.
 *
 * JARVIS benches a model+key after a 429 and skips it until it recovers, which is
 * what stops the free tier dead-ending on rate limits. Without this panel that is
 * entirely invisible: "I've used up the free quota, back in about 4 minutes" is
 * unverifiable, and a route benched for a day off one bad window has no way back
 * short of re-saving your keys. Read-only apart from the reset.
 */
function QuotaPanel() {
  const [snap, setSnap] = useState(() => quota.snapshot());
  // Countdowns go stale on their own, so re-read while the panel is open.
  useEffect(() => {
    const t = setInterval(() => setSnap(quota.snapshot()), 5000);
    return () => clearInterval(t);
  }, []);

  const benched = snap.benched ?? [];
  const remaining = Object.entries(snap.remaining ?? {});

  const label = (s) => {
    if (s < 60) return `${s}s`;
    if (s < 3600) return `${Math.round(s / 60)} min`;
    if (s < 86400) return `${Math.round(s / 3600)}h`;
    return "tomorrow";
  };

  return (
    <Group title="Limites de débit">
      <div className="sp-field">
        {benched.length === 0 ? (
          <div className="sp-status">
            <span className="sp-lamp sp-lamp--on">Toutes les routes sont disponibles</span>
          </div>
        ) : (
          <>
            <div className="sp-status">
              <span className="sp-lamp sp-lamp--warn">
                {benched.length} en pause après une limite de débit
              </span>
              <button
                type="button"
                className="sp-btn sp-btn--quiet"
                onClick={() => {
                  quota.clear();
                  setSnap(quota.snapshot());
                }}
              >
                Tout effacer
              </button>
            </div>
            <div className="sp-table">
              {benched.map((b) => (
                <div className="quota-row" key={`${b.route}`}>
                  <span className="quota-route">{b.route.split("\u001f").join(" / ")}</span>
                  <span className="quota-eta">de retour dans {label(b.secondsLeft)}</span>
                </div>
              ))}
            </div>
          </>
        )}
        {remaining.length > 0 && (
          <div className="sp-desc">
            Restant signalé :{" "}
            {remaining.map(([k, v]) => `${k.split("\u001f").pop()} ${v}`).join(", ")}
          </div>
        )}
        <More>
          A route is one model on one key. After a rate limit JARVIS rests that route and uses the
          next one instead of failing. Clearing only helps if you&apos;ve fixed the cause.
        </More>
      </div>
    </Group>
  );
}

/**
 * Smart routing (brain/modelRanker.ts). Every model the keys reach is ranked from
 * benchmarks (an LLM with Google Search only estimates the ones the catalog lacks);
 * each request goes to the weakest model that is still good enough, falling through
 * to the next on failure. Re-ranked on its own whenever a key is added or removed.
 */
const TIER_LABEL = { fast: "Fast", mid: "Everyday", flagship: "Flagship" };
const SOURCE_LABEL = { benchmark: "Benchmark", llm: "Estimated", guess: "Unscored" };

function RoutingSection({ routing, onRerank }) {
  const r = routing || {};
  const models = r.models || [];
  const c = r.counts || {};
  return (
    <Group title="Classement des modèles">
      <div className="sp-field">
        <div className="sp-status">
          <span className={`sp-lamp ${models.length ? "sp-lamp--on" : ""}`}>
            {r.in_progress
              ? "Classement…"
              : models.length
                ? `${models.length} modèles classés`
                : "Pas encore classé"}
          </span>
          {onRerank && (
            <button
              type="button"
              className="sp-btn sp-btn--quiet"
              disabled={!!r.in_progress}
              onClick={onRerank}
              title="Relire les modèles de chaque fournisseur et rechercher à nouveau ceux sans données de benchmark"
            >
              {r.in_progress ? "Classement…" : "Re-rank"}
            </button>
          )}
        </div>
        {/* The last ranking run's own outcome already carries the counts, so it
            replaces the computed summary instead of repeating it. */}
        {models.length === 0 && !r.in_progress ? (
          <div className="sp-desc">
            JARVIS classe tes modèles dès qu’il peut les voir. D’ici là, il utilise ses niveaux Gemini et Groq intégrés.
          </div>
        ) : (
          !r.in_progress && (
            <div className="sp-desc">
              {r.last_result ||
                `${c.benchmark || 0} sur ${models.length} notés d’après des benchmarks` +
                  (c.llm ? `, ${c.llm} estimés` : "") +
                  (c.guess ? `, ${c.guess} pas encore notés` : "") +
                  "."}
            </div>
          )
        )}
      </div>
      {models.length > 0 && (
        <div className="route-list">
          {models.map((m, i) => (
            <div className="route-row" key={`${m.provider}/${m.model}`} title={m.basis || ""}>
              <span className="route-n">{i + 1}</span>
              <span className="route-id">{m.model}</span>
              <span className={`route-tier route-tier--${m.tier}`}>
                {TIER_LABEL[m.tier] || m.tier}
              </span>
              <span className="route-score">{m.score}</span>
              <span className={`route-note route-src--${m.source}`}>
                {m.provider}, {(SOURCE_LABEL[m.source] || m.source).toLowerCase()}
                {m.basis ? ` (${m.basis})` : ""}
                {!m.tools ? ". Discussion seulement, sans appel d’outils" : ""}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="sp-field">
        <More>
          Chaque requête reçoit le niveau le plus faible capable de la traiter : la discussion rapide va vers Rapide, les commandes courantes vers Courant, le raisonnement difficile vers Haut de gamme. Si ce modèle échoue ou atteint une limite de débit, le suivant prend le relais, puis les niveaux plus forts, puis les plus faibles. Le classement se met à jour tout seul quand tu ajoutes ou retires une clé.
          <br />
          <br />
          Les scores viennent de l’Artificial Analysis Intelligence Index ({r.catalog ||
            "benchmark"}{" "}
          snapshot). Models it doesn&apos;t cover are estimated by {r.estimated_by || "un LLM"} avec Google Search quand tu appuies sur Reclasser.
        </More>
      </div>
    </Group>
  );
}

/* ── Settings ──────────────────────────────────────────────────────────────── */

export default function Settings({
  updater,
  initialPage, // open on this page (the home screen's Status rows link straight in)
  sysInfo,
  onClose,
  onSave,
  onSetLocation,
  onRefreshModels,
  onRerankModels,
  onRepairSetup,
  onSelfTest,
  onOpenCustomize,
  gestureControls,
  onOpenHandsFree,
  pcState,
  pcVersion,
  pcTools,
  deviceLink,
  mcp,
  tasks,
  onPair,
}) {
  // Re-discover models when the panel opens so the dropdown is current (e.g. a
  // local Ollama model pulled since launch, or a key just added in another client).
  // Cheap — the backend skips the network when credentials are unchanged.
  useEffect(() => {
    onRefreshModels && onRefreshModels();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- once per open, not per sysInfo change

  // ponytail: read once on open; resizing across the breakpoint mid-session keeps the first layout.
  const [wide] = useState(() => window.matchMedia?.(WIDE_QUERY).matches ?? false);
  const [page, setPage] = useState(initialPage || (wide ? "models" : null));
  const [query, setQuery] = useState(""); // the index's search box, as on the desktop
  const [advancedOpen, setAdvancedOpen] = useState(
    () => IS_MOBILE && ADVANCED_IDS.includes(initialPage),
  );

  // With unsaved edits the first close (Back, Esc, ✕ or a tap outside) only warns, so a
  // stray tap can't throw away a pasted key (as on the desktop). `requestClose` is
  // declared below, where `dirty` is known; these handlers only run after render.
  const [closeArmed, setCloseArmed] = useState(false);

  // Android back: leave the page first, then close Settings.
  useAndroidBack(true, () => (!wide && page ? setPage(null) : requestClose()));

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && requestClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Prefer the backend's per-key discovered list; fall back to the curated set
  // until it lands. Both share the {label, opts:[{value,label}]} shape.
  const modelGroups =
    Array.isArray(sysInfo.available_models) && sysInfo.available_models.length
      ? sysInfo.available_models
      : IS_MOBILE
        ? MOBILE_FALLBACK_GROUPS
        : FALLBACK_GROUPS;
  const allValues = modelGroups.flatMap((g) =>
    g.opts.filter((o) => o.selectable !== false).map((o) => o.value),
  );
  // Local (Ollama) models discovered by the backend — the offline-mode picker.
  const localOpts = modelGroups.find((g) => g.kind === "local")?.opts ?? [];
  // "" means no override, which the brain treats exactly like "auto".
  const [model, setModel] = useState((sysInfo.model_override ?? sysInfo.model) || "auto");
  // Provider EDITION: vertex | gemini | groq (| offline on desktop). Keep the
  // reported mode verbatim — coercing vertex→gemini silently kicked mobile users
  // off their Vertex AI (GCP credit) tier every time they saved Settings.
  const [providerMode, setProviderMode] = useState(
    sysInfo.provider_mode || (IS_MOBILE ? "auto" : "groq"),
  );
  const [wakeWordOn, setWakeWordOn] = useState(sysInfo.wake_word !== false);
  const [ttsVoice, setTtsVoice] = useState(sysInfo.tts_voice ?? "");
  const [speechLanguages, setSpeechLanguages] = useState(sysInfo.speech_languages || "fr");
  const [handsFreeOn, setHandsFreeOn] = useState(sysInfo.hands_free === true);
  const [wakeSensitivity, setWakeSensitivity] = useState(
    normalizeWakeSensitivity(sysInfo.wake_sensitivity),
  );
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [autoSwitch, setAutoSwitch] = useState(sysInfo.auto_switch_models !== false);
  const [offlineModel, setOfflineModel] = useState(sysInfo.offline_model ?? "");
  const [ollamaUrl, setOllamaUrl] = useState(sysInfo.ollama_url ?? "http://localhost:11434");
  const [locInput, setLocInput] = useState("");
  const [grantedFolder, setGrantedFolderState] = useState(() => getGrantedFolder());
  const chooseFolder = async () => {
    const res = await pickGrantedFolder();
    if (res.ok && res.folder) setGrantedFolderState(res.folder);
  };
  const pinnedLoc = sysInfo.manual_location; // {lat,lon,label} or null = automatic
  const pinLocation = () => {
    const p = locInput.trim();
    if (p && onSetLocation) {
      onSetLocation({ place: p });
      setLocInput("");
    }
  };
  const [tts, setTts] = useState(sysInfo.tts ?? "piper");
  const [dirs, setDirs] = useState(sysInfo.allowed_dirs ?? []);
  const [newDir, setNewDir] = useState("");
  const [storageDir, setStorageDir] = useState(sysInfo.storage_dir ?? "");
  const [vertexSaJson, setVertexSaJson] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [openrouterKey, setOpenrouterKey] = useState("");
  const [mistralKey, setMistralKey] = useState("");
  const [nvidiaKey, setNvidiaKey] = useState("");
  const [tavilyKey, setTavilyKey] = useState("");
  const [keenableKey, setKeenableKey] = useState("");
  const [elevenKey, setElevenKey] = useState("");
  const [mapsKey, setMapsKey] = useState("");
  const [sysAlerts, setSysAlerts] = useState(!!sysInfo.system_alerts);
  const [calendarSync, setCalendarSync] = useState(sysInfo.calendar_sync !== false);
  const [pcCommands, setPcCommands] = useState(sysInfo.pc_commands !== false);
  const [waMode, setWaMode] = useState(sysInfo.wa_mode || "off");
  const [waAllowed, setWaAllowed] = useState(sysInfo.wa_allowed || "");
  const [telegramOn, setTelegramOn] = useState(sysInfo.telegram_on === true);
  const [telegramAllowed, setTelegramAllowed] = useState(sysInfo.telegram_allowed || "");
  const [bgAnswer, setBgAnswer] = useState(sysInfo.bg_answer === true);
  const [telegramToken, setTelegramToken] = useState("");
  const [autopilotModel, setAutopilotModel] = useState(sysInfo.autopilot_model ?? "");
  const [autopilotThinking, setAutopilotThinking] = useState(
    (sysInfo.autopilot_thinking ?? -1) === 0 ? "off" : "dynamic",
  );
  const [autopilotVision, setAutopilotVision] = useState(sysInfo.autopilot_vision !== false);
  const [ovlEnabled, setOvlEnabled] = useState(sysInfo.overlay?.enabled !== false);
  const [ovlApps, setOvlApps] = useState(sysInfo.overlay?.apps ?? []);
  // Preserve whatever mode is in effect (it can be changed by voice via
  // set_overlay) so saving Settings doesn't silently reset it to "except".
  const [ovlMode] = useState(sysInfo.overlay?.mode ?? "except");
  const [newApp, setNewApp] = useState("");
  const [skills, setSkills] = useState(() => loadSkills());
  const [skillMessage, setSkillMessage] = useState("");
  const [importingSkill, setImportingSkill] = useState(false);

  const importSkill = async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImportingSkill(true);
    try {
      if (file.size > MAX_SKILL_FILE_CHARS * 4) throw new Error("Le fichier de compétence est trop volumineux.");
      const imported = parseSkillFile(file.name, await file.text());
      const current = loadSkills();
      if (current.length >= MAX_SKILLS) throw new Error("Tu as atteint la limite de 50 compétences.");
      const next = [...current, imported];
      saveSkills(next);
      setSkills(next);
      setSkillMessage(`« ${imported.name} » importé. Relis ses instructions, puis active-le.`);
    } catch (error) {
      setSkillMessage(error?.message || "Impossible d’importer cette compétence.");
    } finally {
      input.value = "";
      setImportingSkill(false);
    }
  };

  const changeSkills = (next) => {
    try {
      saveSkills(next);
      setSkills(next);
      setSkillMessage("Bibliothèque de compétences enregistrée.");
    } catch (error) {
      setSkillMessage(error?.message || "Impossible d’enregistrer la bibliothèque de compétences.");
    }
  };

  const addApp = () => {
    const a = newApp
      .trim()
      .toLowerCase()
      .replace(/\.exe$/, "");
    if (a && !ovlApps.includes(a)) setOvlApps([...ovlApps, a]);
    setNewApp("");
  };
  const removeApp = (a) => setOvlApps(ovlApps.filter((x) => x !== a));

  const addDir = () => {
    const d = newDir.trim().replace(/^["']|["']$/g, "");
    if (d && !dirs.includes(d)) setDirs([...dirs, d]);
    setNewDir("");
  };
  const removeDir = (d) => setDirs(dirs.filter((x) => x !== d));

  const buildCfg = () => {
    // Image models are intentionally not chat models. A hand-typed image id must
    // not sneak around the disabled entry in the model picker.
    const chatModel = modelClassFor(model) === "image" ? "auto" : model;
    const cfg = {
      model_override: chatModel,
      tts,
      allowed_dirs: dirs,
      system_alerts: sysAlerts,
      calendar_sync: calendarSync,
      overlay: { enabled: ovlEnabled, mode: ovlMode, apps: ovlApps },
      autopilot_model: autopilotModel.trim(),
      autopilot_thinking: autopilotThinking === "off" ? 0 : -1,
      autopilot_vision: autopilotVision,
      provider_mode: providerMode,
    };
    cfg.auto_switch_models = autoSwitch;
    if (IS_MOBILE) cfg.wake_word = wakeWordOn;
    if (IS_MOBILE) cfg.wake_sensitivity = wakeSensitivity;
    if (IS_MOBILE) cfg.tts_voice = ttsVoice;
    if (IS_MOBILE) cfg.speech_languages = speechLanguages;
    if (IS_MOBILE) cfg.hands_free = handsFreeOn;
    if (IS_MOBILE) {
      cfg.pc_commands = pcCommands;
      cfg.wa_mode = waMode;
      cfg.wa_allowed = waAllowed;
      cfg.telegram_on = telegramOn;
      cfg.telegram_allowed = telegramAllowed;
      cfg.bg_answer = bgAnswer;
      if (telegramToken.trim()) cfg.telegram_bot_token = telegramToken.trim();
    }
    // Offline-only fields — sent just for the offline edition so switching modes
    // doesn't trigger needless model re-discovery.
    if (providerMode === "offline") {
      cfg.offline_model = offlineModel.trim();
      cfg.ollama_url = ollamaUrl.trim();
    }
    if (storageDir.trim()) cfg.storage_dir = storageDir.trim();
    if (vertexSaJson.trim()) cfg.vertex_sa_json = vertexSaJson.trim();
    if (groqKey.trim()) cfg.groq_api_key = groqKey.trim();
    if (geminiKey.trim()) cfg.gemini_api_key = geminiKey.trim();
    if (openrouterKey.trim()) cfg.openrouter_api_key = openrouterKey.trim();
    if (mistralKey.trim()) cfg.mistral_api_key = mistralKey.trim();
    if (nvidiaKey.trim()) cfg.nvidia_api_key = nvidiaKey.trim();
    if (tavilyKey.trim()) cfg.tavily_api_key = tavilyKey.trim();
    if (keenableKey.trim()) cfg.keenable_api_key = keenableKey.trim();
    if (elevenKey.trim()) cfg.elevenlabs_api_key = elevenKey.trim();
    if (mapsKey.trim()) cfg.google_maps_key = mapsKey.trim();
    return cfg;
  };
  const cfgNow = JSON.stringify(buildCfg());
  const [cfgOnOpen] = useState(cfgNow);
  const dirty = cfgNow !== cfgOnOpen;
  function requestClose() {
    if (dirty && !closeArmed) setCloseArmed(true);
    else onClose();
  }

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError("");
    try {
      if ((await onSave(buildCfg())) === false) {
        setSaveError("Certains paramètres n’ont pas pu être enregistrés. Vérifie l’avertissement et réessaie.");
        return;
      }
      onRefreshModels && onRefreshModels();
      onClose();
    } catch (error) {
      setSaveError(error?.message || "Impossible d’enregistrer les paramètres. Réessaie.");
    } finally {
      setSaving(false);
    }
  };

  const geminiSelected = isGemini(model);
  const nativeAudio = /native-audio/.test(model);
  const imageModelSelected = modelClassFor(model) === "image";

  /* ── Pages ── */

  const desktopModelsPage = (
    <>
      <Group title="Fournisseur">
        <Field>
          <select
            className="sp-input"
            value={providerMode}
            onChange={(e) => setProviderMode(e.target.value)}
            aria-label="Fournisseur d’IA"
          >
            <option value="vertex">Vertex AI — Gemini avec tes crédits Google Cloud</option>
            <option value="gemini">Clé API Gemini — avec Groq en secours</option>
            <option value="offline">Hors ligne — un modèle Ollama local, sans cloud</option>
          </select>
          {providerMode === "vertex" &&
            (sysInfo.has_vertex_sa ? (
              <div className="sp-desc">
                Facturé à ton projet Google Cloud via ta connexion gcloud. Connexion détectée.
              </div>
            ) : (
              <Warn>
                Aucune connexion gcloud trouvée. Lance <code>gcloud auth application-default login</code>.
              </Warn>
            ))}
          {providerMode === "gemini" &&
            (sysInfo.has_gemini_key ? (
              <div className="sp-desc">Gemini fonctionne avec ta clé API. Vertex reste désactivé.</div>
            ) : (
              <Warn>Ajoute une clé Gemini dans Clés API.</Warn>
            ))}
        </Field>
        {providerMode === "offline" && (
          <>
            <Field
              label="Modèle local"
              hint="Plus lent et moins capable que les niveaux cloud. Les commandes fonctionnent quand même."
            >
              <select
                className="sp-input"
                value={offlineModel}
                onChange={(e) => setOfflineModel(e.target.value)}
              >
                <option value="">Auto — le premier modèle installé</option>
                {localOpts.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              {localOpts.length === 0 && (
                <Warn>
                  Aucun modèle local à {ollamaUrl}. Installe Ollama, puis télécharge-en un, par ex.{" "}
                  <code>ollama pull llama3.1</code>.
                </Warn>
              )}
            </Field>
            <Field label="Adresse d’Ollama">
              <input
                type="text"
                className="sp-input sp-mono"
                value={ollamaUrl}
                onChange={(e) => setOllamaUrl(e.target.value)}
                placeholder="http://localhost:11434"
              />
            </Field>
          </>
        )}
      </Group>

      <Group title="Modèle de discussion">
        <Field>
          <select
            className="sp-input"
            value={allValues.includes(model) ? model : "__custom"}
            onChange={(e) => {
              if (e.target.value !== "__custom") setModel(e.target.value);
            }}
            aria-label="Modèle de discussion"
          >
            {modelGroups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.opts.map((o) => (
                  <option key={o.value} value={o.value} disabled={o.selectable === false}>
                    {o.label}
                  </option>
                ))}
              </optgroup>
            ))}
            {!allValues.includes(model) && <option value="__custom">Custom: {model}</option>}
          </select>
          {geminiSelected && sysInfo.has_vertex_sa && (
            <div className="sp-desc">Servi par Vertex AI avec tes crédits Google Cloud.</div>
          )}
          {geminiSelected && !sysInfo.has_vertex_sa && !sysInfo.has_gemini_key && (
            <Warn>
              C’est un modèle Gemini. Ajoute une clé Gemini dans Clés API, ou connecte-toi à Vertex avec gcloud.
            </Warn>
          )}
          {imageModelSelected && (
            <Warn>
              Les modèles d’images ne font que des images, donc l’enregistrement garde Auto pour la discussion. Demande une image à JARVIS et il utilisera ce modèle de lui-même.
            </Warn>
          )}
          {nativeAudio && (
            <div className="sp-desc">
              Native-audio models talk through Google&apos;s Live API: full-duplex voice with
              barge-in, no Whisper or TTS. Typed messages use a Gemini text model. Needs Vertex or a
              Gemini key.
            </div>
          )}
          <details className="sp-more" open={!allValues.includes(model)}>
            <summary>Utiliser un identifiant de modèle</summary>
            <input
              type="text"
              className="sp-input sp-mono"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="identifiant exact du modèle"
              spellCheck={false}
            />
          </details>
          <More>
            En Auto, chaque requête va vers le modèle classé le plus faible capable de la traiter, parmi tous les fournisseurs pour lesquels tu as une clé. L’ordre se trouve sous Routage. Les demandes d’images sautent la discussion et vont directement vers un modèle Gemini réservé aux images.
          </More>
        </Field>
        <Toggle
          label="Basculer quand un modèle est indisponible"
          checked={autoSwitch}
          onChange={setAutoSwitch}
          hint={
            autoSwitch
              ? "Si ton modèle est limité en débit ou en panne, le suivant dans l’ordre de routage répond, et la réponse l’indique."
              : "Seul ce modèle est utilisé. Plusieurs clés pour lui tournent quand même. Quand elles sont épuisées, le tour échoue et le dit."
          }
        />
      </Group>
    </>
  );

  // Phone: the provider list is Auto plus every provider you have a key for, and
  // the model list is exactly what those keys reach (sysInfo.reachable_models). An
  // option's value carries its provider ("groq::llama-…"): the same id can be
  // served by two providers, and picking a model picks its provider too.
  const keyedProviders = ["gemini", "vertex", "groq", "openrouter", "nvidia", "mistral"].filter(
    (p) => (p === "vertex" ? sysInfo.has_vertex_sa : sysInfo[`has_${p}_key`]),
  );
  const reachable = (sysInfo.reachable_models || []).filter(
    (g) => providerMode === "auto" || g.provider === providerMode,
  );
  const modelValue = model === "auto" ? "auto" : `${providerMode}::${model}`;
  const modelListed = reachable.some((g) =>
    g.models.some((m) => `${g.provider}::${m}` === modelValue),
  );
  const providerName = PROVIDER_NAME[providerMode] || providerMode;
  const pickProvider = (next) => {
    setProviderMode(next);
    // A model the new provider can't serve would silently stop routing.
    const stays =
      next === "auto" ||
      (sysInfo.reachable_models || []).some((g) => g.provider === next && g.models.includes(model));
    if (!stays) setModel("auto");
  };
  const fallbackHint =
    model !== "auto"
      ? autoSwitch
        ? `Si ${model} est limité en débit ou en panne, un autre modèle ${providerName} répond d’abord, puis d’autres fournisseurs. La réponse l’indique.`
        : `Seul ${model} est utilisé. Plusieurs clés pour lui tournent quand même. Quand elles sont épuisées, le tour échoue et le dit.`
      : autoSwitch
        ? `Si tous les modèles ${providerName} sont limités en débit ou en panne, un autre fournisseur répond, et la réponse l’indique.`
        : `Seuls les modèles ${providerName} sont utilisés. Quand ils sont tous épuisés, le tour échoue et le dit.`;

  const mobileModelsPage = (
    <>
      <Group title="Fournisseur">
        <Field
          hint={
            providerMode === "auto"
              ? "Chaque requête va vers le meilleur modèle parmi toutes tes clés."
              : `La discussion et les tâches du téléphone utilisent ${providerName}. La saisie vocale n’est pas affectée.`
          }
        >
          <select
            className="sp-input"
            value={providerMode}
            onChange={(e) => pickProvider(e.target.value)}
            aria-label="Fournisseur d’IA"
          >
            <option value="auto">Auto</option>
            {keyedProviders.map((p) => (
              <option key={p} value={p}>
                {PROVIDER_NAME[p]}
              </option>
            ))}
            {providerMode !== "auto" && !keyedProviders.includes(providerMode) && (
              <option value={providerMode}>{providerName} (pas de clé)</option>
            )}
          </select>
          {["openrouter", "nvidia", "mistral"].includes(providerMode) && (
            <Warn>
              {providerName}&apos;s free models run on shared capacity and are often busy, so
              replies can be slow or fail.
            </Warn>
          )}
        </Field>
      </Group>

      <Group title="Modèle de discussion">
        <Field
          hint={
            model !== "auto"
              ? `Chaque requête va vers ${model} sur ${providerName}.`
              : providerMode === "auto"
                ? "JARVIS choisit le modèle pour chaque requête : un modèle rapide pour la conversation courante, un plus fort pour le vrai travail."
                : `JARVIS choisit le meilleur modèle ${providerName} pour chaque requête.`
          }
        >
          <select
            className="sp-input"
            value={modelListed || model === "auto" ? modelValue : "__custom"}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "__custom") return;
              if (v === "auto") return setModel("auto");
              const [p, ...rest] = v.split("::");
              setProviderMode(p);
              setModel(rest.join("::"));
            }}
            aria-label="Modèle de discussion"
          >
            <option value="auto">
              {providerMode === "auto" ? "Auto" : `Auto — le meilleur modèle ${providerName}`}
            </option>
            {reachable.map((g) => (
              <optgroup key={g.provider} label={PROVIDER_NAME[g.provider]}>
                {g.models.map((m) => (
                  <option key={m} value={`${g.provider}::${m}`}>
                    {m}
                  </option>
                ))}
              </optgroup>
            ))}
            {!modelListed && model !== "auto" && (
              <option value="__custom">{model} (injoignable)</option>
            )}
          </select>
          {reachable.length === 0 && (
            <div className="sp-desc">Models appear here once your keys&apos; model lists load.</div>
          )}
          {!modelListed && model !== "auto" && (
            <Warn>Aucune de tes clés ne liste {model}  — il n’est plus disponible. Choisis un autre modèle ou Auto.</Warn>
          )}
        </Field>
        {!(providerMode === "auto" && model === "auto") && (
          <Toggle
            label="Basculer en cas d’indisponibilité"
            checked={autoSwitch}
            onChange={setAutoSwitch}
            hint={fallbackHint}
          />
        )}
        <div className="sp-field">
          <More>
            Auto sends each request to the weakest ranked model that can handle it; the order is
            under Routing. If that model is rate-limited, the next one takes over. Image requests
            skip chat and go straight to an image-only Gemini model.
          </More>
        </div>
      </Group>
    </>
  );

  const modelsPage = IS_MOBILE ? mobileModelsPage : desktopModelsPage;

  const routingPage = (
    <>
      <RoutingSection routing={sysInfo.routing} onRerank={onRerankModels} />
      <QuotaPanel />
    </>
  );

  const multiKeyHint =
    "Les limites gratuites sont comptées par clé. Colles-en plusieurs, une par ligne, et JARVIS passe de l’une à l’autre.";
  const keysPage = (
    <>
      <p className="sp-lede">
        {IS_MOBILE
          ? "Keys stay on this device. A saved key is never shown again; paste a new one to replace it."
          : "Les clés sont stockées dans les données de l’appli, hors du dossier du projet. Une clé enregistrée n’est jamais réaffichée."}
      </p>
      {IS_MOBILE && providerMode === "vertex" ? (
        <Group title="Vertex AI">
          <KeyField
            label="JSON du compte de service"
            configured={sysInfo.has_vertex_sa}
            status={sysInfo.vertex_project ? `Projet ${sysInfo.vertex_project}` : undefined}
            note="Runs Gemini chat on your Google Cloud credits."
            value={vertexSaJson}
            onChange={setVertexSaJson}
            placeholder="Colle tout le fichier JSON"
            multiline
          />
          <KeyField
            label="Groq"
            configured={sysInfo.has_groq_key}
            note="Optional. Uses Whisper for “Hey Jarvis” and voice input instead of Chirp. Chat stays on Vertex."
            value={groqKey}
            onChange={setGroqKey}
            placeholder="gsk_…"
            removeName="groq_api_key"
            onSave={onSave}
          />
        </Group>
      ) : (
        <Group title="Discussion et voix">
          <KeyField
            label="Groq"
            configured={sysInfo.has_groq_key}
            note="Voice input and chat."
            value={groqKey}
            onChange={setGroqKey}
            placeholder="gsk_…  une par ligne"
            multiline
            removeName="groq_api_key"
            onSave={onSave}
          />
          <KeyField
            label={IS_MOBILE ? "Google" : "Gemini"}
            configured={sysInfo.has_gemini_key}
            value={geminiKey}
            onChange={setGeminiKey}
            placeholder={IS_MOBILE ? "AIza… ou AQ.…  une par ligne" : "AIza…  une par ligne"}
            multiline
            removeName="gemini_api_key"
            onSave={onSave}
          />
          <div className="sp-field">
            <div className="sp-desc">{multiKeyHint}</div>
          </div>
        </Group>
      )}
      {IS_MOBILE && (
        <Group title="Fournisseurs gratuits supplémentaires">
          {[
            ["OpenRouter", "openrouter", openrouterKey, setOpenrouterKey, "sk-or-…"],
            ["NVIDIA NIM", "nvidia", nvidiaKey, setNvidiaKey, "nvapi-…"],
            ["Mistral", "mistral", mistralKey, setMistralKey, "Clé API Mistral"],
          ].map(([label, id, value, set, hint]) => (
            <KeyField
              key={id}
              label={label}
              configured={sysInfo[`has_${id}_key`]}
              value={value}
              onChange={set}
              placeholder={hint}
              removeName={`${id}_api_key`}
              onSave={onSave}
            />
          ))}
          <div className="sp-field">
            <div className="sp-desc">
              Plus de quota gratuit. Leurs modèles gratuits sont trouvés et classés avec Gemini et Groq.
            </div>
            <Warn>
              Whatever a fallback answers includes what&apos;s on screen during a phone task.
              Mistral&apos;s free tier trains on the data it&apos;s sent.
            </Warn>
          </div>
        </Group>
      )}
      {IS_MOBILE && (
        <Group title="Recherche web de secours">
          <KeyField
            label="Tavily"
            configured={sysInfo.has_tavily_key}
            note="Used only when Gemini search can't answer — no key, or every key rate-limited."
            value={tavilyKey}
            onChange={setTavilyKey}
            placeholder="tvly-…"
            removeName="tavily_api_key"
            onSave={onSave}
          />
          <KeyField
            label="Keenable"
            configured={sysInfo.has_keenable_key}
            note="Used only when Gemini search can't answer, and after Tavily if a Tavily key is set. Search requests are logged under Keenable's default data policy; only an Enterprise zero-data-retention agreement differs."
            value={keenableKey}
            onChange={setKeenableKey}
            placeholder="Clé API Keenable"
            removeName="keenable_api_key"
            onSave={onSave}
          />
        </Group>
      )}
      {!IS_MOBILE && (
        <Group title="Voix et lieux">
          <KeyField
            label="ElevenLabs"
            configured={sysInfo.has_elevenlabs_key}
            note="Premium text-to-speech."
            value={elevenKey}
            onChange={setElevenKey}
            placeholder="Clé API ElevenLabs"
          />
          <KeyField
            label="Google Maps"
            configured={sysInfo.has_google_maps_key || sysInfo.places_source === "google"}
            status={
              !sysInfo.has_google_maps_key && sysInfo.places_source === "google"
                ? "Via Vertex"
                : undefined
            }
            note={
              sysInfo.places_source === "google"
                ? "Lieux proches et distances précis. Actif."
                : "Lieux proches et distances précis, à la place d’OpenStreetMap. Avec Vertex, il suffit d’activer « Places API (New) » dans ton projet."
            }
            value={mapsKey}
            onChange={setMapsKey}
            placeholder="AIza…"
          />
        </Group>
      )}
    </>
  );

  const voicePage = (
    <>
      <Group>
        {IS_MOBILE ? (
          <>
            <Toggle
              label="Mot d’éveil « Hey Jarvis »"
              checked={wakeWordOn}
              onChange={setWakeWordOn}
              hint="Écoute sur le téléphone lui-même. Rien n’est envoyé avant qu’il entende le mot d’éveil."
            />
            <Field label={`Sensibilité du mot d’éveil : ${wakeSensitivity}`}>
              <input
                aria-label="Sensibilité du mot d’éveil"
                type="range"
                min="0"
                max="100"
                step="5"
                value={wakeSensitivity}
                onChange={(event) => setWakeSensitivity(Number(event.target.value))}
                disabled={!wakeWordOn}
                style={{ width: "100%" }}
              />
              <p className="sp-desc">
                Plus haut, c’est capter la parole plus faible mais déclencher plus souvent. Plus bas, c’est plus strict. Par défaut : 60. S’applique quand tu enregistres les changements.
              </p>
            </Field>
            <Field label="Langues que je parle">
              <select
                className="sp-input"
                aria-label="Langues que je parle"
                value={speechLanguages}
                onChange={(e) => setSpeechLanguages(e.target.value)}
              >
                {SPEECH_LANGUAGE_OPTS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <p className="sp-desc">
                {SPEECH_LANGUAGE_OPTS.find((o) => o.value === speechLanguages)?.hint}
              </p>
            </Field>
            <Toggle
              label="Mains libres avec des écouteurs"
              checked={handsFreeOn}
              onChange={setHandsFreeOn}
              hint="Avec des écouteurs ou un casque, parle par-dessus JARVIS pour le couper ; il écoute plus longtemps après chaque réponse. En voiture, les réponses restent courtes."
            />
            <VoicePicker value={ttsVoice} onChange={setTtsVoice} />
            <div className="sp-field">
              <More label="Parler depuis n’importe quel écran">
                Balaye deux fois vers le bas depuis le haut de l’écran, touche le crayon (Modifier) et glisse la tuile « Parler à Jarvis » dans tes Réglages rapides. Un toucher dessus ouvre JARVIS par-dessus l’appli dans laquelle tu es, déjà à l’écoute. Sur un téléphone verrouillé, il te demande d’abord de le déverrouiller.
              </More>
            </div>
            <div className="sp-field">
              <More>
                Needs microphone permission. Speech-to-text uses Cloud Speech-to-Text on Vertex, or
                Groq Whisper on Groq and Gemini. Replies are spoken by the phone&apos;s built-in
                text-to-speech.
              </More>
            </div>
          </>
        ) : (
          <Field label="Voix">
            <select className="sp-input" value={tts} onChange={(e) => setTts(e.target.value)}>
              {TTS_OPTS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
            {tts === "piper" && (
              <div className="sp-desc">
                Privé et illimité. La voix de 60 Mo se télécharge la première fois que JARVIS parle.
              </div>
            )}
            {tts === "elevenlabs" &&
              (sysInfo.has_elevenlabs_key ? (
                <div className="sp-desc">
                  La voix la plus naturelle, mais l’offre gratuite se limite à environ 10 000 caractères par mois.
                </div>
              ) : (
                <Warn>ElevenLabs nécessite une clé. Ajoute-la dans Clés API.</Warn>
              ))}
          </Field>
        )}
        <div className="sp-field sp-row">
          <span className="sp-label">Phrase d’éveil</span>
          <span className="sp-value">« Hey Jarvis »</span>
        </div>
      </Group>
      {IS_MOBILE && (
        <Group>
          <ActionRow
            icon="mic"
            title="Faire de JARVIS l’assistant de ton téléphone"
            desc="In the screen that opens, set Digital assistant app to JARVIS. Your assistant gesture then pops JARVIS up over the app you're in, already listening, in place of your current assistant."
            onClick={() => void androidPlatform.system.control("assistant")}
          />
        </Group>
      )}
      {gestureControls && (
        <Group>
          <ActionRow
            icon="camera"
            title="Ouvrir les activités"
            desc="Read, follow steps and set up gestures in the Activities workspace."
            onClick={() => (onOpenHandsFree ? onOpenHandsFree() : setPage("gestures"))}
          />
        </Group>
      )}
    </>
  );

  const automationPage = (
    <>
      <Group title="Pilote automatique">
        <Field
          label="Modèle"
          hint={
            sysInfo.autopilot_model_active
              ? `Pilote des tâches en plusieurs étapes dans le navigateur et sur le bureau. Utilise actuellement ${sysInfo.autopilot_model_active}.`
              : "Pilote des tâches en plusieurs étapes dans le navigateur et sur le bureau. Laisse vide pour automatique."
          }
        >
          <input
            type="text"
            className="sp-input sp-mono"
            value={autopilotModel}
            onChange={(e) => setAutopilotModel(e.target.value)}
            placeholder="auto, un identifiant de modèle ou ollama:llama3.1"
            spellCheck={false}
          />
        </Field>
        <Field
          label="Raisonnement par étapes"
          hint="Dynamique réfléchit davantage sur les étapes délicates. Désactivé est le plus rapide, mais choisit de moins bons gestes sur les pages difficiles."
        >
          <select
            className="sp-input"
            value={autopilotThinking}
            onChange={(e) => setAutopilotThinking(e.target.value)}
          >
            <option value="dynamic">Dynamique (recommandé)</option>
            <option value="off">Désactivé</option>
          </select>
        </Field>
        <Toggle
          label="Regarder les captures d’écran quand il est bloqué"
          checked={autopilotVision}
          onChange={setAutopilotVision}
        />
      </Group>
      <Group title="Alertes">
        <Toggle
          label="Signaler la charge du système"
          checked={sysAlerts}
          onChange={setSysAlerts}
          hint="Processeur très sollicité, mémoire pleine ou batterie faible. Les rappels de l’agenda et les minuteurs ne sont pas concernés."
        />
      </Group>
      <Group title="Pastille d’état">
        <Toggle
          label="Afficher par-dessus les autres applis"
          checked={ovlEnabled}
          onChange={setOvlEnabled}
          hint="Une petite pastille au-dessus de la barre des tâches indique si JARVIS écoute ou travaille, avec un bouton d’arrêt."
        />
        {ovlEnabled && (
          <Field label="Le masquer dans ces applis">
            <div className="dirlist">
              {ovlApps.length === 0 && (
                <StateMessage variant="empty" icon="info" title="Affiché dans toutes les applis">
                  Add an app&apos;s process name, like chrome or code.
                </StateMessage>
              )}
              {ovlApps.map((a) => (
                <div key={a} className="dirlist-row">
                  <span className="dirlist-path" title={a}>
                    {a}
                  </span>
                  <button
                    className="dirlist-rm"
                    aria-label={`Afficher de nouveau dans ${a}`}
                    onClick={() => removeApp(a)}
                  >
                    <Icon name="close" size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="sp-inline">
              <input
                type="text"
                className="sp-input sp-mono"
                value={newApp}
                placeholder="chrome"
                onChange={(e) => setNewApp(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addApp()}
              />
              <button type="button" className="sp-btn" onClick={addApp}>
                Masquer
              </button>
            </div>
          </Field>
        )}
      </Group>
    </>
  );

  const locationPage = (
    <Group>
      <div className="sp-field sp-row">
        <span className="sp-label">Actuel</span>
        <span className="sp-value">
          {pinnedLoc?.label ? pinnedLoc.label.split(",")[0] : "Automatique"}
        </span>
      </div>
      <Field
        label={pinnedLoc?.label ? "Épingler un autre endroit" : "Épingler un lieu"}
        hint={
          IS_MOBILE
            ? "Utilise le GPS si autorisé, sinon ton IP. Épingle ta zone si la météo ou les distances sont décalées."
            : "Utilise le GPS du navigateur ou ton IP. Une épingle prime partout. Tu peux aussi dire « définis ma position sur… »."
        }
      >
        <div className="sp-inline">
          <input
            type="text"
            className="sp-input"
            value={locInput}
            placeholder="Ouaga 2000, Ouagadougou"
            onChange={(e) => setLocInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && pinLocation()}
          />
          <button
            type="button"
            className="sp-btn"
            onClick={pinLocation}
            disabled={!locInput.trim()}
          >
            Épingler
          </button>
        </div>
        {pinnedLoc?.label && (
          <button
            type="button"
            className="sp-link"
            onClick={() => onSetLocation && onSetLocation({ clear: true })}
          >
            Revenir à l’automatique
          </button>
        )}
      </Field>
    </Group>
  );

  const linkedPage = (
    <Group title="Ton PC">
      {IS_MOBILE && onPair && (
        <ActionRow
          icon="monitor"
          title="Associer un PC ou configurer ta TV"
          desc="Scan your Windows PC's code, or find your Android TV on this Wi-Fi."
          onClick={onPair}
        />
      )}
      <Toggle
        label="Permettre à mon PC de demander à ce téléphone de faire des choses"
        checked={pcCommands}
        onChange={setPcCommands}
        hint="« Mets une alarme sur mon téléphone », dit au PC ou envoyé par WhatsApp (y compris depuis un numéro que tu as autorisé) : alarmes, minuteurs, rappels, lampe torche, sonnerie, Ne pas déranger, volume et musique. Ne contacte jamais personne et ne lit jamais le téléphone. JARVIS doit être ouvert, ou avoir servi récemment, pour répondre."
      />
      {IS_MOBILE && <PcToolsSettings pcTools={pcTools} pcState={pcState} />}
      {IS_MOBILE && deviceLink && <DeviceLinkSettings deviceLink={deviceLink} pcState={pcState} />}
    </Group>
  );

  // WhatsApp on this phone (WhatsAppInbox.kt): answers listed contacts through
  // WhatsApp's own notifications, e.g. while the PC is off.
  const whatsappGroup = (
    <Group title="WhatsApp sur ce téléphone">
      <Field
        label="Répondre à WhatsApp ici"
        hint="Les messages qui commencent par « Jarvis » venant des contacts ci-dessous reçoivent une réponse via la notification WhatsApp, sans rien ouvrir à l’écran. Avec WhatsApp de ton PC aussi actif, « quand mon PC est hors ligne » laisse le PC répondre tant que ce téléphone y est connecté."
      >
        <select className="sp-input" value={waMode} onChange={(e) => setWaMode(e.target.value)}>
          <option value="off">Désactivé</option>
          <option value="pc_off">Quand mon PC est hors ligne</option>
          <option value="always">Toujours</option>
        </select>
      </Field>
      {waMode !== "off" && (
        <>
          <Field
            label="Qui peut commander JARVIS"
            hint="Noms de contacts exactement comme enregistrés, ou numéros, séparés par des virgules. Les groupes et tous les autres sont ignorés."
          >
            <textarea
              className="sp-input"
              rows={2}
              value={waAllowed}
              placeholder="Mon numéro pro, +226 70 12 34 56"
              onChange={(e) => setWaAllowed(e.target.value)}
              spellCheck={false}
            />
          </Field>
          {sysInfo.wa_access === false && (
            <div className="sp-field">
              <Warn>JARVIS a besoin de l’accès aux notifications pour voir les messages WhatsApp.</Warn>
              <button
                type="button"
                className="sp-btn"
                onClick={() => void requestNotificationAccess()}
              >
                Activer l’accès aux notifications
              </button>
            </div>
          )}
          <div className="sp-field">
            <More label="Parler à JARVIS depuis ton propre WhatsApp">
              WhatsApp never notifies you about your own messages, so your “Message yourself” chat
              can&apos;t reach JARVIS on this phone (the PC&apos;s linked WhatsApp can). To chat
              with it here, give JARVIS its own number — WhatsApp Business with a second number on
              this phone works — and list your main number above. JARVIS answers only while Android
              lets it run: when it has been in the background a while, a “tap to run” notification
              appears instead, and opening JARVIS answers it (or, with “Answer with JARVIS closed”
              on, the phone answers simple requests itself). It can set alarms, timers and
              reminders, flip the phone&apos;s switches, play music and look things up — it never
              messages anyone else or reads your phone.
            </More>
          </div>
        </>
      )}
    </Group>
  );

  // Telegram on this phone (TelegramBot.kt): the user's own bot, read natively by
  // long-polling. Someone not allowed who writes is listed here to allow — that's how
  // the user's own account is paired without looking its id up.
  const telegramStatus =
    {
      ok: sysInfo.telegram_bot ? `Connecté en tant que @${sysInfo.telegram_bot}` : "Connected",
      unauthorized: "Jeton refusé",
      conflict: "Utilisé ailleurs",
      offline: "Impossible de joindre Telegram",
      no_token: "Non défini",
    }[sysInfo.telegram_state] || undefined;
  const telegramIds = telegramAllowed.split(/[^0-9]+/).filter(Boolean);
  const telegramAsked = (sysInfo.telegram_strangers || []).filter(
    (s) => !telegramIds.includes(String(s.id)),
  );
  const telegramGroup = IS_MOBILE && (
    <Group title="Telegram">
      <Toggle
        label="Répondre à mon bot Telegram"
        checked={telegramOn}
        onChange={setTelegramOn}
        hint="Les messages envoyés à ton propre bot Telegram depuis les comptes ci-dessous reçoivent une réponse dans cette discussion. JARVIS peut régler des alarmes, des minuteurs et des rappels, actionner les interrupteurs du téléphone, lancer de la musique et chercher des informations — il ne contacte jamais personne d’autre et ne lit pas ton téléphone."
      />
      {telegramOn && (
        <>
          <KeyField
            label="Jeton du bot"
            configured={sysInfo.has_telegram_token}
            status={telegramStatus}
            note="In Telegram, message @BotFather, send /newbot, and paste the token it gives you. It's kept in Android's secure storage."
            value={telegramToken}
            onChange={setTelegramToken}
            placeholder="123456789:AA…"
            removeName="telegram_bot_token"
            onSave={onSave}
          />
          {sysInfo.telegram_state === "unauthorized" && (
            <Warn>Telegram a refusé ce jeton. Obtiens-en un nouveau auprès de @BotFather (/token).</Warn>
          )}
          {sysInfo.telegram_state === "conflict" && (
            <Warn>
              Another program is reading this bot&apos;s messages. Stop it, or give JARVIS a bot of
              its own.
            </Warn>
          )}
          <Field
            label="Qui peut commander JARVIS"
            hint="Identifiants d’utilisateur Telegram, séparés par des virgules. Écris à ton bot depuis ton propre compte et il apparaît ci-dessous pour être autorisé. Les groupes et tous les autres sont ignorés."
          >
            <textarea
              className="sp-input"
              rows={2}
              value={telegramAllowed}
              placeholder="123456789"
              onChange={(e) => setTelegramAllowed(e.target.value)}
              spellCheck={false}
            />
          </Field>
          {telegramAsked.length > 0 && (
            <div className="sp-field">
              <div className="sp-label">A demandé à utiliser JARVIS</div>
              {telegramAsked.map((s) => (
                <div key={s.id} className="sp-asked">
                  <span>
                    {s.name} <span className="sp-desc">· id {s.id}</span>
                  </span>
                  <button
                    type="button"
                    className="sp-btn"
                    onClick={() => setTelegramAllowed([...telegramIds, String(s.id)].join(", "))}
                  >
                    Autoriser
                  </button>
                </div>
              ))}
              <div className="sp-desc">N’autorise que des comptes que tu connais, puis enregistre.</div>
            </div>
          )}
          <div className="sp-field">
            <More label="Comment fonctionne le bot Telegram">
              JARVIS reads your bot over a secure connection Telegram keeps open, from this phone —
              no server of ours sits in between. It answers only while Android lets it run: when it
              has been in the background a while, a “tap to run” notification appears instead, and
              opening JARVIS answers it. With the wake word on, JARVIS keeps running and notices
              messages at once; otherwise it looks at least every 15 minutes. A message older than
              15 minutes when JARVIS sees it isn&apos;t run, and its sender is told so.
            </More>
          </div>
        </>
      )}
    </Group>
  );

  // Answering with JARVIS closed (BackgroundTurn.kt, MASTERPLAN idea 1): the phone plans
  // simple requests itself, through the Rust core's strict planner. Off by default.
  const closedGroup = IS_MOBILE && (waMode !== "off" || telegramOn) && (
    <Group title="Quand JARVIS est fermé">
      <Toggle
        label="Répondre avec JARVIS fermé"
        checked={bgAnswer}
        onChange={setBgAnswer}
        hint="When Android has paused JARVIS, the phone answers WhatsApp and Telegram requests itself instead of waiting for you to open JARVIS. It can only flip the phone's switches, set the volume, a timer, an alarm or a reminder, and tell the time, the date or the weather; anything else still waits for you. It uses your model keys, the same as a chat. Applies when you save changes."
      />
    </Group>
  );

  const calendarPage = (
    <Group>
      <Toggle
        label="Ajouter les éléments de l’agenda au calendrier de mon téléphone"
        checked={calendarSync}
        onChange={(on) => {
          setCalendarSync(on);
          // Ask here, not mid-action: at the moment JARVIS is adding an
          // event it is also launching the calendar, and the permission
          // dialog would lose that race.
          if (on) void requestCalendarPermission();
        }}
        hint="Les éléments apparaissent dans Google Agenda et sur tes autres appareils. Désactive pour garder l’agenda à l’intérieur de JARVIS."
      />
      {IS_MOBILE && <AlarmClashSetting />}
      <div className="sp-field">
        <More label="Si tu refuses l’autorisation du calendrier">
          JARVIS opens the calendar&apos;s own new-event screen instead, so you can still add the
          item yourself.
        </More>
      </div>
    </Group>
  );

  const filesPage = IS_MOBILE ? (
    <Group>
      <div className="sp-field sp-row">
        <span className="sp-label">Dossier</span>
        <span className="sp-value sp-mono">{grantedFolder ? grantedFolder.name : "Aucun"}</span>
      </div>
      <Field hint="JARVIS peut lister ce dossier et lire les fichiers texte qu’il contient. Il ne peut jamais écrire, déplacer ni supprimer quoi que ce soit.">
        <button type="button" className="sp-btn" onClick={chooseFolder}>
          {grantedFolder ? "Changer de dossier" : "Choisir un dossier"}
        </button>
      </Field>
    </Group>
  ) : (
    <>
      <Group title="Où JARVIS enregistre les choses">
        <Field hint="Les images, enregistrements et documents vont dans des sous-dossiers ici.">
          <input
            type="text"
            className="sp-input sp-mono"
            value={storageDir}
            onChange={(e) => setStorageDir(e.target.value)}
            placeholder="C:\Users\you\Jarvis"
            spellCheck={false}
          />
        </Field>
      </Group>
      <Group title="Dossiers que JARVIS peut lire">
        <Field hint="Il peut les lister et lire les fichiers à l’intérieur, en te demandant à chaque fois. Il ne peut jamais exécuter, écrire, déplacer ou supprimer quoi que ce soit.">
          <div className="dirlist">
            {dirs.length === 0 && (
              <StateMessage variant="empty" icon="folder" title="Aucun dossier pour l’instant">
                Ajoutes-en un pour que JARVIS puisse y lire des fichiers.
              </StateMessage>
            )}
            {dirs.map((d) => (
              <div key={d} className="dirlist-row">
                <span className="dirlist-path" title={d}>
                  {d}
                </span>
                <button
                  className="dirlist-rm"
                  aria-label={`Retirer ${d}`}
                  onClick={() => removeDir(d)}
                >
                  <Icon name="close" size={14} />
                </button>
              </div>
            ))}
          </div>
          <div className="sp-inline">
            <input
              type="text"
              className="sp-input sp-mono"
              value={newDir}
              placeholder="C:\Users\you\Documents"
              onChange={(e) => setNewDir(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addDir()}
              spellCheck={false}
            />
            <button type="button" className="sp-btn" onClick={addDir}>
              Ajouter
            </button>
          </div>
        </Field>
      </Group>
    </>
  );

  const skillsPage = (
    <>
      <Group title="Importer une compétence">
        <Field label="Choisir le fichier de compétence">
          <input
            aria-label="Choisir le fichier de compétence"
            className="sp-input"
            type="file"
            accept=".md,.markdown,.txt,.json,text/markdown,text/plain,application/json"
            onChange={importSkill}
            disabled={importingSkill}
          />
          <p className="sp-desc">
            Importe des instructions en anglais depuis du Markdown, du texte ou du JSON. Les compétences sont enregistrées tout de suite sur cet appareil. Relis chaque import avant de l’activer.
          </p>
          <p className="sp-desc">
            Des mots-clés facultatifs limitent une compétence aux requêtes correspondantes. Sans mots-clés, une compétence activée donne des conseils généraux. Jusqu’à trois compétences correspondantes sont utilisées par requête.
          </p>
          <a
            className="sp-link"
            href={
              "data:text/markdown;charset=utf-8," +
              encodeURIComponent(
                "---\nname: Research Helper\ndescription: Compare reliable sources\nkeywords: research, sources\n---\nPrefer primary sources. State uncertainty and cite your sources.",
              )
            }
            download="jarvis-skill-template.md"
          >
            Télécharger une compétence d’exemple
          </a>
          {skillMessage && (
            <p className="sp-desc" role="status" aria-live="polite">
              {skillMessage}
            </p>
          )}
        </Field>
      </Group>
      <Group title={`Tes compétences (${skills.length})`}>
        {!skills.length ? (
          <StateMessage icon="spark" title="Aucune compétence personnalisée pour l’instant">
            Importe une compétence pour un style d’écriture, une méthode de recherche ou une liste de contrôle réutilisables.
          </StateMessage>
        ) : (
          skills.map((skill) => (
            <div className="skill-entry" key={skill.id}>
              <div className="skill-entry-info">
                <div className="sp-label">{skill.name}</div>
                <div className="sp-desc">{skill.description || skill.sourceName}</div>
                <div className="sp-desc">
                  {skill.keywords.length
                    ? `Keywords: ${skill.keywords.join(", ")}`
                    : "Conseils généraux"}
                </div>
                <details>
                  <summary>Relire les instructions</summary>
                  <pre>{skill.content}</pre>
                </details>
                <label className="sp-check">
                  <input
                    type="checkbox"
                    checked={skill.enabled}
                    onChange={(event) =>
                      changeSkills(
                        skills.map((item) =>
                          item.id === skill.id ? { ...item, enabled: event.target.checked } : item,
                        ),
                      )
                    }
                  />
                  Utiliser cette compétence
                </label>
              </div>
              <button
                type="button"
                className="dirlist-rm"
                aria-label={`Retirer la compétence ${skill.name}`}
                onClick={() => changeSkills(skills.filter((item) => item.id !== skill.id))}
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          ))
        )}
      </Group>
      <Group title="À propos des compétences">
        <p className="sp-desc">
          Skills guide replies; they do not add tools or permissions. Imported scripts are never
          executed. Up to 50 skills are stored locally, with 12,000 instruction characters per
          skill.
        </p>
      </Group>
    </>
  );

  const diagnosticsPage = (
    <>
      {IS_MOBILE && (
        <Group title="Bêta de l’écosystème">
          <Toggle
            label="Aperçu de la fondation"
            checked={sysInfo.ecosystem_beta === true}
            onChange={(value) => void onSave({ ecosystem_beta: value })}
            hint="Enables conversation task cards, Ecosystem Health and private diagnostics. Device acceptance is pending; later milestones remain unavailable."
          />
        </Group>
      )}
      {IS_MOBILE && (
        <Group title="Mises à jour">
          {updater && <UpdateSettings updater={updater} onCloseSettings={onClose} />}
          <Toggle
            label="Inclure les mises à jour bêta"
            checked={sysInfo.update_channel === "beta"}
            onChange={(value) => void onSave({ update_channel: value ? "beta" : "stable" })}
            hint="Stable is the default. Beta also checks prereleases; installing remains your choice. Existing installers and app data are retained."
          />
        </Group>
      )}
      {IS_MOBILE && sysInfo.ecosystem_beta === true && (
        <EcosystemHealth
          sysInfo={sysInfo}
          pcState={pcState || "idle"}
          pcVersion={pcVersion}
          tasks={tasks}
          onNavigate={setPage}
          onPair={onPair}
          onTest={onRepairSetup}
        />
      )}
      <Group title="Maintenant">
        <div className="sp-field sp-row">
          <span className="sp-label">Fournisseur</span>
          <span className="sp-value">
            {PROVIDER_NAME[sysInfo.provider_mode || sysInfo.provider] ||
              sysInfo.provider_mode ||
              sysInfo.provider}
          </span>
        </div>
        {sysInfo.ram != null && (
          <div className="sp-field sp-row">
            <span className="sp-label">Mémoire disponible</span>
            <span className="sp-value sp-mono">{sysInfo.ram} GB</span>
          </div>
        )}
      </Group>
      <Group title={IS_MOBILE ? "Connexion" : "Composants"}>
        <Field
          hint={
            IS_MOBILE
              ? "Vérifie le réseau et si tes clés peuvent joindre Groq et Gemini."
              : "Retélécharge le moteur du navigateur, le modèle vocal ou la voix quand une fonction dit avoir besoin d’une configuration. La progression s’affiche sur l’écran principal."
          }
        >
          <button
            type="button"
            className="sp-btn"
            onClick={() => {
              if (onRepairSetup) onRepairSetup();
              onClose();
            }}
            disabled={!onRepairSetup}
          >
            {IS_MOBILE ? "Lancer le test de connexion" : "Réparer les composants"}
          </button>
        </Field>
      </Group>
      {IS_MOBILE && (
        <SelfTestGroup onRun={onSelfTest} sysInfo={sysInfo} pcState={pcState} onPhone />
      )}
      {IS_MOBILE && <IntentLogGroup />}
    </>
  );

  /* ── Index: every page with its live readout ── */

  const keyFlags = IS_MOBILE
    ? [
        "vertex_sa",
        "groq_key",
        "gemini_key",
        "openrouter_key",
        "nvidia_key",
        "mistral_key",
        "tavily_key",
        "keenable_key",
      ]
    : ["groq_key", "gemini_key", "elevenlabs_key", "google_maps_key"];
  const keyCount = keyFlags.filter((k) => sysInfo[`has_${k}`]).length;
  const rankedCount = sysInfo.routing?.models?.length ?? 0;
  const restingCount = quota.snapshot().benched?.length ?? 0;

  // tone: "on" = configured/active, "off" = inactive, "warn" = needs attention.
  // Every page; the nav groups them below.
  const pages = [
    [
      {
        id: "models",
        title: "Intelligence",
        icon: "spark",
        desc: "Où JARVIS réfléchit, et avec quel modèle.",
        words: "fournisseur de modèle llm vertex gemini groq auto niveau model provider llm vertex gemini groq auto level",
        value: model !== "auto" ? model : PROVIDER_NAME[providerMode] || providerMode,
        tone: "on",
        body: modelsPage,
      },
      IS_MOBILE && {
        id: "skills",
        title: "Compétences",
        icon: "spark",
        desc: "Importe, relis et active des consignes réutilisables en anglais.",
        words: "compétences importer téléverser markdown json instructions skills import upload markdown json instructions",
        value: `${skills.filter((skill) => skill.enabled).length} enabled`,
        tone: skills.some((skill) => skill.enabled) ? "on" : "off",
        body: skillsPage,
      },
      {
        id: "routing",
        title: "Routage et quota",
        icon: "route",
        desc: "Comment les requêtes sont réparties entre tes modèles et tes clés.",
        words: "limite de débit mis de côté classement quota rate limit benched rank quota",
        value: restingCount
          ? `${restingCount} resting`
          : rankedCount
            ? `${rankedCount} ranked`
            : "Non classé",
        tone: restingCount ? "warn" : rankedCount ? "on" : "off",
        body: routingPage,
      },
      {
        id: "keys",
        title: "Clés API",
        icon: "key",
        desc: IS_MOBILE
          ? "Identifiants des fournisseurs de modèles. Chiffrés sur ce téléphone."
          : "Identifiants des fournisseurs de modèles et des services.",
        words: "groq gemini openrouter nvidia mistral tavily keenable identifiants credentials",
        value: keyCount ? `${keyCount} connected` : "None",
        tone: keyCount ? "on" : "warn",
        body: keysPage,
      },
    ],
    [
      {
        id: "voice",
        title: "Voix",
        icon: "volume",
        desc: "Comment JARVIS sonne, se réveille et prend la parole de lui-même.",
        words:
          "mot d’éveil parole synthèse vocale hey jarvis micro microphone assistant geste assistant numérique écouteurs casque bluetooth mains libres voiture conduite wake word speech tts hey jarvis mic microphone assistant gesture digital assistant earbuds headphones headset bluetooth hands-free car driving",
        value: IS_MOBILE
          ? wakeWordOn
            ? "Mot d’éveil activé"
            : "Mot d’éveil désactivé"
          : TTS_OPTS.find((o) => o.value === tts)?.short || tts,
        tone: (IS_MOBILE ? wakeWordOn : tts !== "off") ? "on" : "off",
        body: voicePage,
      },
      gestureControls && {
        id: "gestures",
        title: "Activités et gestes",
        icon: "camera",
        desc: "Contrôle JARVIS avec tes mains. Essaie une pose, entraîne-toi et choisis son action.",
        words:
          "geste main caméra entraînement mouvement mains libres reconnaissance poses lecture étapes activités hand gesture camera practice motion hands free recognition poses read reading steps activities",
        value: gestureControls.status.running ? "Caméra activée" : "Caméra désactivée",
        tone: gestureControls.status.running ? "on" : "off",
        body: <GestureControls controls={gestureControls} onOpen={onOpenHandsFree} />,
      },
      // One tap through everything the phone's setup depends on (brain/setupCheck.ts).
      IS_MOBILE && {
        id: "doctor",
        title: "Vérifier ma configuration",
        icon: "check",
        desc: "Trouve ce qui empêche JARVIS de fonctionner, et répare-le.",
        words: "dépannage vérifier configuration problèmes réparer autorisations ne marche pas cassé doctor check setup problems fix permissions troubleshoot not working broken",
        value: "",
        tone: null,
        body: (
          <SetupCheck
            sysInfo={sysInfo}
            pcState={pcState || "idle"}
            onNavigate={setPage}
            onPair={onPair}
            onTest={onRepairSetup}
          />
        ),
      },
      // The phone's brain reads it; the desktop's Python brain has its own memory.
      IS_MOBILE && {
        id: "about",
        title: "À propos de toi",
        icon: "user",
        desc: "Ce que JARVIS sait de toi, et sa personnalité.",
        words: "à propos de moi profil personnalité âme ton nom préférences caractère about me profile personality soul tone name preferences character",
        value: "",
        tone: null,
        body: <AboutYou />,
      },
      onOpenCustomize && {
        id: "interface",
        title: "Interface",
        icon: "layout",
        desc: "L’apparence et la disposition de l’écran d’accueil.",
        words: "écran d’accueil personnaliser thème iron man apparence cartes barre du haut barre d’outils en-tête boutons home screen customize theme iron man look cards top bar toolbar header buttons",
        value: "",
        tone: null,
        body: (
          <Group title="Écran d’accueil">
            <ActionRow
              icon="palette"
              title="Personnaliser l’écran d’accueil"
              desc="Theme, colours, Modern or Iron Man, background, and which cards show."
              onClick={onOpenCustomize}
            />
            {IS_MOBILE && (
              <ActionRow
                icon="layout"
                title="Modifier la barre du haut"
                desc="Choose buttons, their order, status and labels."
                onClick={onOpenCustomize}
              />
            )}
          </Group>
        ),
      },
      !IS_MOBILE && {
        id: "automation",
        title: "Pilote automatique",
        icon: "cursor",
        desc: "L’opérateur qui pilote le navigateur et le bureau pour les tâches en plusieurs étapes.",
        words: "opérateur navigateur bureau agent operator browser desktop agent",
        value: autopilotModel.trim() || "Auto",
        tone: "on",
        body: automationPage,
      },
      {
        id: "location",
        title: "Position",
        icon: "pin",
        desc: "Où tu es, pour la météo et les lieux proches.",
        words: "ville gps épingle météo city gps pin weather",
        value: pinnedLoc?.label ? pinnedLoc.label.split(",")[0] : "Automatic",
        tone: "on",
        body: locationPage,
      },
      {
        id: "calendar",
        title: "Calendrier",
        icon: "calendar",
        desc: "Ton agenda, et s’il se synchronise avec le calendrier du téléphone.",
        words: "agenda événements synchro agenda events sync",
        value: calendarSync ? "Syncing" : "Dans l’appli seulement",
        tone: calendarSync ? "on" : "off",
        body: calendarPage,
      },
      IS_MOBILE && {
        id: "linked",
        title: "Appareils",
        icon: "phone",
        desc: "Ton PC, ta TV, WhatsApp, Telegram et ce que tu as manqué.",
        words:
          "pc windows whatsapp telegram bot associé télécommande tv télévision associer notifications manquées journal mcp serveur serveurs pc windows whatsapp telegram bot paired remote tv television pair missed notifications log mcp server servers",
        value:
          waMode !== "off" && telegramOn
            ? "WhatsApp, Telegram"
            : waMode !== "off"
              ? "WhatsApp activé"
              : telegramOn
                ? "Telegram activé"
                : pcCommands
                  ? "Le PC peut demander"
                  : "Off",
        tone: pcCommands || waMode !== "off" || telegramOn ? "on" : "off",
        body: (
          <>
            {linkedPage}
            <McpSettings mcp={mcp} />
            {whatsappGroup}
            {telegramGroup}
            {closedGroup}
            <EventLogSettings />
          </>
        ),
      },
      {
        id: "files",
        title: "Fichiers",
        icon: "folder",
        desc: "Où JARVIS range les fichiers, et ce qu’il peut lire.",
        words: "dossier de stockage documents storage folder documents",
        value: IS_MOBILE
          ? grantedFolder?.name || "Aucun dossier"
          : `${dirs.length} folder${dirs.length === 1 ? "" : "s"}`,
        tone: (IS_MOBILE ? grantedFolder : dirs.length) ? "on" : "off",
        body: filesPage,
      },
    ],
    [
      {
        id: "diagnostics",
        title: "Santé de l’écosystème",
        icon: "wrench",
        desc: "Connexions, autorisations, état de préparation et diagnostics privés.",
        words:
          "santé diagnostics autorisations arrière-plan compatibilité version débogage auto-test journal d’intentions mise à jour mises à jour bêta journaux export rapport health diagnostics permissions background compatibility version debug self-test self test intent log update updates beta logs export report",
        value: "",
        tone: null,
        body: diagnosticsPage,
      },
    ],
  ]
    .flat()
    .filter(Boolean);
  // The desktop's Settings groups, in its order; the phone's are MOBILE_SECTIONS.
  const byId = Object.fromEntries(pages.map((pg) => [pg.id, pg]));
  const sections = (
    IS_MOBILE
      ? MOBILE_SECTIONS
      : [
          ["Intelligence", ["models", "keys", "routing", "automation", "skills"]],
          ["Experience", ["voice", "gestures", "interface", "files", "location", "calendar"]],
          ["Connections", ["linked"]],
          ["System", ["diagnostics"]],
        ]
  )
    .map(([label, ids]) => ({ label, items: ids.map((id) => byId[id]).filter(Boolean) }))
    .filter((g) => g.items.length);

  const current = pages.find((p) => p.id === page);
  const q = query.trim().toLowerCase();
  const shownSections = q
    ? sections
        .map((g) => ({
          ...g,
          items: g.items.filter((p) => `${p.title} ${p.desc} ${p.words}`.toLowerCase().includes(q)),
        }))
        .filter((g) => g.items.length)
    : sections;
  const drilled = !wide && current;

  return (
    <div className="settings-overlay" onClick={requestClose}>
      <div
        className={`sp ${wide ? "sp--wide" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Paramètres"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sp-hdr">
          {drilled ? (
            <button type="button" className="sp-back" onClick={() => setPage(null)}>
              <Icon name="chevronLeft" size={18} />
              <span>Paramètres</span>
            </button>
          ) : (
            <h2 className="sp-title">Paramètres</h2>
          )}
          <button
            type="button"
            className="sp-close"
            onClick={requestClose}
            aria-label="Fermer les paramètres"
          >
            <Icon name="close" size={18} />
          </button>
        </header>

        {/* On the phone each page starts at the top, not at the index's scroll. */}
        <div className="sp-body" key={wide ? "wide" : page || "index"}>
          {(wide || !current) && (
            <nav className="sp-nav" aria-label="Sections des paramètres">
              <label className="sp-search sp-nav-search">
                <Icon name="search" size={16} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Rechercher dans les paramètres…"
                  aria-label="Rechercher dans les paramètres"
                />
              </label>
              {shownSections.length === 0 && (
                <p className="sp-none">Aucun réglage ne correspond à “{query}”.</p>
              )}
              {shownSections.map((group) => {
                // Search shows matching Advanced pages without the fold.
                const fold = IS_MOBILE && group.label === "Advanced" && !q;
                return (
                  <div className="sp-nav-block" key={group.label || "main"}>
                    {group.label && !fold && <div className="sp-nav-label">{group.label}</div>}
                    <div className="sp-nav-group">
                      {fold && (
                        <button
                          type="button"
                          className="sp-nav-row"
                          aria-expanded={advancedOpen}
                          onClick={() => setAdvancedOpen((open) => !open)}
                        >
                          <Icon name="settings" size={18} className="sp-nav-ico" />
                          <span className="sp-nav-title">Avancé</span>
                          <Icon
                            name={advancedOpen ? "chevronUp" : "chevronDown"}
                            size={16}
                            className="sp-nav-chev"
                          />
                        </button>
                      )}
                      {(!fold || advancedOpen) &&
                        group.items.map((p) => (
                          <button
                            type="button"
                            key={p.id}
                            className={`sp-nav-row ${p.id === page ? "is-current" : ""}`}
                            aria-current={p.id === page ? "page" : undefined}
                            onClick={() =>
                              p.id === "gestures" && onOpenHandsFree
                                ? onOpenHandsFree()
                                : setPage(p.id)
                            }
                          >
                            <Icon name={p.icon} size={18} className="sp-nav-ico" />
                            <span className="sp-nav-title">{p.title}</span>
                            {p.value && (
                              <span
                                className={`sp-readout ${p.tone ? `sp-readout--${p.tone}` : ""}`}
                              >
                                {p.value}
                              </span>
                            )}
                            {!wide && (
                              <Icon name="chevronRight" size={16} className="sp-nav-chev" />
                            )}
                          </button>
                        ))}
                    </div>
                  </div>
                );
              })}
            </nav>
          )}
          {current && (
            <div className="sp-page" key={current.id}>
              {current.id !== "gestures" && <h2 className="sp-page-title">{current.title}</h2>}
              {current.id !== "gestures" && current.desc && (
                <p className="sp-page-desc">{current.desc}</p>
              )}
              {current.body}
            </div>
          )}
        </div>

        <footer className="sp-foot">
          <span className="sp-foot-note" aria-live="polite">
            {saveError ||
              (closeArmed && dirty
                ? "Modifications non enregistrées — ferme encore une fois pour les abandonner, ou enregistre"
                : dirty
                  ? "Modifications non enregistrées"
                  : "")}
          </span>
          <button
            type="button"
            className={`sp-btn ${dirty ? "sp-btn--primary" : ""}`}
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? "Enregistrement…" : "Enregistrer les changements"}
          </button>
        </footer>
      </div>
    </div>
  );
}
