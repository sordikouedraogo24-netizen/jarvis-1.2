// Customize.jsx — Appearance: edit the home screen, as on the desktop (its components/Customize.jsx).
// It opens on a short menu; each row is its own page: Theme, Colours & style (font,
// cards, centrepiece, gauges, corners, glow), Background, Home cards (density, which
// show, in what order), and on the phone the Shortcut bar and Blip, the companion.
// Sends partial screen-config patches; brain/mobile/screenConfig.ts checks and stores
// them, so JARVIS (the customize_screen tool) and the user edit the same state.
// The desktop drags cards between two columns; the phone has one, moved with arrows.

import { useState, useRef } from "react";
import Sheet from "./Sheet";
import TopBarEditor from "./TopBarEditor";
import Icon from "./Icon";
import { Switch, ConfirmButton, AddField } from "./controls";
import { IS_MOBILE } from "../hooks/useAssistant";
import { artifactAction } from "../brain/platform";
import { DEFAULT_LOOK, moveInColumn, panelShown, THEMES } from "../brain/mobile/screenConfig";
import { cleanTopBar } from "../brain/mobile/topBarConfig";
import Blip from "../pet/Blip";
import { setPetEnabled } from "../pet/pet";
import { usePet, usePetEnabled, usePetIdentity } from "../pet/usePet";

const SWATCHES = [
  "cyan",
  "blue",
  "amber",
  "gold",
  "red",
  "green",
  "purple",
  "magenta",
  "pink",
  "orange",
  "white",
];

// The built-in presets (screenConfig.SCREEN_PRESETS): they keep your colours.
const BUILT_IN = [
  {
    id: "modern",
    label: "Moderne",
    look: { font: "clean", corners: 14, glow: 40, cards: "clean", core: "orb", gauges: "bars" },
  },
  {
    id: "ironman",
    label: "Iron Man",
    look: { font: "hud", corners: 3, glow: 100, cards: "hud", core: "reactor", gauges: "rings" },
  },
];
const LOOK_KEYS = [
  "accent",
  "accent2",
  "background",
  "image",
  "font",
  "corners",
  "glow",
  "cards",
  "core",
  "gauges",
];

const CHOICES = [
  {
    key: "font",
    label: "Police",
    options: [
      ["clean", "Clean"],
      ["hud", "HUD"],
    ],
  },
  {
    key: "cards",
    label: "Cartes",
    options: [
      ["clean", "Clean"],
      ["hud", "HUD"],
    ],
  },
  {
    key: "core",
    label: "Élément central",
    options: [
      ["orb", "Orb"],
      ["reactor", "Réacteur Arc"],
    ],
  },
  {
    key: "gauges",
    label: "Jauges",
    options: [
      ["bars", "Bars"],
      ["rings", "Rings"],
    ],
  },
];
const BACKGROUNDS = [
  { id: "grid", label: "Grille" },
  { id: "solid", label: "Lueur" },
  { id: "aurora", label: "Aurore" },
  { id: "minimal", label: "Minimal" },
  { id: "3d", label: "3D" },
];
const DENSITIES = [
  ["normal", "Comfortable"],
  ["compact", "Compact"],
];
const PANEL_LABELS = IS_MOBILE
  ? {
      system: "Device",
      power: "Battery",
      agenda: "Agenda",
      weather: "Weather",
      network: "Network",
      terminal: "Journal des actions",
    }
  : {
      system: "System",
      power: "Power",
      agenda: "Agenda",
      weather: "Weather",
      network: "Network",
      terminal: "Journal des commandes",
    };

// The menu's pages. Shortcut bar and Blip are the phone's own.
const PAGES = [
  { id: "theme", title: "Thème" },
  { id: "style", title: "Couleurs et style" },
  { id: "background", title: "Arrière-plan" },
  { id: "cards", title: "Cartes d’accueil" },
  { id: "bar", title: "Barre de raccourcis" },
  { id: "blip", title: "Bip" },
];

