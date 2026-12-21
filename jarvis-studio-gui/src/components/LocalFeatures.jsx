import "./local-features.css";

export default function LocalFeatures({ onConnect, connected, onOpenActivity }) {
  return (
    <div className="local-features" role="status">
      <span>
        {connected
          ? "Les fonctions locales sont disponibles. Les fonctions d’IA nécessitent une clé de fournisseur."
          : "Serveur déconnecté. La lecture, les étapes et l’entraînement local à la caméra restent disponibles."}
      </span>
      <div className="local-feature-actions">
        <button type="button" onClick={() => onOpenActivity("reading")}>Lire du texte</button>
        <button type="button" onClick={() => onOpenActivity("cooking")}>Suivre des étapes</button>
        <button type="button" onClick={onConnect}>Configurer l’IA</button>
      </div>
    </div>
  );
}
