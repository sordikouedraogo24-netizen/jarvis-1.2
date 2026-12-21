import { ACTIONS, defaults } from "./engine";
export const POSE_LABELS = {
  OPEN_PALM: "Paume ouverte",
  PEACE: "Signe de paix",
  THUMBS_UP: "Pouce levé",
  THUMBS_DOWN: "Pouce vers le bas",
  POINT_UP: "Pointer vers le haut",
  LOVE: "Signe « je t’aime »",
  SWIPE_LEFT: "Balayer vers la gauche",
  SWIPE_RIGHT: "Balayer vers la droite",
  SWIPE_UP: "Balayer vers le haut",
  SWIPE_DOWN: "Balayer vers le bas",
  FIST: "Poing fermé",
};
export const POSE_HELP = {
  OPEN_PALM: "Tourne la paume vers la caméra, les cinq doigts écartés.",
  PEACE: "Lève l’index et le majeur en V. Replie les autres doigts.",
  THUMBS_UP: "Ferme les doigts et pointe le pouce vers le haut.",
  THUMBS_DOWN: "Ferme les doigts et pointe le pouce vers le bas.",
  POINT_UP: "Lève seulement l’index. Garde le reste replié dans ta paume.",
  LOVE: "Lève le pouce, l’index et l’auriculaire. Replie les deux doigts du milieu.",
  FIST: "Ferme tous les doigts dans ta paume et tiens la pose pour arrêter la caméra.",
  SWIPE_LEFT: "Pointe l’index vers le haut, puis déplace toute ta main vers la gauche.",
  SWIPE_RIGHT: "Pointe l’index vers le haut, puis déplace toute ta main vers la droite.",
  SWIPE_UP: "Pointe l’index vers le haut, puis déplace toute ta main vers le haut.",
  SWIPE_DOWN: "Pointe l’index vers le haut, puis déplace toute ta main vers le bas.",
};
export const ACTIVITIES = {
  phone: {
    name: "Téléphone",
    icon: "hand",
    description: "Contrôle le son, la lampe torche et la luminosité de l’écran de ton téléphone.",
    prompt:
      "Aucun PC nécessaire. Lance la musique dans son appli, puis reviens dans JARVIS pour la contrôler. Garde JARVIS visible pour les gestes de la main.",
  },
  voice: {
    name: "Voix",
    icon: "mic",
    description: "Parle à JARVIS avec tes mains.",
    prompt: "Commandes vocales.",
  },
  media: {
    name: "Musique",
    icon: "volume",
    description: "Lecture et volume, sans toucher ton appareil.",
    prompt: "Lance ta musique dans son appli, puis utilise ces commandes.",
  },
  pc: {
    name: "Diapositives",
    icon: "screen",
    description: "Parcours une présentation sur ton PC.",
    prompt: "Garde JARVIS visible et donne le focus à la fenêtre de présentation.",
  },
  reading: {
    name: "Lire",
    icon: "note",
    description: "Lis à ton rythme. Tourne les pages ou écoute à voix haute.",
    prompt: "Colle quelque chose à lire, ou utilise la dernière réponse de JARVIS.",
  },
  photo: {
    name: "Photo",
    icon: "camera",
    description: "Place-toi dans le cadre. Prends une photo avec un geste.",
    prompt: "Un compte à rebours de trois secondes te laisse le temps de prendre la pose.",
  },
  cooking: {
    name: "Étapes",
    icon: "check",
    description: "Garde ta place pendant que tu cuisines ou suis des instructions.",
    prompt: "Mets une étape par ligne. Ton étape en cours reste à l’écran.",
  },
  tv: {
    name: "TV",
    icon: "screen",
    description: "Contrôle ta télévision associée.",
    prompt: "Connecte ta TV dans Appareils avant d’utiliser les commandes de lecture.",
  },
  routines: {
    name: "Routines",
    icon: "play",
    description: "Lance une routine enregistrée d’un seul geste délibéré.",
    prompt: "Choisis une routine. Ses contrôles d’approbation habituels s’appliquent toujours.",
  },
  calls: {
    name: "Micro",
    icon: "mic",
    description: "Contrôle le micro du système là où c’est pris en charge.",
    prompt: "Garde JARVIS visible. Vérifie quel micro ton appli de réunion utilise.",
  },
  hud: {
    name: "Pointer et pincer",
    icon: "cursor",
    description: "Déplace-toi dans JARVIS avec ta main.",
    prompt: "Pointe pour te déplacer. Pince et relâche sur un bouton ou une carte sans risque.",
  },
  custom: {
    name: "Mes gestes",
    icon: "skills",
    description: "Utilise une forme de main confortable qui est la tienne.",
    prompt: "Apprends une pose distincte, puis choisis ce qu’elle fait.",
  },
  accessibility: {
    name: "Commandes douces",
    icon: "user",
    description: "Voix mains libres avec une vitesse de réponse qui te convient.",
    prompt: "Utilise Régler pour choisir un maintien plus long ou ajuster la reconnaissance.",
  },
};
export const MODE_DESCRIPTIONS = Object.fromEntries(
  Object.entries(ACTIVITIES).map(([id, value]) => [id, value.description]),
);
export const MAIN_ACTIVITIES = ["voice", "media", "pc", "reading", "photo", "cooking"];
export const PHONE_ACTIVITIES = ["phone", "media", "voice", "reading", "photo", "cooking"];
export const QUICK_ACTIONS = {
  phone: [
    "media.down",
    "media.toggle",
    "media.up",
    "phone.flashlightOn",
    "phone.flashlightOff",
    "phone.autoBrightness",
    "phone.dim",
    "phone.bright",
  ],
  voice: ["voice.listen", "voice.stop"],
  accessibility: ["voice.listen", "voice.stop"],
  media: ["media.previous", "media.toggle", "media.next", "media.down", "media.up", "media.mute"],
  tv: ["tv.previous", "tv.toggle", "tv.next", "tv.down", "tv.up", "tv.mute"],
  pc: ["pc.previous", "pc.next", "pc.toggle", "pc.mute"],
  reading: ["reader.previous", "reader.speak", "reader.next", "reader.bookmark"],
  cooking: ["steps.previous", "steps.repeat", "steps.next", "timer.start"],
  photo: ["photo.capture"],
  calls: ["mic.mute", "mic.unmute"],
  routines: ["routine.run"],
  hud: [],
  custom: [],
};
const SHORT_ACTIONS = {
  none: "Aucune action",
  feedback: "Tester la pose seulement",
  "voice.listen": "Commencer à écouter",
  "voice.ptt": "Maintenir pour parler",
  "voice.stop": "Arrêter de parler",
  "photo.capture": "Prendre une photo",
  "routine.run": "Lancer la routine",
  "reader.speak": "Lire à voix haute",
  "reader.bookmark": "Enregistrer un signet",
  "timer.start": "Démarrer le minuteur",
  "mic.mute": "Couper le micro",
  "mic.unmute": "Réactiver le micro",
};
export function actionLabel(action) {
  const label =
    SHORT_ACTIONS[action] ||
    ACTIONS[action]?.replace(/^(Phone|Music|PC|TV|Reader|Instructions): /, "") ||
    "Aucune action";
  return label[0].toUpperCase() + label.slice(1);
}
export function poseLabel(pose, config) {
  return (
    config.customPoses.find((item) => item.id === pose)?.name || POSE_LABELS[pose] || "Ta pose"
  );
}
export function relevantActions(mode) {
  return [
    ...new Set([
      ...Object.values(defaults().bindings[mode]),
      ...(QUICK_ACTIONS[mode] || []),
      "voice.stop",
      "none",
    ]),
  ].filter((a) => a !== "feedback");
}
export const RESPONSE_PRESETS = [
  {
    name: "Délibéré",
    detail: "Moins de déclenchements accidentels",
    holdMs: 1000,
    releaseMs: 500,
    confidence: 0.9,
  },
  {
    name: "Équilibré",
    detail: "Un bon point de départ",
    holdMs: 600,
    releaseMs: 400,
    confidence: 0.8,
  },
  { name: "Rapide", detail: "Maintiens plus courts", holdMs: 350, releaseMs: 300, confidence: 0.8 },
];