function Seg({ label, value, options, onPick }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([id, text]) => (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={value === id}
          className={`seg-btn${value === id ? " is-on" : ""}`}
          onClick={() => onPick(id)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/* Sliders and colour pickers fire on every move: show the value at once and store
   it at most every 120 ms (the stored config can hold a background picture, too big
   to rewrite on every pixel of a drag). */
function useLivePatch(screen, onPatch) {
  const [draft, setDraft] = useState({});
  const pending = useRef(null);
  const set = (patch) => {
    setDraft((d) => ({ ...d, ...patch }));
    if (pending.current) {
      Object.assign(pending.current, patch);
      return;
    }
    pending.current = { ...patch };
    setTimeout(() => {
      const p = pending.current;
      pending.current = null;
      onPatch(p); // stored synchronously, so `screen` now has it
      setDraft({});
    }, 120);
  };
  return [{ ...DEFAULT_LOOK, ...(screen || {}), ...draft }, set];
}

/* A picture for the background, shrunk to a ≤1280px JPEG so it fits the phone's
   storage cap (screenConfig.ts). */
async function shrinkImage(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k);
  c.height = Math.round(bmp.height * k);
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}

// A saved theme as a file to share: a download on the desktop, Android's share sheet on
// the phone (its WebView has no download path).
function saveThemeFile(preset) {
  const json = JSON.stringify({ jarvis_theme: 1, ...preset }, null, 2);
  const name = `${preset.name.replace(/[^\w -]+/g, "").trim() || "theme"}.jarvis-theme.json`;
  // The WebView has no downloads: on the phone the file goes out through Android's share
  // sheet (save it to Files, send it to yourself), as an artifact does.
  if (IS_MOBILE) return artifactAction("share", name, json);
  const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Customize({ screen, onClose, onPatch, onReplayIntro }) {
  const [s, live] = useLivePatch(screen, onPatch);
  const [error, setError] = useState("");
  const [page, setPage] = useState("menu");
  const bodyRef = useRef(null);
  const picture = useRef(null);
  const themeFile = useRef(null);
  const panels = s.panels || {};
  const accent = (s.accent || "#00e5ff").toLowerCase();
  const background = s.background || DEFAULT_LOOK.background;
  const saved = s.presets || [];
  const column = [
    ...(s.order?.left ?? ["system", "power", "agenda"]),
    ...(s.order?.right ?? ["weather", "network", "terminal"]),
  ];
  const isOn = (look) =>
    Object.keys(look).every((k) => k === "name" || k === "rgb" || s[k] === look[k]);

  const choosePicture = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      onPatch({ background: "image", image: await shrinkImage(file) });
      setError("");
    } catch {
      setError("Impossible d’ouvrir cette image — essaie un JPEG ou un PNG.");
    }
  };
  const importTheme = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const t = JSON.parse(await file.text());
      if (!t || typeof t !== "object" || !LOOK_KEYS.some((k) => k in t))
        throw new Error("pas un thème");
      onPatch({
        import_preset: { ...t, name: t.name || file.name.replace(/(\.jarvis-theme)?\.json$/i, "") },
      });
      setError("");
    } catch {
      setError("Ce fichier n’est pas un thème JARVIS.");
    }
  };

  const shown = (key) => panelShown(panels, key);
  const presetName =
    BUILT_IN.find((p) => isOn(p.look))?.label ?? saved.find((p) => isOn(p))?.name ?? "Custom";
  const bgLabel =
    background === "image"
      ? "Picture"
      : (BACKGROUNDS.find((b) => b.id === background)?.label ?? background);
  const shortcuts = cleanTopBar(s.topBar).buttons.length;
  const current = PAGES.find((p) => p.id === page);
  const open = (id) => {
    setError("");
    setPage(id);
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  };
  const back = () => open("menu");

  return (
    <Sheet
      open
      title="Apparence"
      onClose={onClose}
      onBack={current ? back : undefined}
      backLabel={current?.title}
      className="sp--cz"
      bodyRef={bodyRef}
      footer={
        <div className="cz-foot">
          {current ? (
            <span />
          ) : (
            <ConfirmButton
              confirmLabel="Reset everything?"
              onConfirm={() => onPatch({ reset: true })}
              title="Retour au look et à la disposition par défaut (tes thèmes enregistrés sont conservés)"
            >
              Rétablir les valeurs par défaut
            </ConfirmButton>
          )}
          <button type="button" className="btn btn--primary" onClick={onClose}>
            Terminé
          </button>
        </div>
      }
    >
      <div className="cz-body">
        {!current && (
          <>
            <p className="cz-note cz-lede">
              Les changements s’appliquent en direct. Tu peux aussi simplement le dire à JARVIS — « mets l’écran en ambre » ou « passe en mode Iron Man ».
            </p>
            <MenuGroup label="Apparence">
              <MenuRow
                icon="palette"
                title="Thème"
                value={presetName}
                onClick={() => open("theme")}
              />
              <MenuRow
                icon="sparkle"
                title="Couleurs et style"
                value={<span className="cz-dot" style={{ "--sw": accent }} aria-hidden />}
                onClick={() => open("style")}
              />
              <MenuRow
                icon="image"
                title="Arrière-plan"
                value={bgLabel}
                onClick={() => open("background")}
              />
            </MenuGroup>
            <MenuGroup label="Disposition">
              <MenuRow
                icon="layout"
                title="Cartes d’accueil"
                value={`${column.filter(shown).length} of ${column.length} shown`}
                onClick={() => open("cards")}
              />
              {IS_MOBILE && (
                <MenuRow
                  icon="menu"
                  title="Barre de raccourcis"
                  value={`${shortcuts} shortcut${shortcuts === 1 ? "" : "s"}`}
                  onClick={() => open("bar")}
                />
              )}
            </MenuGroup>
            {IS_MOBILE && (
              <MenuGroup label="Compagnon">
                <BlipRow onClick={() => open("blip")} />
              </MenuGroup>
            )}
          </>
        )}
        {error && (
          <div className="cz-err" role="alert">
            {error}
          </div>
        )}
        {page === "theme" && (
          <>
            <section className="cz-sec">
              <p className="cz-note">
                Pars d’un thème, change ce que tu veux ci-dessous, puis enregistre-le comme le tien.
              </p>
              <div className="cz-presets">
                {BUILT_IN.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={`cz-preset${isOn(p.look) ? " is-on" : ""}`}
                    onClick={() => onPatch({ style: p.id })}
                  >
                    {p.label}
                  </button>
                ))}
                {saved.map((p) => (
                  <span
                    key={p.name}
                    className={`cz-preset cz-preset--mine${isOn(p) ? " is-on" : ""}`}
                  >
                    <button
                      type="button"
                      className="cz-preset-name"
                      onClick={() => onPatch({ preset: p.name })}
                      style={{ "--sw": p.accent }}
                    >
                      {p.name}
                    </button>
                    <button
                      type="button"
                      className="cz-preset-act"
                      onClick={() => saveThemeFile(p)}
                      aria-label={IS_MOBILE ? `Partager ${p.name} sous forme de fichier` : `Enregistrer ${p.name} dans un fichier`}
                    >
                      <Icon name={IS_MOBILE ? "share" : "download"} size={13} />
                    </button>
                    <ConfirmButton
                      className="cz-preset-act"
                      confirmLabel="Delete?"
                      title={`Supprimer ${p.name}`}
                      onConfirm={() => onPatch({ delete_preset: p.name })}
                    >
                      <Icon name="trash" size={13} />
                    </ConfirmButton>
                  </span>
                ))}
              </div>
              <div className="cz-preset-bar">
                <AddField
                  placeholder="Donne un nom à ce look pour l’enregistrer"
                  button="Save"
                  mono={false}
                  label="Nom du thème"
                  onAdd={(name) => onPatch({ save_preset: name })}
                />
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => themeFile.current?.click()}
                >
                  <Icon name="upload" size={14} />
                  Importer…
                </button>
                <input
                  ref={themeFile}
                  type="file"
                  // A theme shared from the phone travels as text/plain (ArtifactViewer.share), and
                  // the file it was saved as can keep that type: let it be picked.
                  accept=".json,application/json,text/plain"
                  hidden
                  onChange={importTheme}
                />
              </div>
            </section>
          </>
        )}
        {page === "style" && (
          <>
            <section className="cz-sec">
              <h3>Couleurs</h3>
              <div className="cz-colors">
                <div className="cz-swatches" role="radiogroup" aria-label="Couleur d’accent">
                  {SWATCHES.map((name) => {
                    const [a, a2] = THEMES[name];
                    const on = accent === a;
                    return (
                      <button
                        key={name}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        aria-label={name}
                        className={`cz-swatch ${on ? "cz-swatch--on" : ""}`}
                        style={{ "--sw": a }}
                        onClick={() => onPatch({ accent: a, accent2: a2 })}
                      >
                        {on && <Icon name="check" size={14} strokeWidth={2.4} />}
                      </button>
                    );
                  })}
                </div>
                <span className="cz-picks">
                  <label className="cz-pick">
                    <input
                      type="color"
                      value={accent}
                      onChange={(e) => live({ accent: e.target.value })}
                    />
                    Principal
                  </label>
                  <label className="cz-pick">
                    <input
                      type="color"
                      value={(s.accent2 || "#6fe9ff").toLowerCase()}
                      onChange={(e) => live({ accent2: e.target.value })}
                    />
                    Secondaire
                  </label>
                </span>
              </div>
            </section>

            <section className="cz-sec">
              <h3>Style</h3>
              <div className="cz-look">
                {CHOICES.map((c) => (
                  <div key={c.key} className="cz-look-row">
                    <span className="cz-look-l">{c.label}</span>
                    <Seg
                      label={c.label}
                      value={s[c.key]}
                      options={c.options}
                      onPick={(v) => onPatch({ [c.key]: v })}
                    />
                  </div>
                ))}
                {[
                  ["corners", "Coins", 24, "px"],
                  ["glow", "Lueur", 100, "%"],
                ].map(([k, label, max, unit]) => (
                  <label key={k} className="cz-look-row">
                    <span className="cz-look-l">{label}</span>
                    <input
                      type="range"
                      className="cz-range"
                      min={0}
                      max={max}
                      value={s[k] ?? 0}
                      onChange={(e) => live({ [k]: Number(e.target.value) })}
                    />
                    <span className="cz-look-v">
                      {s[k] ?? 0}
                      {unit}
                    </span>
                  </label>
                ))}
              </div>
            </section>
          </>
        )}
        {page === "background" && (
          <>
            <section className="cz-sec">
              <h3>Arrière-plan</h3>
              <div className="cz-bgs" role="radiogroup" aria-label="Arrière-plan">
                {BACKGROUNDS.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    role="radio"
                    aria-checked={background === bg.id}
                    className={`cz-bg ${background === bg.id ? "is-on" : ""}`}
                    onClick={() => onPatch({ background: bg.id })}
                  >
                    <span className={`cz-bg-prev cz-bg-prev--${bg.id}`} aria-hidden />
                    <span className="cz-bg-l">{bg.label}</span>
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={background === "image"}
                  className={`cz-bg ${background === "image" ? "is-on" : ""}`}
                  onClick={() =>
                    s.image ? onPatch({ background: "image" }) : picture.current?.click()
                  }
                >
                  <span
                    className="cz-bg-prev cz-bg-prev--image"
                    aria-hidden
                    style={s.image ? { backgroundImage: `url("${s.image}")` } : undefined}
                  >
                    {!s.image && <Icon name="image" size={18} />}
                  </span>
                  <span className="cz-bg-l">Image</span>
                </button>
              </div>
              {background === "image" && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => picture.current?.click()}
                >
                  <Icon name="image" size={13} />
                  Choisir une autre image…
                </button>
              )}
              <input ref={picture} type="file" accept="image/*" hidden onChange={choosePicture} />
            </section>
          </>
        )}
        {page === "cards" && (
          <>
            <section className="cz-sec">
              <h3>Densité</h3>
              <Seg
                label="Densité"
                value={s.density || "normal"}
                onPick={(v) => onPatch({ density: v })}
                options={DENSITIES}
              />
            </section>

            <section className="cz-sec">
              <h3>Cartes</h3>
              <p className="cz-note">
                Affiche ou masque chaque carte, et monte-la ou descends-la.
                {IS_MOBILE ? " Les cartes Statut et Routines restent toujours en haut." : ""}
              </p>
              <div className="cz-railcol">
                {column.map((key, i) => {
                  const visible = panelShown(panels, key);
                  const name = PANEL_LABELS[key] || key;
                  const move = (delta) => onPatch({ order: moveInColumn(s.order, key, delta) });
                  return (
                    <div key={key} className={`cz-panel-row ${visible ? "" : "is-hidden"}`}>
                      <Switch
                        checked={visible}
                        label={`Afficher ${name}`}
                        onChange={(on) => onPatch({ panels: { [key]: on } })}
                      />
                      <span className="cz-panel-name">{name}</span>
                      <button
                        type="button"
                        className="cz-move"
                        disabled={i === 0}
                        aria-label={`Monter ${name}`}
                        onClick={() => move(-1)}
                      >
                        <Icon name="chevUp" size={17} />
                      </button>
                      <button
                        type="button"
                        className="cz-move"
                        disabled={i === column.length - 1}
                        aria-label={`Descendre ${name}`}
                        onClick={() => move(1)}
                      >
                        <Icon name="chevDown" size={17} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
        {page === "bar" && IS_MOBILE && (
          <TopBarEditor
            value={s.topBar}
            showHeading={false}
            onChange={(topBar) => onPatch({ topBar })}
            onReplayIntro={onReplayIntro}
          />
        )}
        {page === "blip" && IS_MOBILE && <BlipPage />}
      </div>
    </Sheet>
  );
}

/* The menu: one row per page, each with what it's set to now. */
function MenuGroup({ label, children }) {
  return (
    <div className="cz-menu-block">
      <div className="sp-nav-label">{label}</div>
      <div className="sp-nav-group">{children}</div>
    </div>
  );
}

function MenuRow({ icon, title, value, onClick, lead }) {
  return (
    <button type="button" className="sp-nav-row cz-menu-row" onClick={onClick}>
      {lead ?? <Icon name={icon} size={18} className="sp-nav-ico" />}
      <span className="sp-nav-title">{title}</span>
      {value != null && <span className="cz-menu-v">{value}</span>}
      <Icon name="chevronRight" size={16} className="sp-nav-chev" />
    </button>
  );
}

/* Blip's row in the menu: Blip itself as the icon, and whether it's showing. */
function BlipRow({ onClick }) {
  const on = usePetEnabled();
  const pet = usePetIdentity();
  return (
    <MenuRow
      lead={
        <Blip identity={pet} size={24} mood={on ? "idle" : "sleepy"} className="cz-menu-blip" />
      }
      title={pet.name}
      value={on ? "On home screen" : "Hidden"}
      onClick={onClick}
    />
  );
}

const PERSONALITY = {
  curious: "Curieux — regarde partout et scanne tout",
  sleepy: "Somnolent — bâille beaucoup et s’endort tôt",
  zippy: "Vif — ne tient pas en place, tourne et saute",
  cheerful: "Joyeux — te fait coucou et fait des bips",
};
const ACCESSORY = {
  none: "Nothing",
  scarf: "Une écharpe",
  headset: "Un casque audio",
  bowtie: "Un nœud papillon",
  cap: "Une casquette",
  monocle: "Un monocle",
  santa: "Un bonnet de Père Noël (pour les fêtes)",
  party: "Un chapeau de fête (pour le Nouvel An)",
  witch: "Un chapeau de sorcière (pour Halloween)",
  heart: "Un cœur (pour la Saint-Valentin)",
};
const MOODS = [
  ["listening", "Listening", "pendant que tu parles"],
  ["thinking", "Thinking", "en train de préparer une réponse"],
  ["working", "Working", "en train de faire une tâche"],
  ["proud", "Proud", "seulement quand ça a vraiment marché"],
  ["concerned", "Concerned", "something failed"],
  ["unsure", "Unsure", "pas sûr que ça ait marché"],
  ["worried", "Worried", "you're offline"],
  ["sleepy", "Sleepy", "laissé seul un moment"],
];
const cap = (word) => word.charAt(0).toUpperCase() + word.slice(1);

/* Blip's own page: meet it, switch it on or off, and learn what its faces mean.
   Each install draws its own (src/pet/); nothing here is ever sent anywhere. */
function BlipPage() {
  const on = usePetEnabled();
  const live = usePet({});
  const pet = live.identity;
  const facts = [
    ["Personality", PERSONALITY[pet.personality] ?? cap(pet.personality)],
    ["Shell", pet.shiny ? "Prisme — le rare, tout brillant (1 chance sur 256)" : cap(pet.shell)],
    ["Antenna", cap(pet.antenna)],
    ["Wearing", ACCESSORY[pet.accessory] ?? cap(pet.accessory)],
  ];
  return (
    <>
      <section className="cz-sec cz-blip-hero">
        <Blip
          identity={pet}
          mood={live.mood}
          act={live.act}
          size={96}
          onTap={live.onTap}
          onHold={live.onHold}
        />
        <div className="cz-blip-name">{pet.name}</div>
        <p className="cz-note">Touche pour dire bonjour, maintiens pour caresser.</p>
      </section>

      <section className="cz-sec">
        <div className={`cz-panel-row cz-pet-row ${on ? "" : "is-hidden"}`}>
          <span className="cz-panel-name">Afficher sur l’écran d’accueil</span>
          <Switch checked={on} label={`Afficher ${pet.name}`} onChange={setPetEnabled} />
        </div>
        <p className="cz-note cz-note--after">
          {pet.name} se place sur la barre, et te salue aussi pendant le démarrage de JARVIS. Désactivé, il disparaît partout.
        </p>
      </section>

      <section className="cz-sec">
        <h3>À propos de la tienne</h3>
        <dl className="cz-facts">
          {facts.map(([k, v]) => (
            <div key={k} className="cz-fact">
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="cz-note cz-note--after">
          Chaque téléphone a le sien, et il ne quitte jamais celui-ci.
        </p>
      </section>

      <section className="cz-sec">
        <h3>Ce que signifient ses expressions</h3>
        <p className="cz-note">
          {pet.name} suit ce que fait JARVIS, et n’est content que lorsque quelque chose a vraiment marché.
        </p>
        <ul className="cz-moods">
          {MOODS.map(([mood, label, when]) => (
            <li key={mood} className="cz-mood">
              <Blip identity={pet} mood={mood} size={44} />
              <span className="cz-mood-l">{label}</span>
              <span className="cz-mood-w">{when}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
