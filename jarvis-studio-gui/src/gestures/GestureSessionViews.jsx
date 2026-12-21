import { useEffect, useRef, useState } from "react";
import { Icon } from "./GestureIcon";
import { readerPages } from "./engine";
import {
  QUICK_ACTIONS,
  ACTIVITIES,
  PRIMARY_ACTIONS,
  SECONDARY_ACTIONS,
  actionLabel,
} from "./presentation";
import GestureGlyph from "./GestureGlyph";
import GestureFeedback from "./GestureFeedback";
import ActionButton from "./ActionButton";
import "./tasks.css";

const ACTION_ICONS = {
  "voice.listen": "mic",
  "voice.stop": "stop",
  "photo.capture": "camera",
  "routine.run": "play",
  "reader.speak": "volume",
  "reader.bookmark": "pin",
  "steps.repeat": "volume",
  "timer.start": "clock",
  "mic.mute": "mute",
  "mic.unmute": "mic",
  "phone.flashlightOn": "power",
  "phone.flashlightOff": "power",
  "phone.bright": "sun",
  "phone.dim": "moon",
  "phone.autoBrightness": "sun",
};
const actionIcon = (action) =>
  ACTION_ICONS[action] ||
  (action.endsWith(".previous")
    ? "arrowLeft"
    : action.endsWith(".next")
      ? "arrowRight"
      : action.endsWith(".down")
        ? "minus"
        : action.endsWith(".up")
          ? "plus"
          : action.endsWith(".mute")
            ? "mute"
            : "play");

function SourceEditor({ initialOpen, children, summary }) {
  const [open, setOpen] = useState(initialOpen);
  return (
    <details className="gesture-source" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{summary}</summary>
      {children}
    </details>
  );
}

export function QuickControls({ controls, actions: selectedActions, onAction }) {
  const cfg = controls.config;
  const pages = readerPages(cfg.reader);
  const steps = cfg.steps
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const primary =
    selectedActions ||
    PRIMARY_ACTIONS[cfg.mode] ||
    (cfg.mode === "custom"
      ? [
          ...new Set(
            Object.values(cfg.bindings.custom).filter(
              (action) => !["none", "feedback"].includes(action),
            ),
          ),
        ]
      : QUICK_ACTIONS[cfg.mode]) ||
    [];
  const secondary = selectedActions ? [] : SECONDARY_ACTIONS[cfg.mode] || [];
  const actions = [...primary, ...secondary];
  if (!actions.length) return null;
  const unavailable = controls.availability?.[cfg.mode]?.ready === false;
  const renderAction = (action, main) => {
    const empty =
      (action.startsWith("reader.") && !pages.length) ||
      (action.startsWith("steps.") && !steps.length) ||
      (action === "routine.run" && !cfg.routineName);
    const boundary =
      (action === "reader.previous" && controls.page <= 0) ||
      (action === "reader.next" && controls.page >= pages.length - 1) ||
      (action === "steps.previous" && controls.step <= 0) ||
      (action === "steps.next" && controls.step >= steps.length - 1);
    const label =
      action === "timer.start"
        ? `Démarrer un minuteur de ${Math.round((cfg.timerSeconds / 60) * 10) / 10} min`
        : action === "voice.listen" && controls.listening
          ? "Terminer l’écoute"
          : actionLabel(action);
    return (
      <ActionButton
        key={action}
        controls={controls}
        action={action}
        label={label}
        icon={actionIcon(action)}
        primary={
          main &&
          (action.endsWith(".toggle") ||
            ["photo.capture", "reader.speak", "steps.repeat", "voice.listen"].includes(action))
        }
        disabled={
          (controls.supported === false && !/^(reader|steps|voice)\./.test(action)) ||
          (action === "photo.capture" && !controls.status.running) ||
          controls.practice ||
          controls.blocked ||
          unavailable ||
          empty ||
          boundary
        }
        onClick={onAction ? () => onAction(action) : undefined}
      />
    );
  };
  return (
    <div className="gesture-quick task-action-set" role="group" aria-label="Commandes tactiles">
      <div className="task-actions">{primary.map((action) => renderAction(action, true))}</div>
      {secondary.length > 0 && (
        <div className="task-secondary-actions">
          {secondary.map((action) => renderAction(action, false))}
        </div>
      )}
    </div>
  );
}

