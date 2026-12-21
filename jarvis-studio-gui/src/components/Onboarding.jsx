import { useState } from "react";

/* First-run setup. Shown whenever the backend reports `needs_setup` (no API key
   yet, or no storage location chosen). Collects at least one API key and a
   storage folder, then hands them to the backend via the same set_config path
   the Settings panel uses. Keys are stored in app data — never in committed
   source. */
export default function Onboarding({ sysInfo, onSave, onExplore }) {
  const defaultStorage = sysInfo.storage_dir || "";
  const [groqKey, setGroqKey] = useState("");
  const [geminiKey, setGeminiKey] = useState("");
  const [storageDir, setStorageDir] = useState(defaultStorage);
  const [touched, setTouched] = useState(false);

  const hasAnyKey =
    groqKey.trim() || geminiKey.trim() || sysInfo.has_groq_key || sysInfo.has_gemini_key;
  const hasStorage = storageDir.trim().length > 0;
  const canFinish = hasAnyKey && hasStorage;

  const finish = () => {
    setTouched(true);
    if (!canFinish) return;
    const cfg = { storage_dir: storageDir.trim() };
    if (groqKey.trim()) cfg.groq_api_key = groqKey.trim();
    if (geminiKey.trim()) cfg.gemini_api_key = geminiKey.trim();
    onSave(cfg);
  };

  return (
    <div className="onboard-overlay">
      <div className="onboard-panel" role="dialog" aria-label="Bienvenue dans JARVIS">
        <div className="onboard-hd">
          <span className="onboard-kicker">CONFIGURATION INITIALE</span>
          <h2>Bienvenue dans J.A.R.V.I.S</h2>
          <p className="onboard-sub">
            Connecte un fournisseur d’IA et choisis où JARVIS doit ranger les fichiers qu’il crée. Tu pourras tout changer plus tard dans les paramètres.
          </p>
        </div>

        <div className="onboard-sec">
          <label>
            Clés API Groq {sysInfo.has_groq_key && <span className="onboard-ok">✓ défini</span>}
          </label>
          <textarea
            className="onboard-keys"
            rows={2}
            value={groqKey}
            onChange={(e) => setGroqKey(e.target.value)}
            placeholder="gsk_…  (groq.com/keys)"
          />
        </div>

        <div className="onboard-sec">
          <label>
            Clés API Gemini {sysInfo.has_gemini_key && <span className="onboard-ok">✓ défini</span>}
          </label>
          <textarea
            className="onboard-keys"
            rows={2}
            value={geminiKey}
            onChange={(e) => setGeminiKey(e.target.value)}
            placeholder="AIza…  (aistudio.google.com/apikey)"
          />
          <span className="onboard-hint">
            Les limites des offres gratuites sont comptées par clé. Colle-en autant que tu en as, une par ligne, et je passerai de l’une à l’autre au lieu de m’arrêter à une limite de débit.
          </span>
        </div>

        <div className="onboard-sec">
          <label htmlFor="onboard-storage">Dossier de stockage</label>
          <input
            type="text"
            value={storageDir}
            onChange={(e) => setStorageDir(e.target.value)}
            placeholder="C:\Users\you\Jarvis"
          />
          <span className="onboard-hint">
            Créé s’il n’existe pas, avec des sous-dossiers images / enregistrements / documents.
          </span>
        </div>

        {touched && !canFinish && (
          <div className="onboard-warn">
            {!hasAnyKey
              ? "Ajoute au moins une clé API pour continuer."
              : "Choisis un dossier de stockage pour continuer."}
          </div>
        )}

        <button type="button" className="onboard-go" onClick={onExplore}>Explorer sans clé d’IA</button>
        <p className="onboard-hint">Lis du texte, suis des étapes et entraîne-toi aux gestes dès maintenant. Connecte l’IA plus tard dans les paramètres.</p>
        <button className="onboard-go" disabled={!canFinish} onClick={finish}>
          Démarrer JARVIS →
        </button>
      </div>
    </div>
  );
}
