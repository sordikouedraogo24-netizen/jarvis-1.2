export const POSE_GUIDES = {
  OPEN_PALM: [
    "Paume ouverte",
    "Tourne la paume vers la caméra, les cinq doigts écartés.",
    [1, 1, 1, 1, 1],
  ],
  PEACE: [
    "Signe de paix",
    "Raise your index and middle fingers; fold the others.",
    [0, 1, 1, 0, 0],
  ],
  THUMBS_UP: [
    "Pouce levé",
    "Ferme les doigts et pointe le pouce vers le haut.",
    [1, 0, 0, 0, 0],
  ],
  THUMBS_DOWN: [
    "Pouce vers le bas",
    "Ferme les doigts et pointe le pouce vers le bas.",
    [1, 0, 0, 0, 0],
  ],
  POINT_UP: [
    "Pointer vers le haut",
    "Lève l’index et replie les autres doigts.",
    [0, 1, 0, 0, 0],
  ],
  LOVE: [
    "Signe « je t’aime »",
    "Lève le pouce, l’index et l’auriculaire.",
    [1, 1, 0, 0, 1],
  ],
};
export const practicePoses = Object.keys(POSE_GUIDES);
export function poseName(pose) {
  return POSE_GUIDES[pose]?.[0] || pose.replaceAll("_", " ").toLowerCase();
}