export function CameraView({ controls, target, simple = false }) {
  const video = useRef(null);
  const running = controls.status.running;
  useEffect(() => {
    const element = video.current;
    if (running && element) controls.camera.preview?.(element);
    return () => {
      if (element) element.srcObject = null;
    };
  }, [running, controls.camera]);
  return (
    <div className={`gesture-camera ${running ? "is-live" : ""}`} aria-label="Vue de la caméra">
      {running && controls.camera.preview ? (
        <video
          ref={video}
          autoPlay
          playsInline
          muted
          style={{ transform: controls.config.mirror ? "scaleX(-1)" : "none" }}
        />
      ) : (
        <div className="gesture-camera__placeholder">
          <GestureGlyph pose={target || "OPEN_PALM"} size={92} />
          <strong>
            {controls.status.starting
              ? "Ouverture de la caméra…"
              : running
                ? simple
                  ? "Caméra activée"
                  : "Garde toute ta main dans le champ"
                : "Ta caméra est éteinte"}
          </strong>
          {!simple && (
            <span>
              {running
                ? "Utilise l’aperçu flottant de la caméra sur ton téléphone. Tu peux le déplacer ou le réduire."
                : "La reconnaissance s’exécute sur ton appareil."}
            </span>
          )}
        </div>
      )}
      <div className="gesture-camera__badge">
        <span className={running ? "is-live" : ""} />
        {running
          ? controls.practice
            ? "Entraînement · aucune action"
            : controls.paused
              ? "En pause · caméra activée"
              : "Caméra activée"
          : "Caméra désactivée"}
      </div>
      {running && controls.camera.preview && (
        <span className="gesture-camera__framing" aria-hidden="true" />
      )}
    </div>
  );
}

