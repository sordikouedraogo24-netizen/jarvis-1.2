/* "What did I miss" (EventLog.kt, MASTERPLAN F3): the switches for the native event log,
 * one per source. Each is off until turned on; turning one off forgets what it kept. */

import { useEffect, useState } from "react";
import {
  eventLogConfig,
  homeNetwork,
  requestCalendarPermission,
  requestNotificationAccess,
} from "../brain/platform";
import { Group, More, Toggle, Warn } from "./Sheet";

/** Each source: its label, and what it keeps (shown while off) — on, the hint says how
 *  many entries it holds. */
const SOURCES = [
  {
    key: "notifications",
    label: "Garder une semaine de notifications",
    off: "Activé, JARVIS garde les notifications que tu reçois (appli, discussion, expéditeur, texte) pendant 7 jours, sur ce téléphone seulement, pour que tu puisses demander « qu’est-ce que j’ai manqué ? ».",
  },
  {
    key: "calls",
    label: "Garder les appels",
    off: "Activé, les appels et appels manqués affichés par l’appli Téléphone (qui, quand) sont aussi gardés. Lus depuis ses notifications : aucune autorisation sur le journal d’appels.",
  },
  {
    key: "calendar",
    label: "Inclure les événements du calendrier",
    off: "Activé, les événements du calendrier de ton téléphone qui ont commencé durant la période demandée sont inclus (titre, lieu).",
  },
  {
    key: "arrivals",
    label: "Garder quand j’arrive à la maison",
    off: "Activé, l’arrivée à la maison (ton Wi-Fi de la maison après une absence) est gardée.",
  },
  {
    key: "screen",
    label: "Garder ce que « ceci » lit",
    off: "Activé, les mots que JARVIS lit à l’écran quand tu l’interroges sur « ceci » sont gardés (les champs de mot de passe ne sont jamais lus).",
  },
];

export default function EventLogSettings() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    void eventLogConfig("get").then((s) => live && setState(s));
    return () => {
      live = false;
    };
  }, []);
  if (!state) return null;
  const switches = state.switches ?? {
    notifications: { on: state.enabled, count: state.count ?? 0 },
  };
  const set = async (source, on) => {
    setBusy(true);
    const next = await eventLogConfig(on ? "on" : "off", source);
    if (next) setState(next);
    setBusy(false);
  };
  const shown = SOURCES.filter((s) => switches[s.key]);
  const needsAccess = switches.notifications?.on || switches.calls?.on;
  return (
    <Group title="Qu’est-ce que j’ai manqué">
      {shown.map((s) => {
        const sw = switches[s.key];
        return (
          <Toggle
            key={s.key}
            label={s.label}
            hint={
              sw.on
                ? `On. ${sw.count ?? 0} kept on this phone; each is deleted after 7 days. Turning this off deletes them.`
                : `Off. ${s.off}`
            }
            checked={sw.on}
            onChange={(on) => {
              if (!busy) void set(s.key, on);
            }}
          />
        );
      })}
      {needsAccess && state.access === false && (
        <div className="sp-field">
          <Warn>JARVIS a besoin de l’accès aux notifications pour voir les nouvelles notifications et les appels.</Warn>
          <button type="button" className="sp-btn" onClick={() => void requestNotificationAccess()}>
            Activer l’accès aux notifications
          </button>
        </div>
      )}
      {switches.calendar?.on && state.calendarAccess === false && (
        <div className="sp-field">
          <Warn>JARVIS a besoin d’accéder au calendrier pour inclure les événements.</Warn>
          <button type="button" className="sp-btn" onClick={() => void requestCalendarPermission()}>
            Autoriser l’accès au calendrier
          </button>
        </div>
      )}
      {switches.arrivals?.on && state.homes === 0 && (
        <div className="sp-field">
          <Warn>JARVIS doesn&apos;t know your home Wi-Fi yet. At home, mark it:</Warn>
          <button
            type="button"
            className="sp-btn"
            onClick={async () => {
              await homeNetwork("mark");
              const next = await eventLogConfig("get");
              if (next) setState(next);
            }}
          >
            Ce Wi-Fi est la maison
          </button>
        </div>
      )}
      <div className="sp-field">
        <More label="Ce qui est gardé, et ce qui ne l’est pas">
          Messages are kept one by one with the app and the chat they came in, so a “Mum” in another
          app is not your Mum. Ongoing notifications (music, downloads) and JARVIS&apos;s own are
          skipped; codes in messages are hidden before JARVIS reads them. Say “forget what Rahul
          sent” or “forget the last hour” and those entries are deleted for good, even if the app
          shows them again. Nothing leaves the phone until you ask, and then only what you asked
          about goes to the chat model, marked as other people&apos;s words. Nothing in a message
          can make JARVIS send, call or change anything.
        </More>
      </div>
    </Group>
  );
}
