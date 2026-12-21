/* MissionsWidget.jsx — the phone's missions (brain/schedule/missions.ts, Missions.kt):
   what each one reads and when, its last report, and its progress log. The phone owns
   them and a check writes its log while JARVIS is closed, so the card reads the native
   store (on open, when JARVIS comes back to the front, every minute while shown, and
   after a button). Stop, Delete and Check now go through the dispatcher like any other
   action (`mission` stop/delete/check). Missions are made by asking, after a preview. */

import { useCallback, useEffect, useState } from "react";
import { listMissions, missionView } from "../brain/schedule/missions";
import { Widget } from "./widgets";

const REFRESH_MS = 60_000;
const LOG_SHOWN = 10;

function lastLine(v) {
  const e = v.log[0];
  if (!e) return "Pas encore vérifié";
  return `${e.date} · ${e.label}${e.report ? `: ${e.report}` : ""}`;
}

export default function MissionsWidget({ runAction }) {
  const [open, setOpen] = useState(true);
  // undefined = loading, null = unreadable, else the missions and when they were read
  // (an old "started" check reads "Interrupted" against that time).
  const [read, setRead] = useState(undefined);
  const [openId, setOpenId] = useState(null);
  const [armed, setArmed] = useState(null); // `${action}:${id}` awaiting its confirming tap
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const missions = await listMissions();
      setRead(missions === null ? null : { missions, at: Date.now() });
    } catch {
      setRead(null);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    const reload = () => alive && void load();
    reload();
    const timer = setInterval(reload, REFRESH_MS);
    const doc = typeof document === "undefined" ? null : document;
    const onShow = () => doc?.visibilityState === "visible" && reload();
    doc?.addEventListener("visibilitychange", onShow);
    return () => {
      alive = false;
      clearInterval(timer);
      doc?.removeEventListener("visibilitychange", onShow);
    };
  }, [load]);

  const act = async (action, id, confirm) => {
    const key = `${action}:${id}`;
    if (confirm && armed !== key) return setArmed(key);
    setArmed(null);
    setBusy(key);
    try {
      await runAction({ type: "mission", do: action, match: id });
    } finally {
      setBusy(null);
      await load();
    }
  };

  const views = (read?.missions ?? [])
    .map((m) => missionView(m, read.at))
    .sort((a, b) => Number(b.active) - Number(a.active));
  const running = views.filter((v) => v.active).length;

  return (
    <Widget
      id="missions"
      icon="eye"
      title="Missions"
      open={open}
      onToggle={setOpen}
      meta={running ? `${running} running` : null}
      summary={views.length ? views.map((v) => v.objective).join(" · ") : "Aucune pour l’instant"}
    >
      {read === undefined ? (
        <div className="wd-empty">Lecture des missions du téléphone…</div>
      ) : read === null ? (
        <div className="wd-empty">Impossible de lire les missions du téléphone.</div>
      ) : views.length === 0 ? (
        <div className="wd-empty">
          Aucune pour l’instant. Dis « chaque soir, lis les messages WhatsApp du groupe de coaching et dis-moi si l’emploi du temps a changé ». JARVIS te montre ce qu’il lira et quand avant de commencer.
        </div>
      ) : (
        <div className="rt">
          {views.map((v) => {
            const expanded = openId === v.id;
            const armedFor = (a) => armed === `${a}:${v.id}`;
            const blur = (a) => () => armedFor(a) && setArmed(null);
            return (
              <div key={v.id} className={`rt-item${expanded ? " is-open" : ""}`}>
                <div className="rt-row">
                  <button
                    type="button"
                    className="rt-main"
                    aria-expanded={expanded}
                    onClick={() => {
                      setOpenId(expanded ? null : v.id);
                      setArmed(null);
                    }}
                  >
                    <span className="rt-name">{v.objective}</span>
                    <span className="rt-when">{v.active ? `${v.when}, ${v.until}` : v.state}</span>
                    <span className="rt-when">{lastLine(v)}</span>
                  </button>
                </div>
                {expanded && (
                  <div className="rt-detail">
                    <p className="rt-steps">
                      Lit {v.reads.join(" and ")}.{v.success ? ` Terminé quand : ${v.success}.` : ""}
                    </p>
                    {v.log.length > 0 && (
                      <ul className="rt-steps mission-log">
                        {v.log.slice(0, LOG_SHOWN).map((e) => (
                          <li key={`${e.date}-${e.at}`}>
                            {e.date} · {e.label}
                            {e.note ? `: ${e.note}` : e.report ? `: ${e.report}` : ""}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="rt-acts">
                      {v.active && (
                        <button
                          type="button"
                          className="rt-btn"
                          disabled={busy !== null}
                          onClick={() => act("check", v.id, false)}
                        >
                          Vérifier maintenant
                        </button>
                      )}
                      {v.active && (
                        <button
                          type="button"
                          className={`rt-btn rt-btn--danger${armedFor("stop") ? " is-armed" : ""}`}
                          disabled={busy !== null}
                          onClick={() => act("stop", v.id, true)}
                          onBlur={blur("stop")}
                        >
                          {armedFor("stop") ? "Touche encore pour arrêter" : "Arrêter"}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`rt-btn rt-btn--danger${armedFor("delete") ? " is-armed" : ""}`}
                        disabled={busy !== null}
                        onClick={() => act("delete", v.id, true)}
                        onBlur={blur("delete")}
                      >
                        {armedFor("delete") ? "Touche encore pour supprimer" : "Supprimer"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
          <p className="rt-note">
            Une mission ne fait que lire : elle n’envoie, ne répond et ne touche jamais rien. Elle vérifie une fois par jour avec JARVIS fermé, fait un appel au modèle et te notifie (masqué sur l’écran de verrouillage). Vérifier maintenant compte comme la vérification du jour.
          </p>
        </div>
      )}
    </Widget>
  );
}