export function ActivityContent({
  controls,
  editable = false,
  routines = [],
  location = "workspace",
  simple = false,
}) {
  const { config: cfg, page = 0, step = 0 } = controls;
  const pages = readerPages(cfg.reader);
  const steps = cfg.steps
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const readiness = controls.availability?.[cfg.mode];
  const change = controls.changeConfig;
  return (
    <>
      {readiness?.detail && (
        <div className="gesture-connection" data-ready={readiness.ready}>
          <Icon name={readiness.ready ? "check" : "info"} size={17} />
          <div>
            <p>{readiness.detail}</p>
            {readiness.setup && readiness.ready !== true && (
              <button type="button" onClick={readiness.setup}>
                {readiness.setupLabel || "Configurer la connexion"}
                <Icon name="arrowRight" size={15} />
              </button>
            )}
          </div>
        </div>
      )}
      {cfg.mode === "reading" && (
        <section className="gesture-content" aria-label="Session de lecture">
          {pages.length > 0 && (
            <>
              <div className="gesture-section-title">
                <strong>Ta lecture</strong>
                <span>
                  Page {page + 1} of {pages.length}
                </span>
              </div>
              <div
                className="gesture-workspace__text gesture-reader"
                data-gesture-reader={location}
                tabIndex={0}
              >
                {pages[page]}
              </div>
            </>
          )}
          {editable && (
            <SourceEditor
              key="reader-source"
              initialOpen={!pages.length}
              summary={pages.length ? "Changer le texte à lire" : "Ajoute quelque chose à lire"}
            >
              <label>
                Lecture du texte
                <textarea
                  aria-label="Lecture du texte"
                  rows={4}
                  value={cfg.reader}
                  maxLength={30000}
                  placeholder="Colle un article, une note ou une réponse…"
                  onChange={(e) => change({ reader: e.target.value })}
                />
              </label>
              <button
                type="button"
                disabled={!controls.latestReply}
                onClick={() => change({ reader: controls.latestReply })}
              >
                <Icon name="chat" size={16} />
                Utiliser la dernière réponse
              </button>
            </SourceEditor>
          )}
        </section>
      )}
      {cfg.mode === "cooking" && (
        <section className="gesture-content" aria-label="Session d’instructions">
          {steps.length > 0 && (
            <>
              <div className="gesture-section-title">
                <strong>Ta prochaine étape</strong>
                <span>
                  {step + 1} of {steps.length}
                </span>
              </div>
              <p className="gesture-step">{steps[step]}</p>
              <progress aria-label="Étapes terminées" value={step + 1} max={steps.length} />
            </>
          )}
          {editable && (
            <SourceEditor
              key="steps-source"
              initialOpen={!steps.length}
              summary={steps.length ? "Modifier les instructions et le minuteur" : "Ajoute tes étapes"}
            >
              <label>
                Une étape par ligne
                <textarea
                  aria-label="Instructions"
                  value={cfg.steps}
                  maxLength={15000}
                  rows={4}
                  placeholder={"Préparer les ingrédients\nMélanger\nCuire cinq minutes"}
                  onChange={(e) => change({ steps: e.target.value })}
                />
              </label>
              <label>
                Minuteur (minutes)
                <input
                  aria-label="Minutes du minuteur"
                  type="number"
                  min={0.1}
                  max={1440}
                  step={0.5}
                  value={cfg.timerSeconds / 60}
                  onChange={(e) => change({ timerSeconds: Number(e.target.value) * 60 })}
                />
              </label>
            </SourceEditor>
          )}
        </section>
      )}
      {cfg.mode === "routines" && editable && (
        <section className="gesture-content">
          <label>
            Routine à lancer
            <select
              aria-label="Routine enregistrée"
              value={cfg.routineName}
              onChange={(e) => change({ routineName: e.target.value })}
            >
              <option value="">Choisir une routine enregistrée</option>
              {routines.map((r) => (
                <option value={r.name} key={r.id || r.name}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          {!routines.length && (
            <p className="gesture-muted">
              Enregistre d’abord une routine dans JARVIS. Tu peux quand même t’entraîner au geste ici.
            </p>
          )}
        </section>
      )}
      {!simple && !["reading", "cooking", "routines", "custom"].includes(cfg.mode) && (
        <p className="gesture-activity-hint">{ACTIVITIES[cfg.mode].prompt}</p>
      )}
      <QuickControls controls={controls} />
      {!simple && !controls.status.running && (QUICK_ACTIONS[cfg.mode] || []).length > 0 && (
        <p className="gesture-muted gesture-touch-hint">
          {cfg.mode === "photo"
            ? "Démarre la caméra pour prendre une photo."
            : "Ces boutons fonctionnent caméra éteinte. Démarre la caméra quand tu veux utiliser les gestes."}
        </p>
      )}
      {!simple && controls.practice && (
        <p className="gesture-muted gesture-touch-hint">
          Les actions tactiles sont désactivées pendant l’entraînement.
        </p>
      )}
      {!simple && controls.status.running && !controls.practice && (
        <p className="gesture-muted gesture-touch-hint">
          Tu peux aussi toucher ces commandes. Garde JARVIS visible.
        </p>
      )}
    </>
  );
}

export function SessionFeedback({ controls }) {
  return (
    <>
      <GestureFeedback controls={controls} />
      {/* Idle hints repeat what the controls above already say; show results only. */}
      {controls.message && !controls.messageIsHint && (
        <p className="gesture-result" role="status">
          {controls.message}
        </p>
      )}
      {!controls.message &&
        !controls.status.running &&
        !controls.status.idle &&
        controls.status.summary && (
          <p className="gesture-result" role="status">
            {controls.status.summary}
          </p>
        )}
    </>
  );
}
