import { useEffect, useRef, useState } from "react";
import Sheet from "./Sheet";
import Icon from "./Icon";
import TopBarEditor from "./TopBarEditor";
import { cleanTopBar } from "../brain/mobile/topBarConfig";
import "./quick-start.css";

const GUIDE = [
  { label: "Parler", icon: "mic", detail: "Touche le micro ou l’orbe pour parler. Écris dans la zone de message quand tu préfères." },
  { label: "Chat", icon: "chat", detail: "Ouvre tes conversations, reviens sur des réponses ou démarre une nouvelle discussion." },
  { label: "Mémoire", icon: "memory", detail: "Passe en revue ce dont JARVIS se souvient. Ajoute ou retire des faits enregistrés ici." },
  { label: "Compétences", icon: "skills", detail: "Choisis un spécialiste ou ouvre des activités comme la lecture et les guides pas à pas." },
  { label: "Idées", icon: "caps", detail: "Vois ce que tu peux demander et essaie une requête d’exemple." },
  { label: "Raccourcis", icon: "layout", detail: "Ta barre du haut est à toi. Choisis maintenant les commandes que tu veux à portée de main." },
];

export default function QuickStart({ preferences, onFinish }) {
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState(() => cleanTopBar(preferences));
  const body = useRef(null);
  const heading = useRef(null);

  useEffect(() => {
    const panel = body.current?.closest("[role='dialog']");
    if (!panel) return undefined;
    const previous = document.activeElement;
    body.current.scrollTop = 0;
    heading.current?.focus();
    const trapFocus = (event) => {
      if (event.key !== "Tab") return;
      const controls = [...panel.querySelectorAll("button:not(:disabled), input:not(:disabled)")];
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === heading.current)) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    panel.addEventListener("keydown", trapFocus);
    return () => {
      panel.removeEventListener("keydown", trapFocus);
      if (previous?.isConnected) previous.focus();
    };
  }, [step]);

  const skip = () => onFinish(cleanTopBar(preferences));
  return (
    <Sheet
      open
      title="Bienvenue dans JARVIS"
      onClose={skip}
      onBack={step ? () => setStep(0) : undefined}
      backLabel="Introduction"
      className="quick-start"
      bodyRef={body}
      footer={
        <div className="quick-start__footer">
          <button type="button" className="btn btn--ghost" onClick={skip}>Passer pour l’instant</button>
          <button type="button" className="btn btn--primary" onClick={step ? () => onFinish(draft) : () => setStep(1)}>
            {step ? "Utilise ces raccourcis" : "Choisir les raccourcis"}
            <Icon name="chevronRight" size={17} />
          </button>
        </div>
      }
    >
      <div className="quick-start__progress" aria-label={`Étape ${step + 1} sur 2`}>
        <span className={step === 0 ? "is-current" : ""} />
        <span className={step === 1 ? "is-current" : ""} />
        <small>{step + 1} sur 2</small>
      </div>
      <h1 className="quick-start__title" ref={heading} tabIndex={-1}>
        {step ? "Ta barre. Tes raccourcis." : "Repère-toi."}
      </h1>
      {step ? (
        <TopBarEditor value={draft} onChange={setDraft} showHeading={false} />
      ) : (
        <>
          <p className="quick-start__lede">Une courte présentation, puis fais comme chez toi.</p>
          <ol className="quick-start__guide">
            {GUIDE.map(({ label, icon, detail }) => (
              <li key={label}>
                <span className="quick-start__icon"><Icon name={icon} size={22} /></span>
                <div><h2>{label}</h2><p>{detail}</p></div>
              </li>
            ))}
          </ol>
        </>
      )}
    </Sheet>
  );
}
