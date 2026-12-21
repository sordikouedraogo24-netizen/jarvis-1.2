import { Group } from "./Sheet";
export default function GestureControls({ controls, onOpen }) {
  if (!controls) return null;
  return <Group>
    <p className="sp-desc">Lis du texte, suis des étapes, apprends des gestes et calibre tes propres poses dans Activités. Le contenu des activités et les préférences de gestes s’enregistrent automatiquement.</p>
    {onOpen && <button type="button" className="sp-btn" onClick={onOpen}>Ouvrir les activités</button>}
    <p className="sp-desc">Android demande les autorisations caméra et affichage par-dessus les autres applis. L’aperçu flottant et la notification ont tous deux un bouton Arrêter. Les captures de la caméra utilisent la résolution de l’image d’analyse. Ouvre la vue en direct du PC et arme le contrôle avant d’utiliser les actions sur le PC.</p>
  </Group>;
}
