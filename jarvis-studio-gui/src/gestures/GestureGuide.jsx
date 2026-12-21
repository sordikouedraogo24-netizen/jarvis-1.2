import { Icon } from "./GestureIcon";
import GestureGlyph from "./GestureGlyph";
import { actionLabel, poseLabel } from "./presentation";

export default function GestureGuide({ controls, target, onPractice, onMap, onTeach, onTune }) {
  const cfg = controls.config;
  const phone = controls.platform === "android";
  return (
    <section className="gesture-guide" aria-label="Guide de configuration des gestes">
      <div className="gesture-section-title">
        <div>
          <span className="gesture-kicker">COMMENCER ICI</span>
          <h4>Une pose est le signal. Tu choisis l’action.</h4>
        </div>
      </div>
      <p className="gesture-muted">
        Utilise tout de suite les formes de main intégrées. L’étalonnage n’est nécessaire que si tu veux apprendre à JARVIS une autre forme de main.
      </p>
      <ol className="gesture-guide-steps">
        <li>
          <span className="gesture-guide-number">1</span>
          <div>
            <h5>Place {phone ? "ton téléphone" : "la caméra"} là où tu es bien visible</h5>
            <p>
              {phone
                ? "Pose ton téléphone à la verticale sur un support et place-toi face à sa caméra avant. "
                : "Place-toi face à ta webcam. "}
              Commence à environ un bras de distance. Montre une main entière, poignet compris, avec de la lumière sur les doigts. Garde JARVIS ouvert et l’écran déverrouillé.
            </p>
          </div>
        </li>
        <li>
          <span className="gesture-guide-number">2</span>
          <div>
            <h5>Apprends le mouvement avant de lancer quoi que ce soit</h5>
            <p>
              Démarre l’entraînement, baisse la main pour te préparer, puis copie la pose illustrée. Tiens-la pendant
              {(cfg.holdMs / 1000).toFixed(1)} secondes, jusqu’à ce que la progression se remplisse. Baisse la main hors du champ pendant au moins {(cfg.releaseMs / 1000).toFixed(1)}  secondes avant le prochain essai. L’entraînement laisse les commandes désactivées.
            </p>
            <button type="button" onClick={onPractice}>
              Entraînement {poseLabel(target, cfg).toLowerCase()} <Icon name="arrowRight" size={15} />
            </button>
          </div>
        </li>
        <li>
          <span className="gesture-guide-number">3</span>
          <div>
            <h5>Choisir ce que fait le geste</h5>
            <p>
              Chaque activité a ses propres actions. Par exemple, une paume ouverte peut mettre la musique en pause dans Musique et lire une page dans Lecture. Utilise Changer sur une carte de geste, choisis une action, puis Enregistrer l’action. Le poing fermé est toujours réservé à l’arrêt de la caméra.
            </p>
            <div className="gesture-guide-mapping">
              <GestureGlyph pose={target} size={46} />
              <span>{poseLabel(target, cfg)}</span>
              <Icon name="arrowRight" size={16} />
              <strong>{actionLabel(cfg.bindings[cfg.mode][target] || "none")}</strong>
            </div>
            <button type="button" onClick={onMap}>
              Choisir l’action de ce geste <Icon name="edit" size={15} />
            </button>
          </div>
        </li>
        <li>
          <span className="gesture-guide-number">4</span>
          <div>
            <h5>Essayer une vraie commande</h5>
            <p>
              Retourne dans Contrôle et utilise d’abord un bouton tactile pour vérifier l’action. Puis démarre ou reprends les gestes et fais la même pose. Le résultat apparaît sous la caméra et dans Actions récentes. Tiens le signe de paix pour parler et baisse la main pour envoyer en mode Voix.
            </p>
            {phone && (
              <p>
                Phone controls sound, flashlight and brightness without a PC. Music controls a
                player you have already started. Keep JARVIS visible; hand commands pause when you
                switch to another app. Brightness may ask for Android’s “Modify system settings”
                permission. Return here after allowing it and try again.
              </p>
            )}
          </div>
        </li>
      </ol>
      <section className="gesture-guide-custom" aria-label="Comment calibrer un geste personnalisé">
        <Icon name="hand" size={23} />
        <div>
          <h5>Envie d’utiliser ta propre forme de main ?</h5>
          <p>
            Ouvre Mes gestes, donne un nom à la pose et choisis son action. Démarre la caméra pour la configuration, puis touche Capturer ma pose. Tu as trois secondes pour te préparer. Tiens une forme bien distincte immobile pendant que huit images nettes sont collectées. Teste la pose enregistrée à l’entraînement avant d’activer les actions. Évite le poing fermé ou une forme que tu as déjà enregistrée.
          </p>
          <button type="button" onClick={onTeach}>
            Configurer mon propre geste <Icon name="arrowRight" size={15} />
          </button>
        </div>
      </section>
      <details className="gesture-source">
        <summary>Ta main n’est pas reconnue, ou ça se déclenche trop facilement ?</summary>
        <p className="gesture-muted">
          Move back if fingers are cropped, move closer if your hand looks small, and avoid
          backlighting. Lower your hand completely between commands. Try Balanced response first;
          Deliberate needs a steadier, longer hold. Pointing swipes need your whole hand to move,
          rather than just bending a finger.
        </p>
        <button type="button" onClick={onTune}>
          Ajuster la réponse <Icon name="settings" size={15} />
        </button>
      </details>
      <p className="gesture-muted gesture-guide-stop">
        <Icon name="stop" size={16} /> Arrêter la caméra est toujours disponible. Un poing fermé tenu au moins 0,8 seconde l’arrête aussi. Les sessions se terminent après cinq minutes.
      </p>
    </section>
  );
}
