// SelfTest.jsx — Settings ▸ Diagnostics: the self-test (MASTERPLAN F0), its overnight run
// (idea 11, SelfTestNight.kt) and the typed-intent log (F5's first step). The button's
// checks change nothing on the phone; the overnight run steps the media volume once and
// puts it back; the log steers nothing. Their files leave the phone only through Share.
import { useEffect, useState } from "react";
import { artifactAction } from "../brain/platform";
import { clearIntentLog, intentEntries, intentSummary } from "../brain/intentLog";
import { nightlySelfTest } from "../brain/selfTest";
import { Field, Group, More, Toggle } from "./Sheet";

const MARK = { passed: "✓", failed: "✕", skipped: "–" };

function share(name, data) {
  return artifactAction("share", name, JSON.stringify(data, null, 2));
}

function Results({ results }) {
  return (
    <ul className="sp-selftest">
      {results.map((c) => (
        <li key={c.id} className={`sp-selftest-${c.status}`}>
          <span aria-label={c.status}>{MARK[c.status]}</span> <strong>{c.title}</strong>
          {" — "}
          {c.detail}
        </li>
      ))}
    </ul>
  );
}

/** Today's local date, as the phone names a night ("2026-12-16"). */
function localDate(d) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "Last night" for the night that ended this morning, else the night's date. */
function nightLabel(night, today) {
  if (night === today) return "Cette nuit";
  const [y, m, d] = String(night ?? "")
    .split("-")
    .map(Number);
  if (!y || !m || !d) return "Dernier lancement";
  const when = new Date(y, m - 1, d).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });
  return `Nuit du ${when}`;
}

/** "9 passed, 1 skipped": only the counts that aren't zero. */
function counts(t) {
  const parts = [
    [t.passed, "passed"],
    [t.failed, "failed"],
    [t.skipped, "skipped"],
  ]
    .filter(([n]) => n > 0)
    .map(([n, word]) => `${n} ${word}`);
  return parts.length ? parts.join(", ") : "nothing ran";
}

/** The overnight switch (SelfTestNight.kt) and the last night it kept. Null off the phone;
 *  on the phone, a switch that can't be read says so instead of vanishing. */
function Overnight({ now = () => new Date(), onPhone = false }) {
  const [state, setState] = useState(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void nightlySelfTest("get").then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, []);
  if (state === null && onPhone)
    return (
      <p className="sp-desc" role="status">
        Couldn&apos;t read the overnight self-test&apos;s switch from the phone. Close and reopen
        Settings to try again.
      </p>
    );
  if (!state) return null;
  const set = async (on) => {
    setBusy(true);
    const next = await nightlySelfTest(on ? "on" : "off");
    if (next) setState(next);
    setBusy(false);
  };
  const last = state.nights[0];
  const t = last?.self_test;
  return (
    <>
      <Toggle
        label="Lancer aussi pendant la nuit"
        hint={
          state.enabled
            ? "Activé. Une fois par nuit entre 1 h et 5 h, pendant que le téléphone charge sans être utilisé, JARVIS étant fermé. Une notification le matin seulement si quelque chose a échoué."
            : "Désactivé. Quand c’est activé, JARVIS lance les vérifications sans risque quand personne ne regarde, une fois par nuit (1 h–5 h), pendant que le téléphone charge sans être utilisé, et garde ici les 7 dernières nuits."
        }
        checked={state.enabled}
        onChange={(on) => {
          if (!busy) void set(on);
        }}
      />
      {t && (
        <div className="sp-field">
          <p className="sp-desc" role="status">
            {nightLabel(t.night, localDate(now()))}: {counts(t)}.
          </p>
          <More label="Ce qu’il a vérifié">
            <Results results={t.results} />
          </More>
          <button
            type="button"
            className="sp-btn"
            onClick={() => void share(`jarvis-self-test-${t.night || "night"}.json`, last)}
          >
            Partager cette nuit
          </button>
        </div>
      )}
      <div className="sp-field">
        <More label="Ce qui tourne la nuit">
          No light, sound, vibration or screen: the torch, a timer, the TV and PC links and
          playbooks are listed as skipped, with why. It reads the same permissions, wake word and
          keys as the button, asks the decision core over JNI, and steps the media volume once (only
          when nothing is playing), reads it back and puts it back. Never twice in a night, and a
          night that was interrupted isn&apos;t run again. No model is called.
        </More>
      </div>
    </>
  );
}

