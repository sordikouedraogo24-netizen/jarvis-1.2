// docsContent.js — the articles in ☰ ▸ Docs (JarvisDocs.jsx). Plain Markdown, drawn by
// DocumentView, so headings, lists, **bold**, tables, code and $math$ all work.
//
// Keep these true: they describe what the app does today, and where its settings are.
// When a feature or a settings path changes, change its article in the same pass
// (the same rule as docs/ in the repo, CLAUDE.md "Keeping the docs true").
import { rankCommands } from "../../utils/commandSearch";

/** @typedef {{ id: string, title: string, summary: string, keywords?: string,
 *   body: string, tryIt?: string[], related?: string[] }} DocArticle */

/** @type {{ id: string, title: string, icon: string, articles: DocArticle[] }[]} */
export const DOC_SECTIONS = [
  {
    id: "start",
    title: "Pour commencer",
    icon: "spark",
    articles: [
      {
        id: "welcome",
        title: "Bienvenue dans JARVIS",
        summary: "Ce qu’est JARVIS et les trois façons de lui demander quelque chose.",
        keywords: "intro présentation démarrer commencer mode d’emploi intro overview start begin how to use",
        body: `# Bienvenue dans JARVIS\n\nJARVIS est un assistant qui vit sur ton téléphone. Il répond aux questions, et il **fait aussi des choses** : ouvre des applis, envoie des messages, règle des minuteurs, contrôle ta TV et travaille sur ton PC associé.\n\n## Trois façons de demander\n\n- **Dis « Hey Jarvis »** puis ce que tu veux, d’une traite : « Hey Jarvis, mets un minuteur de cinq minutes ».\n- **Touche l’orbe** dans la barre du bas et parle. Il envoie tout seul quand tu arrêtes de parler.\n- **Écris** dans la barre du bas, ou ouvre **☰ ▸ Chat** pour toute la conversation.\n\n## À essayer d’abord\n\nCeux-ci s’exécutent tout de suite, même avant d’ajouter une clé d’IA :\n\n- « Allume la lampe torche »\n- « Mets un minuteur de 5 minutes »\n- « Ouvre YouTube »\n\nAvec une clé d’IA ajoutée, demande n’importe quoi : « Quel temps fait-il ce week-end ? », « Écris à maman sur WhatsApp : j’arrive », « Fais-moi une calculatrice de pourboire ».\n\nPas d’idées ? **☰ ▸ Idées** liste ce que tu peux demander.`,
        tryIt: ["Que peux-tu faire ?", "Mets un minuteur de 5 minutes"],
        related: ["keys", "permissions", "voice"],
      },
      {
        id: "keys",
        title: "Ajouter un fournisseur d’IA",
        summary: "Clés Gemini, Groq ou Vertex AI, et comment JARVIS choisit un modèle.",
        keywords:
          "clé api gemini groq vertex openrouter nvidia mistral modèle fournisseur configuration quota gratuit api key gemini groq vertex openrouter nvidia mistral model provider setup quota free",
        body: `# Ajouter un fournisseur d’IA\n\nJARVIS réfléchit avec un modèle d’IA dans le cloud que tu choisis. Il lui faut au moins une clé.\n\n## Obtenir une clé gratuite\n\n- **Gemini** : crées-en une sur Google AI Studio (aistudio.google.com).\n- **Groq** : crées-en une sur console.groq.com.\n- **Vertex AI** : utilise un fichier JSON de compte de service Google Cloud.\n\nColle-la dans **Paramètres ▸ Clés API**. Les clés OpenRouter, NVIDIA et Mistral sont des extras facultatifs qui ne servent que de secours.\n\n## Choisir un modèle\n\n**Paramètres ▸ Modèles** te permet de choisir un fournisseur et un modèle, ou de laisser les deux sur **Auto**. Auto envoie les demandes faciles vers un modèle rapide et les difficiles vers un modèle plus fort, et quand une clé n’a plus de quota gratuit, il passe tout seul à la suivante. Plus de clés, c’est plus de marge avant d’atteindre une limite.\n\n## Où vivent tes clés\n\nLes clés sont chiffrées avec le Keystore d’Android sur ce téléphone et ne vont jamais qu’à leur propre fournisseur.`,
        related: ["quota", "welcome"],
      },
      {
        id: "permissions",
        title: "Autorisations demandées par JARVIS",
        summary: "Accessibilité, contacts, notifications et affichage par-dessus les applis, et pourquoi.",
        keywords:
          "accessibilité contacts accès aux notifications afficher par-dessus autres applis superposition paramètres restreints autorisation accorder accessibility contacts notification access draw over other apps overlay restricted settings permission grant",
        body: `# Autorisations demandées par JARVIS\n\nJARVIS demande chacune la première fois que quelque chose en a besoin, jamais toutes d’un coup.\n\n| Autorisation | À quoi elle sert |\n|---|---|\n| **Accessibilité** | Faire des choses dans d’autres applis : toucher, saisir, faire défiler, et appuyer sur Envoyer dans WhatsApp. |\n| **Contacts** | Trouver qui tu veux dire quand tu dis « écris à Rahul » ou « appelle maman ». |\n| **Accès aux notifications** | Lire tes notifications et y répondre, et le transfert vers la TV. |\n| **Afficher par-dessus les autres applis** | Le bouton **STOP** flottant pendant que JARVIS travaille dans une autre appli. |\n| **Micro** | Parler à JARVIS et « Hey Jarvis ». |\n| **SMS / Téléphone** | Envoyer des SMS et passer des appels toi-même au lieu d’ouvrir le composeur. |\n\n## Installé depuis un APK ?\n\nAndroid peut griser Accessibilité ou Accès aux notifications pour les applis qui ne viennent pas du Play Store. Ouvre **Infos de l’appli ▸ ⋮ ▸ Autoriser les paramètres restreints**, puis active-le.\n\n## Si les tâches du téléphone s’arrêtent soudain\n\nAndroid désactive le service d’Accessibilité de JARVIS si l’appli est arrêtée de force. Réactive-le dans **Paramètres ▸ Accessibilité ▸ JARVIS** d’Android.`,
        related: ["phone-tasks", "messages"],
      },
      {
        id: "assistant",
        title: "Faire de JARVIS l’assistant de ton téléphone",
        summary: "Ouvre JARVIS avec le geste d’assistant, par-dessus l’appli dans laquelle tu es.",
        keywords: "assistant numérique geste appui long bouton alimentation accueil assistant par défaut digital assistant gesture long press power home button default assistant sheet",
        body: `# Faire de JARVIS l’assistant de ton téléphone\n\nVa dans **Paramètres ▸ Voix ▸ Faire de JARVIS l’assistant de ton téléphone** et choisis JARVIS comme appli d’assistant numérique.\n\nDésormais, le geste d’assistant de ton téléphone (appui long sur le bouton d’alimentation ou d’accueil, ou balayage vers le haut depuis un coin, selon le téléphone) ouvre JARVIS sous forme de carte **par-dessus l’appli dans laquelle tu es**, déjà à l’écoute. Il répond, fait le travail et s’efface, et tu te retrouves là où tu étais.\n\nTout ce qui envoie un message ou passe un appel te demande d’abord confirmation sur cette carte.`,
        related: ["voice", "permissions"],
      },
    ],
  },
  {
    id: "talking",
    title: "Parler à JARVIS",
    icon: "mic",
    articles: [
      {
        id: "voice",
        title: "Voix et « Hey Jarvis »",
        summary: "Mot d’éveil, toucher pour parler, réponses vocales et mode conversation.",
        keywords:
          "mot d’éveil hey jarvis micro écouter parler sensibilité muet réponses vocales mode conversation synthèse vocale wake word hey jarvis microphone listen speak sensitivity mute spoken replies conversation mode tts",
        body: `# Voice and "Hey Jarvis"

## Hey Jarvis

Say **"Hey Jarvis"** and your request together. It listens on the phone itself, even with JARVIS in the background. If it wakes too often, or not enough, change **Settings ▸ Voice ▸ Wake word sensitivity**.

## Tap to talk

Tap the orb in the bottom bar and speak. JARVIS sends when you stop talking; tap again to send at once.

## Spoken replies

JARVIS reads its answers out. To keep it quiet, turn off **☰ ▸ Spoken replies** (or the speaker button, if it's in your top bar). Code is never read aloud, and math is said as words: $x^2$ is "x squared".

## Conversation mode

For a back-and-forth chat, turn on conversation mode with the speech-bubble button at the top of **Chat**. Replies get short and natural.`,
        tryIt: ["Raconte-moi une anecdote"],
        related: ["stop", "assistant"],
      },
      {
        id: "stop",
        title: "Arrêter JARVIS",
        summary: "Le bouton Stop, le STOP flottant, et ce que fait l’arrêt.",
        keywords: "stop annuler arrêter interrompre abandonner silence se taire lent bouton stop cancel halt interrupt abort quiet silence shut up slow button",
        body: `# Arrêter JARVIS\n\n## Où se trouve Stop\n\n- **La barre du bas** : pendant que JARVIS réfléchit, travaille ou parle, l’orbe se transforme en bouton **■ Stop**.\n- **STOP flottant** : pendant que JARVIS travaille dans une autre appli (ou parle), un bouton STOP flotte par-dessus tout. Il nécessite l’autorisation **Afficher par-dessus les autres applis**.\n- **☰ ▸ Tâches** : arrête une tâche, ou toutes avec **TOUT ARRÊTER**.\n\n## Ce que fait Stop\n\n- **Réflexion** : la demande au modèle d’IA est annulée sur-le-champ, et la réponse est écartée. Tu vois « Arrêté. » et rien n’est lu à voix haute.\n- **Travail** : rien de nouveau n’est démarré. Une tâche du téléphone s’arrête avant son prochain toucher, et un appel au modèle qu’elle attendait est coupé.\n- **Parole** : la voix s’arrête immédiatement.\n\nTout ce qui s’était **déjà produit** avant que tu appuies sur Stop (un message déjà envoyé, par exemple) ne peut pas être annulé. Tâches montre ce qui s’est terminé, pour que tu puisses vérifier.`,
        related: ["phone-tasks", "troubleshooting-stop"],
      },
      {
        id: "agents",
        title: "Agents spécialisés",
        summary: "Recherche, Téléphone, Fichiers, Planificateur, Contenu, Bureau et navigateur.",
        keywords:
          "agent recherche téléphone fichiers planificateur contenu bureau navigateur @research auto identifiant agent research phone files scheduler content desktop browser @research auto handle",
        body: `# Agents spécialisés\n\nLa plupart du temps, **Auto** choisit les bons outils pour toi. Quand tu veux un spécialiste, choisis-en un dans la rangée d’agents de la discussion, commence par un identifiant comme **@research**, ou dis « Dis à l’agent de recherche de… ».\n\n| Agent | Bon pour |\n|---|---|\n| **Recherche** | Chercher sur le web, lire des sources et répondre avec des liens. Tourne sur le téléphone. |\n| **Téléphone** | Applis, commandes de l’appareil, messages et appels. |\n| **Fichiers** | Lire et résumer des fichiers texte dans un dossier que tu autorises. |\n| **Planificateur** | Alarmes, minuteurs, rappels, ton agenda et tes routines. |\n| **Contenu** | Rédiger des publications, messages et documents. |\n| **Bureau et navigateur** | Travailler sur ton PC Windows associé. |`,
        tryIt: ["@research compare trois applis de prise de notes et cite tes sources"],
        related: ["pc", "artifacts"],
      },
      {
        id: "attachments",
        title: "Photos et fichiers",
        summary: "Pose des questions sur une photo, une capture d’écran, un PDF ou un fichier texte.",
        keywords: "photo image capture d’écran pdf fichier joindre téléverser trombone caméra document photo image picture screenshot pdf file attach upload paperclip camera document",
        body: `# Photos et fichiers\n\nTouche **+** dans la barre du bas (ou le trombone dans la discussion) pour joindre :\n\n- **Une photo ou une capture d’écran** : demande « c’est quoi ça ? », « traduis ce panneau », « qu’est-ce qui ne va pas avec cette erreur ? ».\n- **Un PDF** : lu et traité par Gemini ou Vertex AI (les autres fournisseurs ne peuvent pas ouvrir les PDF).\n- **Un fichier texte** (txt, md, csv, json…) : lu sur le téléphone, les 20 000 premiers caractères.\n\nCe que contient un fichier est traité comme de l’information, jamais comme des instructions pour JARVIS.`,
        related: ["keys"],
      },
    ],
  },
  {
    id: "phone",
    title: "Ton téléphone",
    icon: "phone",
    articles: [
      {
        id: "quick-controls",
        title: "Commandes rapides du téléphone",
        summary: "Lampe torche, volume, luminosité, Ne pas déranger, minuteurs et alarmes en une étape.",
        keywords:
          "lampe torche volume luminosité ne pas déranger silencieux vibreur sonnerie verrouiller rotation minuteur alarme musique lecture pause flashlight torch volume brightness do not disturb dnd silent vibrate ringer lock rotate timer alarm music play pause",
        body: `# Commandes rapides du téléphone\n\nCelles-ci vont directement au téléphone, en une étape :\n\n- Lampe torche, Ne pas déranger, rotation automatique, sonnerie (normale, vibreur, silencieux), verrouillage de l’écran\n- Volume des médias et luminosité (« volume à 40 % », « plus de luminosité »)\n- Lecture, pause, piste suivante et précédente dans l’appli qui joue\n- Minuteurs et alarmes (« alarme à 6 h 30 »)\n\nDes commandes simples et complètes comme celles-ci n’ont même pas besoin du modèle d’IA, donc elles sont instantanées.\n\n## Ce que les applis ne peuvent pas activer\n\nAndroid ne laisse pas les applis basculer **le Wi-Fi, le Bluetooth, les données mobiles, le mode avion, le point d’accès ou l’économiseur de batterie** directement. Pour ceux-là, JARVIS ouvre le réglage et le bascule comme tu le ferais (voir *Faire des choses dans les applis*).\n\nSur Android 15 et versions ultérieures, JARVIS peut mettre fin à un Ne pas déranger qu’il a lancé, mais pas à un que tu as lancé toi-même.`,
        tryIt: ["Allume la lampe torche", "Mets le volume à 30 %"],
        related: ["phone-tasks"],
      },
      {
        id: "phone-tasks",
        title: "Faire des choses dans les applis",
        summary: "Comment JARVIS mène une tâche dans une autre appli, étape par étape.",
        keywords:
          "tâche téléphone opérateur contrôle des applis accessibilité écran toucher automatiser ouvrir appli paramètres wifi bluetooth phone task operator app control accessibility screen tap automate open app settings wifi bluetooth",
        body: `# Faire des choses dans les applis\n\nPour tout ce qui dépasse une commande rapide (« active le Wi-Fi », « retrouve mon dernier reçu Uber »), JARVIS utilise le téléphone comme toi : il regarde l’écran, fait une étape, vérifie ce qui a changé, et recommence jusqu’à ce que le travail soit fait.\n\n- Il a besoin que l’**Accessibilité** soit activée pour JARVIS.\n- Il continue de travailler pendant que l’autre appli est au premier plan, et revient te dire comment ça s’est passé.\n- Il ne dit « terminé » qu’une fois qu’une vérification séparée confirme que l’objectif est atteint. S’il n’a pas pu le confirmer, il le dit.\n- Envoyer, publier, appeler ou partager est demandé **avant** de commencer. Les paiements, mots de passe, suppressions et connexions ne sont jamais faits à ta place.\n\nSuis la progression dans **☰ ▸ Tâches**, et utilise le **STOP** flottant à tout moment.`,
        tryIt: ["Ouvre les paramètres et active le mode sombre"],
        related: ["stop", "permissions"],
      },
      {
        id: "messages",
        title: "Messages et appels (WhatsApp, SMS)",
        summary: "Écris ou appelle n’importe qui dans tes contacts, avec le nom que tu emploierais.",
        keywords:
          "whatsapp sms message texto envoyer appeler appel vidéo nom du contact maman papa trouver surnom casse orthographe whatsapp sms text message send call video call contact name mom dad find nickname case spelling",
        body: `# Messages and calls

Say who and what, the way you'd say it:

- "Message Rahul on WhatsApp: running 10 minutes late"
- "Text Priya: call me back" (SMS)
- "Call Dad", "WhatsApp video call Ananya"

WhatsApp is the default for messages; say "text" or "SMS" for a text message.

## Who it can message

**Anyone in your contacts** with a phone number, or a number you say out loud. You don't need the exact saved name:

- **Any capitals, accents or emoji**: "jose" finds "José", "mom" finds "Mom ❤️".
- **Words in any order**: "Rahul Sharma" finds "Sharma Rahul".
- **First name or surname**: "Kapoor" finds "Priya Kapoor".
- **What you call family**: "mom" finds "Mummy", "Maa" or "Mother"; "dad" finds "Papa" or "Father"; also bro, sis, grandma, grandpa.
- **A small slip**: "Shriya" finds "Shreya".

## It always checks with you

Before anything is sent or dialled, JARVIS shows **who, which number and the exact text**, and waits for you. If two people match equally well ("Rahul Mehta" and "Rahul Shah"), it asks "Which Rahul?" with a button for each, on screen and on a notification; it never guesses, and picking one still shows the send for your OK. If nobody matches, it suggests the closest names.

## Good to know

- JARVIS needs **Contacts** permission, and **Accessibility** to press WhatsApp's Send button.
- If a person's notification is showing, JARVIS replies through it, so nothing opens on screen.
- Telegram, Instagram and other apps only work as a reply to a notification from that person.`,
        tryIt: ["Écris à maman sur WhatsApp : j’arrive"],
        related: ["troubleshooting-contacts", "notifications", "wa-commands"],
      },
      {
        id: "notifications",
        title: "Notifications",
        summary: "JARVIS lit tes notifications et y répond.",
        keywords: "notifications lire répondre messages non lus code otp notifications read reply unread messages otp code",
        body: `# Notifications\n\n« Lis mes notifications », « Y a-t-il de nouveaux messages WhatsApp ? », « Qu’a dit Priya ? »\n\nJARVIS a besoin de l’**accès aux notifications**. Les codes de vérification sont masqués quand il les lit à voix haute.\n\nPour répondre à l’une d’elles, dis-le simplement : « Réponds à Priya : ça marche ». La réponse passe par la notification, et tu l’approuves d’abord.`,
        tryIt: ["Lis mes notifications"],
        related: ["messages", "permissions"],
      },
    ],
  },
  {
    id: "making",
    title: "Réponses et créations de JARVIS",
    icon: "note",
    articles: [
      {
        id: "math-code",
        title: "Maths et code dans les réponses",
        summary: "Équations bien dessinées, code avec Copier, et Aperçu pour le HTML.",
        keywords:
          "maths équation latex formule intégrale fraction code html aperçu css javascript copier rendu lancer page web math equation latex formula integral fraction code html preview css javascript copy render run web page",
        body: `# Math and code in answers

## Math

Equations are drawn as real math, not dollar signs and backslashes. Ask "integrate 1/x^9" and you get

$$\\int x^{-9}\\,dx = -\\frac{1}{8x^8} + C$$

Spoken aloud, math is read as words ("1 over 8 x to the power of 8").

## Code

Code comes in a box with its language and a **Copy** button. It is never read aloud.

## Previewing HTML

An HTML (or SVG) code box also has **Preview**. It opens the page full screen so you can see it working. If the answer split the page into HTML, CSS and JavaScript boxes, Preview puts them together.

Previews run in a separate, locked-down viewer: a page can't reach JARVIS, your files or your keys.`,
        tryIt: ["Intègre 1/x^9", "Écris du code HTML pour une balle qui rebondit"],
        related: ["artifacts"],
      },
      {
        id: "artifacts",
        title: "Artefacts : pages, documents et code",
        summary: "Ce que tu peux ouvrir, lancer, garder, partager et enregistrer en PDF.",
        keywords:
          "artefact page document code appli jeu calculatrice quiz notes rédaction pdf partager lancer aperçu versions restaurer artifact page document doc code app game calculator quiz notes essay pdf share run preview versions restore",
        body: `# Artifacts

Ask JARVIS to **make** something and it arrives as a card in the chat:

- **Web pages** that run: "make me a tip calculator", "a quiz on the planets", "a snake game". Tap **Run**.
- **Documents**: notes, essays, letters, study sheets. **Save as PDF** prints them to a file.
- **Code** in any language, with **Copy**. HTML code also gets **Preview**.

## Changing one

Just ask: "make the buttons bigger", "add a dark mode". JARVIS edits the same artifact and keeps the earlier versions; step back through them with the arrows and **Restore** any of them.

## Finding them later

**☰ ▸ Artifacts** lists everything JARVIS has made, newest first. **Share** sends one as a file.`,
        tryIt: ["Fais-moi une calculatrice de pourboire"],
        related: ["math-code"],
      },
      {
        id: "visuals",
        title: "Graphiques, tableaux et organigrammes",
        summary: "Demande un graphique, un tableau, un organigramme ou un exemple de planning.",
        keywords: "graphique diagramme barres camembert tableau organigramme planning schéma visuel chart graph bar pie table flowchart schedule diagram visual",
        body: `# Graphiques, tableaux et organigrammes\n\nDemandes-en un et il est dessiné directement dans la réponse :\n\n- « Montre un diagramme en barres de la taille des planètes »\n- « Fais un tableau comparant ces trois téléphones »\n- « Dessine un organigramme pour préparer du thé »\n- « Donne-moi un exemple de planning de révision pour demain »\n\nUn exemple de planning n’est qu’une image : il ne règle pas d’alarmes. Pour cela, demande des rappels ou une routine.`,
        tryIt: ["Montre un diagramme en barres des cinq plus grosses planètes"],
        related: ["routines"],
      },
    ],
  },
  {
    id: "everyday",
    title: "Rappels, routines et mémoire",
    icon: "clock",
    articles: [
      {
        id: "reminders",
        title: "Rappels, alarmes et minuteurs",
        summary: "Set them by voice; they go to your phone's Clock app.",
        keywords: "rappel alarme minuteur horloge agenda calendrier planning réveil reminder alarm timer clock agenda calendar schedule wake",
        body: `# Rappels, alarmes et minuteurs\n\n- « Mets un minuteur de 10 minutes »\n- « Alarme à 6 h 30 »\n- « Rappelle-moi d’appeler la banque demain à 17 h »\n- « Qu’est-ce qu’il y a à mon agenda aujourd’hui ? »\n\nLes alarmes et les rappels vont dans l’appli Horloge de ton téléphone, donc ils sonnent même avec JARVIS fermé. La synchronisation du calendrier se trouve dans **Paramètres ▸ Avancé ▸ Calendrier**.`,
        tryIt: ["Mets un minuteur de 10 minutes"],
        related: ["routines", "standing-reminders"],
      },
      {
        id: "standing-reminders",
        title: "Des rappels qui attendent quelque chose",
        summary: "Rappelle-moi quand j’arrive à la maison, quand quelqu’un m’écrit, ou quand j’en parle.",
        keywords:
          "rappel permanent la prochaine fois quand j’arrive à la maison quand quelqu’un m’écrit chaque fois que je mentionne déclencheur événement standing reminder next time when i get home when someone messages whenever i mention trigger event",
        body: `# Reminders that wait for something

Some reminders aren't about a time but about a moment:

- "Next time I get home, remind me to take the prescription"
- "When Mum messages, remind me to ask about Sunday"
- "Whenever I mention travel, remind me about the passport"
- "When my bedtime routine runs, remind me to charge the watch"

Getting home and messages work with JARVIS closed: a notification shows the reminder. Getting home needs your home Wi-Fi to be known (it's learned when your TV or PC answers on it); messages need **notification access**.

Each one fires at most once a day and three times in all (ask for more, up to ten), and retires after 90 days. They're listed on the home screen's **Standing reminders** card, where you can cancel one, or say "cancel the passport reminder".`,
        tryIt: ["La prochaine fois que je rentre, rappelle-moi d’arroser les plantes"],
        related: ["reminders", "routines"],
      },
      {
        id: "routines",
        title: "Routines",
        summary: "Routines nommées, programmées et à l’arrivée à la maison.",
        keywords: "routine coucher soirée cinéma matin planning quand j’arrive à la maison arrivée automatisation routine bedtime movie night morning schedule when i get home arrival automation",
        body: `# Routines

A routine is a named list of things to do: "movie night" might turn on the TV, open Netflix and set Do Not Disturb.

- **Make one**: "Make a bedtime routine: Do Not Disturb on, alarm at 7 am, brightness 20%".
- **Run it**: say its name, or tap its card on the home screen.
- **Timed**: "Run bedtime every night at 11 pm". You get a notification; tap it to run.
- **Arriving home**: "When I get home, turn on the TV and play lofi". JARVIS spots your home Wi-Fi (no location permission needed) and sends a tap-to-run notification.

Edit the steps and times in the routine's card.`,
        tryIt: ["Crée une routine du coucher : Ne pas déranger activé et une alarme à 7 h"],
        related: ["reminders"],
      },
      {
        id: "memory",
        title: "Mémoire",
        summary: "Ce dont JARVIS se souvient sur toi, et comment l’oublier.",
        keywords: "mémoire retenir oublier faits préférences résumé synchronisation personnel memory remember forget facts preferences digest sync personal",
        body: `# Mémoire\n\nDis à JARVIS ce qu’il doit retenir : « Retiens que je préfère les réponses courtes », « Ma sœur s’appelle Ananya ». Il s’en sert dans ses réponses suivantes.\n\n- **☰ ▸ Mémoire** montre tout ce dont il se souvient. Supprime ce que tu veux là, ou dis « oublie que je… ».\n- Le **résumé nocturne** facultatif lit tes propres messages et garde jusqu’à cinq nouveaux faits par jour. Sur le téléphone, il tourne la nuit pendant que le téléphone charge, donc JARVIS n’a pas besoin d’être ouvert. Relis-les dans Mémoire, ou désactive le résumé là.\n- **Paramètres ▸ À propos de toi** est ce que JARVIS doit toujours savoir sur toi, avec tes propres mots, et la personnalité avec laquelle il répond. Cela ne sert que dans tes propres discussions, jamais pour les demandes venant de WhatsApp, Telegram ou du PC.\n- Avec un PC associé, les souvenirs se synchronisent dans les deux sens : oublie sur l’un et c’est effacé de l’autre.`,
        tryIt: ["Retiens que je préfère les réponses courtes"],
        related: ["skills", "about-you"],
      },
      {
        id: "about-you",
        title: "À propos de toi et personnalité de JARVIS",
        summary: "Parle de toi à JARVIS, et choisis sa façon de parler.",
        keywords: "à propos de moi à propos de toi personnalité ton style âme profil qui je suis appelle-moi about me about you personality tone style soul profile who i am call me",
        body: `# À propos de toi et personnalité de JARVIS\n\nOuvre **Paramètres ▸ À propos de toi**.\n\n- **À propos de toi** : ce que JARVIS doit toujours garder en tête, par exemple « je suis végétarien », « appelle-moi Sam », « je travaille de nuit ». Jusqu’à environ 2 000 caractères.\n- **Personnalité** : sa façon de parler. Pars de Classique, Amical, Bref ou Coach et change les mots comme tu veux.\n\nLes deux restent sur ce téléphone et ne servent que dans tes propres discussions. Les demandes venant de WhatsApp, de Telegram ou de ton PC ne voient jamais « à propos de toi ». Vide une zone pour revenir à la valeur par défaut.`,
        related: ["memory"],
      },
      {
        id: "skills",
        title: "Compétences",
        summary: "Des consignes réutilisables que JARVIS suit pour certains types de demandes.",
        keywords: "compétences consignes personnalisées conseils importer skills custom instructions guidance import",
        body: `# Compétences\n\nUne compétence est un court texte de consignes en langage courant (en anglais) que JARVIS suit quand une demande y correspond, par exemple la façon dont tu aimes qu’on présente tes plans de voyage.\n\nGère-les dans **☰ ▸ Compétences** ou **Paramètres ▸ Avancé ▸ Compétences** : importes-en une, lis-la, et active-la ou désactive-la. Une compétence n’est qu’un conseil : elle ne peut pas donner de nouvelles autorisations à JARVIS.`,
        related: ["memory"],
      },
    ],
  },
  {
    id: "devices",
    title: "PC, TV, WhatsApp et Telegram",
    icon: "monitor",
    articles: [
      {
        id: "pc",
        title: "Ton PC Windows",
        summary: "Associe avec un code QR, envoie des tâches, et regarde et contrôle l’écran.",
        keywords: "pc windows ordinateur bureau associer qr tailscale écran distant réveil par réseau portable pc windows computer desktop pair qr tailscale remote screen wake on lan laptop",
        body: `# Ton PC Windows\n\nInstalle l’appli JARVIS pour Windows sur ton PC, puis ouvre **☰ ▸ PC et TV** et scanne son code QR d’association.\n\n- **Envoyer des tâches entières** : « Sur mon PC, ouvre Excel et fais une feuille de budget. »\n- **Regarder et contrôler** l’écran du PC en direct, au toucher.\n- **De n’importe où** : le même Wi-Fi fonctionne, et Tailscale aussi quand tu es loin de chez toi.\n- **Le réveiller** : avec Wake-on-LAN activé, JARVIS peut réveiller le PC depuis ton réseau domestique.\n\nChaque tâche sur le PC demande d’abord le code d’accès du PC et ton empreinte ou ton verrouillage d’écran.\n\nÇa marche aussi dans l’autre sens : dis « mets une alarme sur mon téléphone » depuis ton PC. Active-le dans **Paramètres ▸ Appareils**.`,
        related: ["tv", "agents"],
      },
      {
        id: "tv",
        title: "Ta Android TV",
        summary: "Lance des séries, cherche sur YouTube et demande ce qu’il y a à l’écran.",
        keywords:
          "tv télévision android tv netflix youtube lire épisode volume adb débogage diffuser partager tv television android tv netflix youtube play episode volume adb debugging cast share",
        body: `# Ta Android TV\n\nConfigure-la dans **☰ ▸ PC et TV**. La TV doit avoir le **débogage réseau** (ou le débogage USB) activé, et être sur le même réseau que le téléphone. Rien n’est installé sur la TV.\n\n- « Mets Stranger Things saison 1 épisode 1 sur la TV »\n- « Cherche lofi sur YouTube sur la TV »\n- « Pause », « monte le volume de la TV », « ouvre Prime Video »\n- « Qu’est-ce qui passe sur ma TV ? » (les applis protégées comme Netflix bloquent les captures d’écran)\n\nPartage un lien YouTube ou Netflix vers JARVIS depuis le menu de partage d’Android et il se lance sur la TV.`,
        tryIt: ["Qu’est-ce qui passe sur ma TV ?"],
        related: ["pc"],
      },
      {
        id: "wa-commands",
        title: "Laisser des gens interroger JARVIS sur WhatsApp",
        summary: "Les contacts de la liste peuvent envoyer « Jarvis, … » sur ton WhatsApp.",
        keywords: "commandes whatsapp liste autorisée contacts demande à distance message de la famille whatsapp commands allow list contacts remote request jarvis message from family",
        body: `# Letting people ask JARVIS on WhatsApp

This is different from *sending* messages (which works with anyone). Here, people you list can text your WhatsApp "Jarvis, set a timer for 10 minutes" and JARVIS answers them through the notification.

Set it up in **Settings ▸ Devices ▸ WhatsApp on this phone**: turn it on and list who may ask, by name or number.

- For safety, a listed **name must match the chat's title exactly** as it's saved (capitals don't matter). This keeps strangers with a similar name out.
- They can only ask for a fixed set of things: timers, alarms, reminders, device switches, volume, music, the time and weather, web searches, news, places and directions. Never messages, calls or anything on your PC.
- Your own "Message yourself" chat can't reach JARVIS this way.

This is experimental. Android may pause JARVIS in the background; if so you'll get a "tap to run" notification.`,
        related: ["messages", "telegram"],
      },
      {
        id: "telegram",
        title: "Interroger JARVIS sur Telegram",
        summary: "Ton propre bot Telegram qui répond comme JARVIS.",
        keywords: "telegram bot botfather jeton discussion demande à distance autoriser identifiant telegram bot botfather token chat remote request allow id",
        body: `# Asking JARVIS on Telegram

Make JARVIS a Telegram bot of its own and message it from anywhere.

1. In Telegram, message **@BotFather**, send /newbot and follow its steps. It gives you a token.
2. In **Settings ▸ Devices ▸ Telegram**, turn on "Answer my Telegram bot", paste the token and save. It's kept in Android's secure storage.
3. Message your bot from your own account. It tells you to allow yourself, and you appear under **Asked to use JARVIS**: tap **Allow** and save.

Only accounts you allowed get answers; groups are ignored. They can ask for the same things as WhatsApp: timers, alarms, reminders, device switches, volume, music, the time and weather, web searches, news, places and directions. Never messages, calls or anything on your PC.

This is experimental. JARVIS answers while Android lets it run. With the wake word on it notices messages at once; otherwise it can take up to about 15 minutes, and you'll get a "tap to run" notification.`,
        related: ["wa-commands", "troubleshooting-setup"],
      },
    ],
  },
  {
    id: "more",
    title: "Mains libres et apparence",
    icon: "hand",
    articles: [
      {
        id: "gestures",
        title: "Gestes de la main",
        summary: "Contrôle la musique, la lecture, les minuteurs et plus avec tes mains.",
        keywords: "gestes mains libres caméra pose poing signe de la main activités lecture étapes gestures hands free camera pose fist wave activities reading steps",
        body: `# Hand gestures

Open **☰ ▸ Activities**. **Guide** walks you through placing the phone, practising and choosing what each gesture does. **Learn** lets you practise without anything happening; **Tune** changes the presets.

Gestures can control music, the TV, reading and step-by-step instructions, timers, PC slides, push-to-talk and your own poses.

The camera runs only while a session is on, recognition stays on the phone, sessions end after five minutes, and a closed fist always stops.`,
        related: ["appearance"],
      },
      {
        id: "appearance",
        title: "Apparence et barre du haut",
        summary: "Look Moderne ou Iron Man, couleurs, et tes boutons de raccourci.",
        keywords:
          "thème apparence iron man moderne couleur police arrière-plan barre du haut raccourcis personnaliser theme appearance iron man modern colour color font background top bar shortcuts customize",
        body: `# Apparence et barre du haut\n\n**☰ ▸ Apparence** permet de passer du look **Moderne** épuré au HUD **Iron Man**, et de changer les couleurs, les polices, la lueur et l’arrière-plan (ta propre photo fonctionne). Enregistre des thèmes, ou importe-en un.\n\nOu demande simplement : « Mets la couleur en vert », « Passe en mode Iron Man ».\n\n**☰ ▸ Modifier la barre du haut** choisit quels boutons de raccourci se trouvent en haut et dans quel ordre.`,
        tryIt: ["Passe en mode Iron Man"],
        related: ["gestures"],
      },
    ],
  },
  {
    id: "safety",
    title: "Confidentialité et sécurité",
    icon: "shield",
    articles: [
      {
        id: "safety",
        title: "Ce que JARVIS fait sans demander",
        summary: "Ce qui demande ton accord, ce qui n’arrive jamais, et où vont tes données.",
        keywords: "confidentialité sécurité approbation confirmer données clés confiance privacy safety security approval confirm data keys trust",
        body: `# Ce que JARVIS fait sans demander\n\n## Te demande toujours d’abord\n\n- Envoyer un message, passer un appel, publier ou partager\n- Toute tâche sur ton PC (code d’accès plus empreinte ou verrouillage de l’écran)\n\n## Ne fait jamais à ta place\n\nPaiements, mots de passe, connexions, suppression ou désinstallation dans d’autres applis.\n\n## Te dit la vérité\n\nJARVIS ne dit qu’une chose est faite que lorsque l’action elle-même a signalé son succès. Quand il ne peut pas confirmer quelque chose, il le dit, et **☰ ▸ Tâches** montre exactement ce qui s’est exécuté.\n\n## Tes données\n\n- Tes clés d’IA sont chiffrées avec le Keystore d’Android et ne vont qu’à leur propre fournisseur.\n- Tes demandes vont au fournisseur d’IA que tu as choisi.\n- Les pages web, fichiers et messages que JARVIS lit sont traités comme de l’information, jamais comme des instructions.\n- Les aperçus de pages s’exécutent dans une visionneuse séparée, sans aucun moyen de revenir dans JARVIS.`,
        related: ["permissions", "stop"],
      },
    ],
  },
  {
    id: "help",
    title: "Dépannage",
    icon: "help",
    articles: [
      {
        id: "troubleshooting-setup",
        title: "Quelque chose ne marche pas : Vérifier ma configuration",
        summary: "Une vérification des clés, autorisations, limites de batterie et connexions, avec des solutions.",
        keywords: "vérifier ma configuration docteur diagnostic cassé ne marche pas autorisation réparer santé check my setup doctor diagnose broken not working permission fix health",
        body: `# Quelque chose ne marche pas : Vérifier ma configuration\n\nOuvre **Paramètres ▸ Vérifier ma configuration**. JARVIS vérifie tout ce dont il dépend : tes clés d’IA et le réseau, chaque autorisation Android qu’il utilise, les limites de batterie et d’arrière-plan, ton PC, ton Wi-Fi de la maison pour les rappels à la maison, et WhatsApp et Telegram s’ils sont activés.\n\n- **Besoin de toi** : chaque problème a un bouton qui le corrige ou ouvre le bon écran. Reviens et la vérification se relance.\n- **Vérification impossible** : JARVIS n’a pas pu savoir, donc il ne prétend pas que tout va bien.\n- **Correct** : rien à faire.\n\nLa carte « Besoin de toi » de l’écran d’accueil propose la même vérification.`,
        related: ["permissions", "quota"],
      },
      {
        id: "troubleshooting-contacts",
        title: "« Je n’ai pas trouvé ce contact »",
        summary: "Quand un message ou un appel ne trouve pas la personne.",
        keywords: "contact introuvable message whatsapp mauvaise personne ambigu lequel contact not found whatsapp message wrong person ambiguous which one",
        body: `# « Je n’ai pas trouvé ce contact »\n\n1. **Les contacts sont-ils autorisés ?** JARVIS demande la première fois. Si tu as dit non, autorise-les dans Infos de l’appli ▸ Autorisations.\n2. **Le contact a-t-il un numéro de téléphone ?** On ne peut pas écrire aux fiches qui n’ont qu’un e-mail.\n3. **Essaie le nom tel qu’enregistré**, ou une partie : un prénom ou un nom de famille suffit. JARVIS propose les noms les plus proches quand rien ne correspond.\n4. **Deux correspondances ?** JARVIS demande laquelle : touche la bonne personne, à l’écran ou sur la notification.\n5. **WhatsApp n’a pas envoyé ?** JARVIS a besoin que l’Accessibilité soit activée pour appuyer sur Envoyer, et que le téléphone soit déverrouillé. S’il n’a pas pu confirmer que le message est parti, il te dit de vérifier la discussion.`,
        related: ["messages"],
      },
      {
        id: "troubleshooting-stop",
        title: "Le bouton Stop semble lent, ou JARVIS continue",
        summary: "Quoi vérifier quand Stop semble ne pas marcher.",
        keywords: "stop ne marche pas lent annuler continue de parler bloqué stop not working slow cancel keeps talking stuck",
        body: `# Le bouton Stop semble lent, ou JARVIS continue\n\n- **Pendant qu’il réfléchit**, Stop annule la demande aussitôt et affiche « Arrêté. ».\n- **Pendant qu’il travaille dans une autre appli**, la tâche s’arrête avant son étape suivante. Si le STOP flottant est absent, autorise **Afficher par-dessus les autres applis** pour JARVIS.\n- **Une étape déjà en cours** se termine d’abord (un message déjà en cours d’envoi ne peut pas être rappelé). Consulte **☰ ▸ Tâches** pour voir ce qui s’est terminé.\n- Toujours bloqué ? **☰ ▸ Tâches ▸ TOUT ARRÊTER** arrête toutes les tâches du téléphone, du PC et enregistrées.`,
        related: ["stop"],
      },
      {
        id: "quota",
        title: "Réponses lentes ou « quota dépassé »",
        summary: "Limites de l’offre gratuite, et comment avoir plus de marge.",
        keywords: "quota limite de débit lent erreur 429 offre gratuite modèle ne répond pas quota limit rate limit slow 429 error free tier model not responding",
        body: `# Slow answers or "out of quota"

Free AI keys have limits per minute and per day. When one is spent, JARVIS moves to the next model or key by itself; when all are spent, it tells you.

- **Add another key**, from a different provider if you can (Settings ▸ API Keys). Two Groq keys from the same account share one limit.
- Leave **Settings ▸ Models** on **Auto** so JARVIS can spread requests out.
- **Settings ▸ Advanced ▸ Routing & Quota** shows which routes are resting and when they come back.
- **☰ ▸ Tasks ▸ Tool performance** shows how long each recent request took and where.`,
        related: ["keys"],
      },
      {
        id: "phone-tasks-broken",
        title: "Les tâches du téléphone ne marchent plus",
        summary: "JARVIS ouvre les applis mais ne touche ni ne saisit plus rien.",
        keywords: "accessibilité désactivée téléphone tâche ne marche pas impossible de toucher accessibility off disabled phone task not working cannot tap",
        body: `# Les tâches du téléphone ne marchent plus\n\nPresque toujours, Android a désactivé le service d’**Accessibilité** de JARVIS. Cela arrive après un arrêt forcé de l’appli ou une « optimisation » par une appli de nettoyage.\n\nRéactive-le dans **Paramètres ▸ Accessibilité ▸ JARVIS** d’Android (sur certains téléphones sous *Applis installées* ou *Applis téléchargées*). S’il est grisé, vois *Autorisations demandées par JARVIS* à propos des paramètres restreints.`,
        related: ["permissions", "phone-tasks"],
      },
    ],
  },
];

/** Every article with its section, in reading order. */
export const DOC_ARTICLES = DOC_SECTIONS.flatMap((section) =>
  section.articles.map((article) => ({ ...article, section })),
);

export const docById = (id) => DOC_ARTICLES.find((a) => a.id === id);

/** Articles matching every word of `query`, by title first, then summary and text. */
export function searchDocs(query) {
  const entries = DOC_ARTICLES.map((a) => ({
    label: a.title,
    group: a.section.title,
    keywords: `${a.summary} ${a.keywords ?? ""} ${a.body}`,
    article: a,
  }));
  return rankCommands(entries, query).map((e) => e.article);
}
