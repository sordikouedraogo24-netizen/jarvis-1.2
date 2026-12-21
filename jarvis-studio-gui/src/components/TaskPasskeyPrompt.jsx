import { useState } from "react";
import Sheet, { Field } from "./Sheet";

export default function TaskPasskeyPrompt({ request, onRespond }) {
  const [passkey, setPasskey] = useState("");
  const cancel = () => { setPasskey(""); onRespond(null); };
  return (
    <Sheet open className="sp--assist-keep" title="Saisir le code d’accès de la tâche sur l’ordinateur portable" onClose={cancel}>
      <form className="sp-sheet" onSubmit={(event) => {
        event.preventDefault();
        if (onRespond(passkey)) setPasskey("");
      }}>
        <p className="sp-lede">Saisis le code d’accès que tu as défini sur ton ordinateur portable pour cette tâche.</p>
        <p>{request.goal}</p>
        <Field label="Code d’accès de la tâche sur l’ordinateur portable" hint="Requis pour chaque nouvelle tâche du téléphone. Ce téléphone ne l’enregistre pas.">
          <input className="sp-input" type="password" value={passkey}
            autoComplete="off" autoCapitalize="none" spellCheck={false}
            minLength={8} maxLength={128} required autoFocus
            aria-label="Code d’accès de la tâche sur l’ordinateur portable" onChange={(event) => setPasskey(event.target.value)} />
        </Field>
        <button className="sp-btn" type="submit" disabled={passkey.length < 8}>Continuer</button>
        <button className="sp-btn sp-btn--ghost" type="button" onClick={cancel}>Annuler la tâche</button>
      </form>
    </Sheet>
  );
}
