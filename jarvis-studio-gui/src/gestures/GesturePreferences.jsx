import { useEffect, useRef, useState } from "react";
import { ACTIONS, POSES, defaults } from "./engine";
import { ConfirmButton } from "../components/controls";
import { Icon } from "./GestureIcon";
import GestureGlyph from "./GestureGlyph";
import GestureActionEditor from "./GestureActionEditor";
import { CameraView } from "./GestureSessionViews";
import GestureFeedback from "./GestureFeedback";
import { actionLabel, poseLabel, RESPONSE_PRESETS } from "./presentation";

export default function GesturePreferences({ controls, onDone }) {
  const [editing, setEditing] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [poseName, setPoseName] = useState("");
  const [poseAction, setPoseAction] = useState("media.toggle");
  const latest = useRef(controls);
  useEffect(() => {
    latest.current = controls;
  }, [controls]);
  useEffect(() => {
    const initial = latest.current;
    const wasActive = initial.status.running || initial.status.starting;
    const wasPaused = Boolean(initial.paused);
    if (wasActive && !wasPaused) initial.setPaused(true);
    return () => {
      const current = latest.current;
      if (current.calibrating) current.cancelCalibration?.();
      if (current.practice) current.setPractice(false);
      if (!wasActive && (current.status.running || current.status.starting)) void current.stop();
      else if (wasActive && (current.status.running || current.status.starting))
        current.setPaused(wasPaused);
    };
  }, []);
  const cfg = controls.config;
  const active = controls.status.running || controls.status.starting;
  const names = [...POSES, ...cfg.customPoses.map((pose) => pose.id)];
  const assigned = names.filter(
    (pose) =>
      cfg.bindings[cfg.mode][pose] && !["none", "feedback"].includes(cfg.bindings[cfg.mode][pose]),
  );
  const test = (pose) => {
    setEditing(null);
    if (pose.startsWith("custom_")) controls.switchMode("custom");
    controls.setPractice(true);
    controls.setPracticeTarget(pose);
    if (!active) void controls.start();
  };
  const endTest = () => {
    controls.setPractice(false);
    controls.setPaused(true);
  };
  return (
    <section className="task-preferences" aria-label="Paramètres des gestes">
      <div className="task-preferences-heading">
        <h3>Paramètres des gestes</h3>
        <button type="button" aria-label="Retour" onClick={onDone}>
          <Icon name="arrowLeft" size={16} /> Retour
        </button>
      </div>
      {controls.practice && (
        <section className="task-test" aria-label="Tester le geste">
          <div className="task-preferences-heading">
            <strong>{poseLabel(controls.practiceTarget || "OPEN_PALM", cfg)}</strong>
            <button type="button" onClick={endTest}>
              Terminer le test
            </button>
          </div>
          <CameraView controls={controls} target={controls.practiceTarget} simple />
          <GestureFeedback controls={controls} />
          {controls.practicePassed?.includes(controls.practiceTarget) && (
            <p role="status">
              Détecté <Icon name="check" size={16} />
            </p>
          )}
        </section>
      )}
      {editing ? (
        <GestureActionEditor pose={editing} controls={controls} onClose={() => setEditing(null)} />
      ) : (
        <details className="task-preference-section" open>
          <summary>Actions des gestes</summary>
          <div className="task-mappings">
            {(showAll ? names : assigned).map((pose) => (
              <div className="task-mapping" key={pose}>
                <GestureGlyph pose={pose} size={34} />
                <span>
                  <strong>{poseLabel(pose, cfg)}</strong>
                  <small>{actionLabel(cfg.bindings[cfg.mode][pose] || "none")}</small>
                </span>
                <button
                  type="button"
                  disabled={controls.calibrating}
                  aria-label={`Changer ${poseLabel(pose, cfg)}`}
                  onClick={() => setEditing(pose)}
                >
                  <Icon name="edit" size={17} />
                </button>
                <button
                  type="button"
                  disabled={!controls.supported || controls.calibrating || controls.busy}
                  aria-label={`Tester ${poseLabel(pose, cfg)}`}
                  onClick={() => test(pose)}
                >
                  <Icon name="play" size={17} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Moins de gestes" : "Tous les gestes"}
          </button>
          <ConfirmButton
            title="Rétablir les actions par défaut"
            confirmLabel="Restore these actions?"
            onConfirm={() =>
              controls.changeConfig((current) => ({
                bindings: {
                  ...current.bindings,
                  [current.mode]: defaults().bindings[current.mode],
                },
              }))
            }
          >
            Rétablir les valeurs par défaut
          </ConfirmButton>
        </details>
      )}
      <details className="task-preference-section">
        <summary>Réactivité</summary>
        <div className="task-presets">
          {RESPONSE_PRESETS.map((preset) => (
            <button
              key={preset.name}
              type="button"
              aria-label={`Utiliser la réactivité ${preset.name}`}
              aria-pressed={["holdMs", "releaseMs", "confidence"].every(
                (key) => cfg[key] === preset[key],
              )}
              disabled={active}
              onClick={() =>
                controls.changeConfig({
                  holdMs: preset.holdMs,
                  releaseMs: preset.releaseMs,
                  confidence: preset.confidence,
                })
              }
            >
              {preset.name}
            </button>
          ))}
        </div>
        <details>
          <summary>Fine-tune</summary>
          {[
            ["holdMs", "Durée de maintien", 200, 2000, 100],
            ["releaseMs", "Durée de relâchement", 200, 1500, 100],
            ["confidence", "Confiance", 65, 98, 1],
          ].map(([key, label, min, max, step]) => (
            <label key={key}>
              {label}{" "}
              <output>
                {key === "confidence" ? `${Math.round(cfg[key] * 100)}%` : `${cfg[key]} ms`}
              </output>
              <input
                aria-label={label}
                type="range"
                min={min}
                max={max}
                step={step}
                disabled={active}
                value={key === "confidence" ? Math.round(cfg[key] * 100) : cfg[key]}
                onChange={(event) =>
                  controls.changeConfig({
                    [key]: Number(event.target.value) / (key === "confidence" ? 100 : 1),
                  })
                }
              />
            </label>
          ))}
        </details>
        <label className="task-checkbox">
          <input
            type="checkbox"
            checked={cfg.mirror}
            disabled={active}
            onChange={(event) => controls.changeConfig({ mirror: event.target.checked })}
          />
          Miroir de la caméra et du mouvement de la main
        </label>
        {controls.camera.devices?.length > 0 && (
          <label>
            Caméra
            <select
              aria-label="Webcam"
              value={cfg.cameraId}
              disabled={active}
              onChange={(event) => controls.changeConfig({ cameraId: event.target.value })}
            >
              <option value="">Caméra par défaut</option>
              {controls.camera.devices.map((device, index) => (
                <option key={device.deviceId} value={device.deviceId}>
                  {device.label || `Caméra ${index + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}
      </details>
      <details className="task-preference-section">
        <summary>Mes gestes</summary>
        <label>
          Nom de la pose
          <input
            aria-label="Nom de la pose"
            value={poseName}
            maxLength={40}
            disabled={controls.calibrating}
            onChange={(event) => setPoseName(event.target.value)}
          />
        </label>
        <label>
          Action
          <select
            aria-label="Action de la pose personnalisée"
            value={poseAction}
            disabled={controls.calibrating}
            onChange={(event) => setPoseAction(event.target.value)}
          >
            {Object.entries(ACTIONS)
              .filter(([action]) => !["none", "feedback"].includes(action))
              .map(([action, label]) => (
                <option key={action} value={action}>
                  {label}
                </option>
              ))}
          </select>
        </label>
        {!active && (
          <button
            type="button"
            disabled={controls.busy || !controls.supported}
            onClick={() => {
              controls.setPractice(true);
              void controls.start();
            }}
          >
            Démarrer la caméra
          </button>
        )}
        <button
          type="button"
          disabled={
            !controls.status.running ||
            controls.calibrating ||
            !poseName.trim() ||
            cfg.customPoses.length >= 12
          }
          onClick={() => {
            controls.setPractice(true);
            controls.calibrate(poseName, poseAction);
          }}
        >
          {controls.calibrating ? "Capture…" : "Capturer la pose"}
        </button>
        {controls.calibration && (
          <div className="task-calibration" role="status">
            <strong>
              {controls.calibration.phase === "prepare"
                ? `${controls.calibration.remaining}`
                : controls.calibration.phase === "capture"
                  ? "Capture"
                  : controls.calibration.phase === "saved"
                    ? `${controls.calibration.name} saved`
                    : controls.calibration.message}
            </strong>
            {controls.calibrating && (
              <>
                <progress
                  aria-label="Progression de la capture de la pose"
                  max={8}
                  value={controls.calibration.samples || 0}
                />
                <button type="button" onClick={controls.cancelCalibration}>
                  Annuler
                </button>
              </>
            )}
            {controls.calibration.phase === "saved" && (
              <button type="button" onClick={() => test(controls.calibration.poseId)}>
                Tester la pose enregistrée
              </button>
            )}
          </div>
        )}
        {cfg.customPoses.length > 0 && (
          <button
            type="button"
            onClick={() => {
              controls.switchMode("custom");
              onDone();
            }}
          >
            Utiliser mes gestes
          </button>
        )}
        {cfg.customPoses.map((pose) => (
          <div key={pose.id} className="task-mapping">
            <span>{pose.name}</span>
            <ConfirmButton
              title={`Supprimer ${pose.name}`}
              confirmLabel="Delete this pose?"
              disabled={active}
              onConfirm={() => controls.removePose(pose.id)}
            >
              Supprimer
            </ConfirmButton>
          </div>
        ))}
      </details>
      <details className="task-preference-section">
        <summary>Pointer et pincer</summary>
        <button
          type="button"
          disabled={controls.calibrating}
          onClick={() => {
            controls.switchMode("hud");
            onDone();
          }}
        >
          Utiliser les commandes de pointage
        </button>
      </details>
      {controls.history?.length > 0 && (
        <details className="task-preference-section">
          <summary>Actions récentes</summary>
          {controls.history.map((item) => (
            <div key={item.id} data-state={item.state}>
              <strong>{actionLabel(item.action)}</strong>
              <p>{item.summary}</p>
            </div>
          ))}
        </details>
      )}
    </section>
  );
}
