/* LearnFromTasks.jsx — the Playbooks tab's "Learn from my phone tasks" switch and the
   phone tasks it kept (brain/memory/operatorTraces.ts, MASTERPLAN F6). Off until the user
   turns it on; off deletes everything kept. A kept task becomes a playbook only from the
   tap here, and that playbook is a candidate like a recorded one: three verified test
   runs before it can run on its own. */

import { useEffect, useState } from "react";
import {
  assessTraces,
  coverageLine,
  defaultPlaybookName,
  forgetAllTraces,
  forgetTrace,
  listTraces,
  makePlaybookFromTrace,
  setTracing,
  traceStatus,
} from "../brain/memory/operatorTraces";
import { atlasEnabled, setAtlasEnabled } from "../brain/memory/atlas";
import { atlasAppCounts, skillName as shapeOf } from "../brain/memory/atlasSkills";

const splitTriggers = (text) =>
  text
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

const when = (ms) => {
  try {
    return new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "";
  }
};

function TraceRow({ item, onSaved, onForget }) {
  const { trace, compiled } = item;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(() => defaultPlaybookName(trace));
  const [triggers, setTriggers] = useState("");
  const [note, setNote] = useState("");
  const save = async () => {
    const out = await makePlaybookFromTrace(trace, name.trim(), splitTriggers(triggers));
    if (!out.ok) return setNote(out.summary);
    onSaved?.(out.workflow?.workflowId, name.trim());
  };
  return (
    <div className="memx-card">
      <div className="memx-row">
        <span className="memx-text">{defaultPlaybookName(trace)}</span>
        <span className="memx-meta">
          {trace.appLabel} · {when(trace.finishedAt)}
        </span>
        <button type="button" className="memx-open" onClick={() => setOpen(!open)}>
          {open ? "Masquer" : compiled.ok ? "Créer un scénario" : "Pourquoi pas"}
        </button>
        <button type="button" className="memx-open" onClick={() => onForget(trace.id)}>
          Oublier
        </button>
      </div>
      {open && (
        <>
          {compiled.candidate?.atlas?.template && (
            <p className="memx-steps">
              Répond aux demandes comme “{shapeOf(compiled.candidate.atlas.template)}”.
            </p>
          )}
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
          {compiled.ok && (
            <>
              <div className="memx-add">
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label="Nom du scénario"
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
                <button type="button" disabled={!name.trim()} onClick={save}>
                  Enregistrer
                </button>
              </div>
            </>
          )}
          {note && <p className="memx-steps">{note}</p>}
        </>
      )}
    </div>
  );
}

/** The switch and, when it is on, what each kept task would compile to. */
async function load() {
  const s = await traceStatus();
  return { s, list: s.enabled ? assessTraces(await listTraces()) : [] };
}

/** "In Settings, I know 9 things." per app (visible learning). */
function AtlasCounts() {
  const counts = atlasAppCounts();
  if (!counts.length) {
    return (
      <p className="memx-steps">Aucune compétence pour l’instant. Elles apparaissent après que JARVIS a terminé une tâche du téléphone.</p>
    );
  }
  return (
    <p className="memx-steps">
      {counts
        .map(({ app, count }) => `Dans ${app}, je connais ${count} ${count === 1 ? "thing" : "things"}.`)
        .join(" ")}
    </p>
  );
}

export function LearnFromTasks({ onSaved }) {
  const [status, setStatus] = useState(null);
  const [assessed, setAssessed] = useState([]);
  const [shown, setShown] = useState(false);
  const [note, setNote] = useState("");
  const [atlasOn, setAtlasOn] = useState(atlasEnabled);

  const apply = ({ s, list }) => {
    setStatus(s);
    setAssessed(list);
  };
  const refresh = async () => apply(await load());

  useEffect(() => {
    let alive = true;
    load().then((r) => alive && apply(r));
    return () => {
      alive = false;
    };
  }, []);

  if (!status?.available) return null;

  const toggle = async (enabled) => {
    const out = await setTracing(enabled);
    setNote(out.ok ? "" : out.summary || "Ça n’a pas changé.");
    await refresh();
  };
  // App Atlas needs the tasks' traces, so turning it on turns learning on too. Off keeps
  // the traces switch as it is, and every skill goes back to three test runs.
  const toggleAtlas = async (on) => {
    setAtlasEnabled(on);
    setAtlasOn(on);
    if (on && !status.enabled) await toggle(true);
    onSaved?.();
  };
  const forget = async (id) => {
    await forgetTrace(id);
    await refresh();
  };
  const forgetAll = async () => {
    await forgetAllTraces();
    setShown(false);
    await refresh();
  };

  return (
    <div className="memx-teach">
      <label className="memx-digest">
        <input
          type="checkbox"
          checked={status.enabled}
          onChange={(e) => toggle(e.target.checked)}
        />
        <span>
          Apprendre de mes tâches du téléphone : garder les étapes des tâches que JARVIS termine sur ce téléphone, pour qu’une puisse devenir un scénario. Gardé : ce que tu as demandé et les commandes utilisées, jamais le texte saisi, les mots à l’écran ni les mots de passe, pendant 14 jours, sur ce téléphone seulement.
        </span>
      </label>
      <label className="memx-digest">
        <input type="checkbox" checked={atlasOn} onChange={(e) => toggleAtlas(e.target.checked)} />
        <span>
          App Atlas : transforme les tâches du téléphone que JARVIS termine en compétences qu’il peut répéter en quelques secondes sans modèle d’IA. Une compétence te demande avant d’appuyer sur Envoyer, ne paie jamais, et ne se lance seule qu’après que tu l’as activée ci-dessous ou qu’elle a réussi trois essais.
        </span>
      </label>
      {atlasOn && <AtlasCounts />}
      {status.enabled && (
        <div className="memx-row">
          <span className="memx-text">{coverageLine(assessed)}</span>
          {assessed.length > 0 && (
            <>
              <button type="button" className="memx-open" onClick={() => setShown(!shown)}>
                {shown ? "Masquer" : `Afficher ${assessed.length}`}
              </button>
              <button type="button" className="memx-open" onClick={forgetAll}>
                Tout oublier
              </button>
            </>
          )}
        </div>
      )}
      {status.enabled &&
        shown &&
        assessed.map((item) => (
          <TraceRow
            key={item.trace.id}
            item={item}
            onForget={forget}
            onSaved={(id, name) => {
              setNote(
                `Saved “${name}”. Test-run it below three times; after that, just say “run ${name}”.`,
              );
              refresh();
              onSaved?.(id);
            }}
          />
        ))}
      {note && <p className="memx-steps">{note}</p>}
    </div>
  );
}
