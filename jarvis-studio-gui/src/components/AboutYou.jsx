/* Settings ▸ About you: what JARVIS should know about the user, and how it should come
 * across (memory/profile.ts). Saved on its own button, not the sheet's "Save changes":
 * it isn't part of the config, and it takes effect from the next message. */

import { useState } from "react";
import { Field, Group, More } from "./Sheet";
import {
  ABOUT_MAX,
  PERSONALITY_MAX,
  PERSONALITY_PRESETS,
  loadProfile,
  saveProfile,
} from "../brain/memory/profile";

function Count({ text, max }) {
  const over = text.length > max;
  return (
    <span className={`ay-count${over ? " is-over" : ""}`} aria-live="polite">
      {text.length} / {max}
    </span>
  );
}

export default function AboutYou() {
  const [saved, setSaved] = useState(loadProfile);
  const [about, setAbout] = useState(saved.about);
  const [personality, setPersonality] = useState(saved.personality);
  const [status, setStatus] = useState("");
  const dirty = about !== saved.about || personality !== saved.personality;

  const save = () => {
    const res = saveProfile({ about, personality });
    setStatus(res.summary);
    if (res.ok) {
      setSaved(res.profile);
      setAbout(res.profile.about);
      setPersonality(res.profile.personality);
    }
  };

  return (
    <>
      <Group title="À propos de toi">
        <Field
          label="Ce que JARVIS doit savoir sur toi"
          hint="Ton prénom, où tu habites, ton travail, ta famille, ce qui compte pour toi, comment tu aimes que les choses soient faites. C’est un arrière-plan pour chaque réponse, jamais montré à personne d’autre, et laissé de côté quand JARVIS répond au message WhatsApp de quelqu’un d’autre."
        >
          <textarea
            className="sp-input ay-text"
            rows={6}
            value={about}
            placeholder="Je m’appelle Asha. J’habite à Pune et je travaille comme infirmière en horaires tournants. Je suis végétarienne. Ma sœur s’appelle Priya."
            onChange={(e) => setAbout(e.target.value)}
          />
          <Count text={about} max={ABOUT_MAX} />
        </Field>
      </Group>
      <Group title="Personnalité">
        <Field
          label="Comment JARVIS doit s’adresser à toi"
          hint="Le ton, la manière, comment t’appeler. Cela influence la façon dont JARVIS parle, pas ce qu’il a le droit de faire : il te dit toujours clairement quand quelque chose n’a pas marché."
        >
          <div className="ay-presets" role="group" aria-label="Partir de">
            {PERSONALITY_PRESETS.map((p) => (
              <button
                key={p.name}
                type="button"
                className={`ay-preset${personality === p.text ? " is-on" : ""}`}
                onClick={() => setPersonality(p.text)}
              >
                {p.name}
              </button>
            ))}
          </div>
          <textarea
            className="sp-input ay-text"
            rows={4}
            value={personality}
            placeholder="Laisse vide pour garder le style propre à JARVIS : calme, précis, avec une pointe d’humour."
            onChange={(e) => setPersonality(e.target.value)}
          />
          <Count text={personality} max={PERSONALITY_MAX} />
        </Field>
        <div className="sp-field ay-actions">
          <span className="sp-desc" aria-live="polite">
            {dirty ? "Pas encore enregistré." : status}
          </span>
          <button
            type="button"
            className={`sp-btn${dirty ? " sp-btn--primary" : ""}`}
            disabled={!dirty}
            onClick={save}
          >
            Enregistrer
          </button>
        </div>
        <div className="sp-field">
          <More label="Où ça va">
            Both stay on this phone, with the rest of JARVIS&apos;s memory, and are sent to the AI
            model with each request, like the facts JARVIS remembers. Clear both boxes and save to
            remove them.
          </More>
        </div>
      </Group>
    </>
  );
}