export const TASKS = ["voice", "media", "reading", "cooking", "photo", "routines"];
export const DEVICE_TASKS = ["phone", "pc", "tv", "calls"];
export const PRIMARY_ACTIONS = {
  phone: ["media.down", "media.toggle", "media.up"],
  media: ["media.previous", "media.toggle", "media.next"],
  tv: ["tv.previous", "tv.toggle", "tv.next"],
  pc: ["pc.previous", "pc.next"],
  reading: ["reader.previous", "reader.speak", "reader.next"],
  cooking: ["steps.previous", "steps.repeat", "steps.next"],
  voice: ["voice.listen", "voice.stop"],
  accessibility: ["voice.listen", "voice.stop"],
  photo: ["photo.capture"],
  calls: ["mic.mute", "mic.unmute"],
  routines: ["routine.run"],
};
export const SECONDARY_ACTIONS = {
  media: ["media.down", "media.up", "media.mute"],
  tv: ["tv.down", "tv.up", "tv.mute"],
  pc: ["pc.toggle", "pc.mute"],
  reading: ["reader.bookmark", "voice.stop"],
  cooking: ["voice.stop"],
  phone: [
    "phone.flashlightOn",
    "phone.flashlightOff",
    "phone.dim",
    "phone.bright",
    "phone.autoBrightness",
  ],
};
export function poseForAction(config, action) {
  const bindings = config.bindings[config.mode] || {};
  const poses = ["SWIPE_LEFT", "SWIPE_RIGHT", "SWIPE_UP", "SWIPE_DOWN", ...Object.keys(bindings)];
  return (
    poses.find(
      (pose) =>
        bindings[pose] === action || (action === "voice.listen" && bindings[pose] === "voice.ptt"),
    ) || null
  );
}
