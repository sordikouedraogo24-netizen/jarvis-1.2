import { useEffect, useState } from "react";
import { androidPlatform } from "../brain/platform";
import { listVoices } from "../brain/platform/webspeech";
import { Field } from "./Sheet";

/** Which installed voice speaks JARVIS's replies. "" leaves it to the engine: the
 *  best installed voice for the phone's language (British English for English). */
export default function VoicePicker({ value, onChange }) {
  const [voices, setVoices] = useState(null);

  useEffect(() => {
    let alive = true;
    let timer;
    // The first call starts the speech engine; it reports `ready` once it can list.
    const load = async (tries) => {
      const { ready, voices: found } = await listVoices();
      if (!alive) return;
      if (!ready && tries > 0) timer = setTimeout(() => void load(tries - 1), 700);
      else setVoices(found);
    };
    void load(4);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  const missing = Boolean(value) && voices !== null && !voices.some((v) => v.name === value);
  return (
    <Field label="Voix">
      <select
        aria-label="Voix"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={voices === null}
      >
        <option value="">Automatique — la meilleure voix pour ta langue</option>
        {missing && <option value={value}>{value} (non installée)</option>}
        {(voices ?? []).map((v) => (
          <option key={v.name} value={v.name}>
            {v.language} · {v.name}
            {v.network ? " · en ligne" : ""}
          </option>
        ))}
      </select>
      <p className="sp-desc">
        {voices === null
          ? "Chargement des voix du téléphone…"
          : voices.length
            ? "S’applique quand tu enregistres les changements. D’autres voix se trouvent dans les paramètres vocaux du téléphone."
            : "Aucune voix n’est encore installée. Ajoutes-en une dans les paramètres vocaux du téléphone."}
      </p>
      <button
        type="button"
        className="sp-btn"
        onClick={() => void androidPlatform.system.control("speech")}
      >
        Ouvrir les paramètres vocaux
      </button>
    </Field>
  );
}