/** `onRun(inputs)` runs the checks (useBrain selfTest); absent off the phone. `onPhone`:
 *  running in the phone app, where an unreadable overnight switch is an error to show.
 *  `now` is for tests. */
export function SelfTestGroup({ onRun, sysInfo, pcState, now, onPhone = false }) {
  const [running, setRunning] = useState(false);
  const [file, setFile] = useState(null);
  const [error, setError] = useState("");
  if (!onRun) return null;
  const run = async () => {
    setRunning(true);
    setError("");
    try {
      setFile(await onRun({ sysInfo, pcState: pcState || "" }));
    } catch (err) {
      setError(String(err?.message || err));
    } finally {
      setRunning(false);
    }
  };
  const t = file?.self_test;
  return (
    <Group title="Self-test">
      <Field hint="Dix vérifications qui ne demandent rien de ta part et ne changent rien sur le téléphone : le cœur, le stockage, le pont Android, les autorisations, le mot d’éveil, tes clés, une exécution d’outil (l’heure) et la liaison avec le PC.">
        <button type="button" className="sp-btn" onClick={run} disabled={running}>
          {running ? "En cours…" : t ? "Relancer" : "Lancer l’auto-test"}
        </button>
      </Field>
      <Overnight now={now} onPhone={onPhone} />
      {error && <p className="sp-desc">L’auto-test n’a pas pu s’exécuter : {error}</p>}
      {t && (
        <>
          <p className="sp-desc" role="status">
            {t.passed} passed, {t.failed} failed, {t.skipped} skipped.
          </p>
          <Results results={t.results} />
          <Field hint="Enregistré en JSON au format du registre de preuves de la fondation. Ce ne sont pas des exécutions réelles : le seuil de la fondation ne le compte pas.">
            <button
              type="button"
              className="sp-btn"
              onClick={() => void share("jarvis-self-test.json", file)}
            >
              Partager les résultats
            </button>
          </Field>
        </>
      )}
    </Group>
  );
}

const groupsLine = (counts) =>
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([g, n]) => `${g} ${n}`)
    .join(", ");

/** What the word lists decided beside what the model made of each request. */
export function IntentLogGroup() {
  const [entries, setEntries] = useState(() => intentEntries());
  const s = intentSummary(entries);
  return (
    <Group title="Intention saisie (journalisation)">
      <p className="sp-desc">
        Pendant deux semaines, chaque requête que tu fais ici note ce que les listes de mots anglais ont décidé (sa difficulté, quels outils proposer) à côté de ce que le modèle en a compris. Rien ne change la façon dont JARVIS répond. Cela reste sur ce téléphone, avec les 80 premiers caractères de chaque requête.
      </p>
      {s.turns === 0 ? (
        <p className="sp-desc">Rien de noté pour l’instant.</p>
      ) : (
        <ul className="sp-selftest">
          <li>
            {s.turns} requests; the model rated {s.labelled}.
          </li>
          <li>
            Catégorie différente sur {s.class_differs} : les mots ont jugé {s.words_lighter} plus légers et{" "}
            {s.words_heavier} plus lourds que le modèle.
          </li>
          <li>
            {s.missed_turns} ont eu besoin d’outils que les mots n’ont pas proposés
            {s.missed_turns ? ` (${groupsLine(s.missed_by_group)})` : ""}.
          </li>
          <li>
            {s.unused_turns} se sont vu proposer des outils qu’ils n’ont pas utilisés
            {s.unused_turns ? ` (${groupsLine(s.unused_by_group)})` : ""}.
          </li>
        </ul>
      )}
      <Field>
        <button
          type="button"
          className="sp-btn"
          disabled={!entries.length}
          onClick={() => void share("jarvis-intent-log.json", { summary: s, entries })}
        >
          Partager le journal
        </button>{" "}
        <button
          type="button"
          className="sp-btn"
          disabled={!entries.length}
          onClick={() => {
            clearIntentLog();
            setEntries(intentEntries());
          }}
        >
          Effacer
        </button>
      </Field>
    </Group>
  );
}
