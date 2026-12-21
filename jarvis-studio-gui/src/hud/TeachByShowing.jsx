/* TeachByShowing.jsx — the Playbooks tab's phone-only controls for learning a task by
   demonstration (brain/memory/demonstration.ts): record it once, review and save it,
   then test-run it until three verified runs promote it. Recording starts only here,
   from the user's tap: no voice command, model tool or remote request can start one. */

import { useEffect, useState } from "react";
import {
  approveFromShadow,
  retestWorkflow,
  updatePlaybookDetails,
} from "../brain/memory/proceduralLearning";
import { atlasEnabled } from "../brain/memory/atlas";
import { skillName as shapeOf } from "../brain/memory/atlasSkills";
import {
  cancelRecording,
  compileDemonstration,
  listRecordableApps,
  recordingStatus,
  replayWorkflow,
  saveDemonstration,
  startRecording,
  takeRecording,
} from "../brain/memory/demonstration";

const splitTriggers = (text) =>
  text
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

// A recording taken from native but not yet saved or discarded. Native hands it over
// once, so it lives here, not in the component: switching tabs or closing Memory
// during review unmounts the component and would lose it.
let pending = null;

export function RecordDemonstration({ onSaved }) {
  // idle → picking → recording → review
  const [phase, setPhase] = useState(pending ? "review" : "idle");
  const [apps, setApps] = useState([]);
  const [pkg, setPkg] = useState("");
  const [recording, setRecordingState] = useState(pending);
  const setRecording = (rec) => {
    pending = rec;
    setRecordingState(rec);
  };
  const [name, setName] = useState(pending?.appLabel ?? "");
  const [triggers, setTriggers] = useState("");
  const [note, setNote] = useState("");

  // A WebView reload or closing Memory mid-recording loses this state, not the
  // native recording: pick it back up (finished ones go to review via the poll).
  // ponytail: found only when Memory ▸ Playbooks is opened again; a home-screen nudge if that bites.
  useEffect(() => {
    let alive = true;
    if (pending) return undefined;
    recordingStatus().then((s) => alive && (s?.recording || s?.finished) && setPhase("recording"));
    return () => {
      alive = false;
    };
  }, []);

  // The WebView is paused while the user works in the other app; polling picks up
  // again when Finish brings JARVIS back.
  useEffect(() => {
    if (phase !== "recording") return undefined;
    let alive = true;
    const tick = async () => {
      const status = await recordingStatus();
      if (!alive || !status) return;
      if (status.finished) {
        const rec = await takeRecording();
        if (!alive) return;
        if (!rec) {
          setNote("The recording was lost; try again.");
          setPhase("idle");
          return;
        }
        setRecording(rec);
        setName(rec.appLabel);
        setPhase("review");
      } else if (!status.recording) {
        setNote("Enregistrement arrêté.");
        setPhase("idle");
      }
    };
    const timer = setInterval(tick, 1000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [phase]);

  const pickApp = async () => {
    setNote("");
    setPhase("picking");
    const list = await listRecordableApps();
    setApps(list);
    setPkg(list[0]?.packageName ?? "");
  };
  const start = async () => {
    const out = await startRecording(pkg);
    if (out.ok) setPhase("recording");
    else setNote(out.summary || "L’enregistrement n’a pas pu démarrer.");
  };
  const cancel = async () => {
    await cancelRecording();
    setPhase("idle");
  };
  const save = () => {
    const out = saveDemonstration(recording, name.trim(), splitTriggers(triggers));
    if (!out.ok) return setNote(out.summary);
    setNote(
      `Saved “${name.trim()}”. Test-run it below three times; after that, just say “run ${name.trim()}”.`,
    );
    setRecording(null);
    setTriggers("");
    setPhase("idle");
    onSaved?.(out.workflow?.workflowId);
  };

  const compiled =
    phase === "review" && recording
      ? compileDemonstration(recording, name.trim() || "Untitled", splitTriggers(triggers))
      : null;

  return (
    <div className="memx-teach">
      {phase === "idle" && (
        <button type="button" className="memx-open" onClick={pickApp}>
          Enregistrer une démonstration
        </button>
      )}
      {phase === "picking" && (
        <div className="memx-add">
          <select value={pkg} onChange={(e) => setPkg(e.target.value)} aria-label="Appli à enregistrer">
            {apps.map((a) => (
              <option key={a.packageName} value={a.packageName}>
                {a.label}
              </option>
            ))}
          </select>
          <button type="button" disabled={!pkg} onClick={start}>
            Démarrer
          </button>
          <button type="button" className="memx-open" onClick={() => setPhase("idle")}>
            Annuler
          </button>
        </div>
      )}
      {phase === "recording" && (
        <div className="memx-row">
          <span className="memx-text">
            Enregistrement. Fais la tâche dans l’appli, puis touche Terminer sur la pastille rouge. Le texte saisi et les champs de mot de passe ne sont jamais gardés.
          </span>
          <button type="button" className="memx-open" onClick={cancel}>
            Abandonner
          </button>
        </div>
      )}
      {phase === "review" && compiled && (
        <div className="memx-card">
          <ol className="memx-steps">
            {compiled.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          {compiled.problems.length > 0 && (
            <ul className="memx-steps memx-problems">
              {compiled.problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          )}
          <div className="memx-add">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Nom"
              placeholder="Nom, par ex. nommer l’alarme de demain"
              maxLength={80}
            />
          </div>
          <div className="memx-add">
            <input
              value={triggers}
              onChange={(e) => setTriggers(e.target.value)}
              aria-label="Phrases de déclenchement"
              placeholder="Quand tu dis… (séparées par des virgules, facultatif)"
              maxLength={200}
            />
            <button type="button" disabled={!compiled.ok || !name.trim()} onClick={save}>
              Enregistrer
            </button>
            <button
              type="button"
              className="memx-open"
              onClick={() => {
                setRecording(null);
                setPhase("idle");
              }}
            >
              Abandonner
            </button>
          </div>
        </div>
      )}
      {note && <p className="memx-steps">{note}</p>}
    </div>
  );
}

const words = (name) => name.replace(/_/g, " ");

/** A skill App Atlas learned from your phone tasks: what it answers and where it stands. */
function learnedStep(p) {
  const shape = `“${shapeOf(p.template)}”`;
  const asks = p.brink ? `, en te demandant avant d’appuyer sur « ${p.brink} »` : "";
  if (p.status === "promoted")
    return `Prêt. Dis quelque chose comme ${shape} et JARVIS le fait${asks}.`;
  if (p.status === "candidate") {
    const a = p.atlas;
    const record = a?.observed
      ? `A reproduit ce que tu as fait ${a.matches} fois sur ${a.observed}.`
      : "Learned from one of your phone tasks; JARVIS checks it against the next ones.";
    const left = 3 - p.verified;
    return `Apprentissage de ${shape}${asks}. ${record} ${a?.promotable ? "Tu peux l’activer maintenant." : `Ou teste-le encore ${left} ${left === 1 ? "time" : "times"}.`}`;
  }
  return "Décalé : les écrans de l’appli ont changé. JARVIS le réapprend la prochaine fois qu’il fait cette tâche.";
}

/** What the card says to do next, by status. */
function nextStep(p) {
  if (p.template) return learnedStep(p);
  const say = `“run ${p.name}”${p.triggers.length ? ` ou « ${p.triggers[0]} »` : ""}`;
  if (p.status === "promoted") return `Prêt. Dis ${say} et JARVIS le fait, en vérifiant chaque étape.`;
  if (p.status === "candidate") {
    const left = 3 - p.verified;
    return `Apprentissage : ${p.verified}/3 essais vérifiés. Encore ${left} et tu pourras simplement dire ${say}.`;
  }
  return "Off after a run that didn't go as recorded. If the app was just on another screen, test it again; if the app changed, record it again.";
}

/**
 * A recorded playbook's card body on the phone: what to do next, its steps, renaming
 * and its trigger phrases, testing a disabled one again, and the test run (open from
 * the start right after saving, so the first test is one tap away).
 */
export function PlaybookDetails({ playbook: p, justSaved, onChanged }) {
  const [showSteps, setShowSteps] = useState(Boolean(justSaved));
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(p.name);
  const [triggers, setTriggers] = useState(p.triggers.join(", "));
  const [note, setNote] = useState("");

  const saveEdit = () => {
    const out = updatePlaybookDetails(p.id, name, splitTriggers(triggers));
    setNote(out.ok ? "" : out.summary);
    if (out.ok) {
      setEditing(false);
      onChanged?.();
    }
  };
  const retest = () => {
    const out = retestWorkflow(p.id);
    setNote(out.summary);
    if (out.ok) onChanged?.();
  };
  // App Atlas: the one tap that turns a skill on from its shadow record. Only here.
  const turnOn = () => {
    const out = approveFromShadow(p.id);
    setNote(out.summary);
    if (out.ok) onChanged?.();
  };

  return (
    <>
      <p className="memx-steps">{nextStep(p)}</p>
      {p.lines.length > 0 && (
        <button type="button" className="memx-open" onClick={() => setShowSteps((v) => !v)}>
          {showSteps ? "Masquer les étapes" : `Afficher ${p.lines.length} étapes`}
        </button>
      )}
      {showSteps && (
        <ol className="memx-steps">
          {p.lines.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ol>
      )}
      {editing ? (
        <div className="memx-card">
          <div className="memx-add">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Nom"
              maxLength={80}
            />
          </div>
          <div className="memx-add">
            <input
              value={triggers}
              onChange={(e) => setTriggers(e.target.value)}
              aria-label="Phrases de déclenchement"
              placeholder="La lancer aussi quand je dis… (séparées par des virgules)"
              maxLength={200}
            />
            <button type="button" disabled={!name.trim()} onClick={saveEdit}>
              Enregistrer
            </button>
            <button
              type="button"
              className="memx-open"
              onClick={() => {
                setEditing(false);
                setName(p.name);
                setTriggers(p.triggers.join(", "));
                setNote("");
              }}
            >
              Annuler
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="memx-open" onClick={() => setEditing(true)}>
          Renommer / phrases
        </button>
      )}
      {p.status === "candidate" && p.atlas?.promotable && atlasEnabled() && (
        <button type="button" className="memx-open" onClick={turnOn}>
          Activer
        </button>
      )}
      {p.status === "disabled" && (
        <button type="button" className="memx-open" onClick={retest}>
          Tester de nouveau
        </button>
      )}
      {(p.status === "candidate" || p.status === "promoted") && (
        <TestRun playbook={p} onDone={onChanged} initiallyOpen={Boolean(justSaved)} />
      )}
      {note && <p className="memx-steps">{note}</p>}
    </>
  );
}

/** A candidate's (or verified workflow's) test run, with values for its parameters. */
export function TestRun({ playbook, onDone, initiallyOpen = false }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [values, setValues] = useState({});
  const [running, setRunning] = useState(false);
  const [lines, setLines] = useState([]);
  const [note, setNote] = useState("");
  const params = playbook.parameters || [];
  const ready = params.every((p) => !p.required || (values[p.name] || "").trim());

  const run = async () => {
    setRunning(true);
    setLines([]);
    setNote("");
    const out = await replayWorkflow(playbook.id, values, {
      mode: "trial",
      onStep: (line, ok) => setLines((l) => [...l, `${ok ? "✓" : "✗"} ${line}`]),
    });
    setRunning(false);
    setNote(out.summary);
    onDone?.();
  };

  if (!open) {
    return (
      <button type="button" className="memx-open" onClick={() => setOpen(true)}>
        {playbook.status === "promoted" ? "Exécuter" : `Essai (${playbook.verified}/3)`}
      </button>
    );
  }
  return (
    <div className="memx-card">
      {params.map((p) => (
        <div className="memx-add" key={p.name}>
          <input
            value={values[p.name] || ""}
            onChange={(e) => setValues((v) => ({ ...v, [p.name]: e.target.value }))}
            aria-label={words(p.name)}
            placeholder={`${words(p.name)} pour cette exécution`}
            maxLength={200}
          />
        </div>
      ))}
      <div className="memx-add">
        <button type="button" disabled={running || !ready} onClick={run}>
          {running ? "En cours…" : "Exécuter"}
        </button>
        <button
          type="button"
          className="memx-open"
          disabled={running}
          onClick={() => setOpen(false)}
        >
          Fermer
        </button>
      </div>
      {lines.length > 0 && (
        <ol className="memx-steps">
          {lines.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ol>
      )}
      {note && <p className="memx-steps">{note}</p>}
    </div>
  );
}
