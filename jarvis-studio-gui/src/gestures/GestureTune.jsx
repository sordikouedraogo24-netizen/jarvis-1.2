import { useId, useState } from "react";
import { ACTIONS, POSES } from "./engine";
import { poseName } from "./poseGuides";
import "./gestures.css";

const PRESETS = {
  Deliberate: { holdMs: 1000, releaseMs: 700, confidence: 0.85 },
  Balanced: { holdMs: 600, releaseMs: 400, confidence: 0.8 },
  Quick: { holdMs: 300, releaseMs: 250, confidence: 0.75 },
};

export default function GestureTune({ controls, routines = [] }) {
  const { config: cfg, status } = controls;
  const [pose, setPose] = useState("");
  const id = useId();
  const active = status.running || status.starting;
  const change = controls.changeConfig;
  return (
    <section className="gesture-settings" aria-label="Régler les gestes">
      <h3>Rendre les gestes confortables</h3>
      <p>
        Arrête la caméra avant de changer la reconnaissance ou les assignations. Tes choix sont enregistrés automatiquement.
      </p>
      <div className="activity-bar" role="group" aria-label="Préréglages de reconnaissance">
        {Object.entries(PRESETS).map(([name, values]) => (
          <button
            type="button"
            key={name}
            disabled={active}
            aria-pressed={Object.entries(values).every(([key, value]) => cfg[key] === value)}
            onClick={() => change(values)}
          >
            {name}
          </button>
        ))}
      </div>
      <ul className="gesture-help">
        <li>
          Actions accidentelles ou répétées : essaie Délibéré, puis baisse complètement la main entre deux poses.
        </li>
        <li>
          Poses ratées : éclaire ta main de face, montre toute la main et fais face à la caméra. Essaie Équilibré avant de baisser un peu la confiance.
        </li>
        <li>
          À l’aise et tu veux moins attendre : essaie Rapide. Il accepte plus facilement les poses accidentelles.
        </li>
      </ul>
      <details>
        <summary>Affiner la reconnaissance</summary>
        <label>
          Durée de maintien : {cfg.holdMs} ms
          <input
            type="range"
            min={200}
            max={2000}
            step={100}
            value={cfg.holdMs}
            disabled={active}
            onChange={(e) => change({ holdMs: Number(e.target.value) })}
          />
        </label>
        <p>Combien de temps tenir une pose avant que son action se lance.</p>
        <label>
          Durée de relâchement : {cfg.releaseMs} ms
          <input
            type="range"
            min={200}
            max={1500}
            step={100}
            value={cfg.releaseMs}
            disabled={active}
            onChange={(e) => change({ releaseMs: Number(e.target.value) })}
          />
        </label>
        <p>Combien de temps baisser la main avant que la même pose puisse se relancer.</p>
        <label>
          Confiance de reconnaissance : {Math.round(cfg.confidence * 100)}%
          <input
            type="range"
            min={65}
            max={98}
            aria-describedby={`${id}-confidence`}
            value={Math.round(cfg.confidence * 100)}
            disabled={active}
            onChange={(e) => change({ confidence: Number(e.target.value) / 100 })}
          />
        </label>
        <p id={`${id}-confidence`}>
          Plus haut exige une correspondance plus forte et réduit les déclenchements accidentels, mais peut rater des poses. Plus bas accepte plus de correspondances, erreurs comprises.
        </p>
        <label className="gesture-settings__check">
          <input
            type="checkbox"
            checked={cfg.mirror}
            disabled={active}
            onChange={(e) => change({ mirror: e.target.checked })}
          />
          Inverser le pointeur et le sens du balayage
        </label>
      </details>
      <details>
        <summary>Changer les actions des gestes</summary>
        {[...POSES, ...cfg.customPoses.map((p) => p.id)].map((name) => (
          <label key={name}>
            {cfg.customPoses.find((p) => p.id === name)?.name || poseName(name)}
            <select
              value={cfg.bindings[cfg.mode][name] || "none"}
              disabled={active}
              onChange={(e) =>
                change((current) => ({
                  bindings: {
                    ...current.bindings,
                    [current.mode]: {
                      ...current.bindings[current.mode],
                      [name]: e.target.value,
                    },
                  },
                }))
              }
            >
              {Object.entries(ACTIONS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
        <p>
          Un poing fermé arrête toujours la caméra et ne peut pas être réassigné. Les gestes ne peuvent pas approuver des demandes.
        </p>
      </details>
      {cfg.mode === "routines" && (
        <label>
          Routine enregistrée
          <select
            value={cfg.routineName}
            disabled={active}
            onChange={(e) => change({ routineName: e.target.value })}
          >
            <option value="">Choisir une routine enregistrée</option>
            {routines.map((r) => (
              <option key={r.id || r.name} value={r.name}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {cfg.mode === "custom" && (
        <section>
          <h3>Poses personnelles</h3>
          <p>
            Nomme une pose bien distincte, démarre la caméra et reste immobile pour l’étalonnage. Seule la géométrie de la main est enregistrée.
          </p>
          <label>
            Nom de la pose
            <input maxLength={40} value={pose} onChange={(e) => setPose(e.target.value)} />
          </label>
          <button
            type="button"
            disabled={!status.running || controls.calibrating || controls.practice || !pose.trim()}
            onClick={() => controls.calibrate(pose)}
          >
            {controls.calibrating ? "Ne bouge pas…" : "Capturer la pose"}
          </button>
          {cfg.customPoses.map((p) => (
            <div key={p.id} className="activity-bar">
              <span>{p.name}</span>
              <button type="button" disabled={active} onClick={() => controls.removePose(p.id)}>
                Supprimer {p.name}
              </button>
            </div>
          ))}
        </section>
      )}
      {cfg.mode === "pc" && controls.armControl && (
        <button type="button" onClick={controls.armControl}>
          Ouvrir l’approbation du contrôle de l’ordinateur
        </button>
      )}
      <p>
        Microphone controls affect the default input; a meeting app can use a different microphone.
        Photo actions use a three-second countdown. Routines retain their existing approval checks.
      </p>
    </section>
  );
}
