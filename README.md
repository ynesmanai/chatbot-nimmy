# Nimmy — Oracle de la Forêt Sacrée

Chatbot gaming & code propulsé par l'API Gemini : compagne de jeu et de programmation dans une interface inspirée des RPG/animés (halos astraux, lucioles, spores lumineuses, rendu Markdown), avec un backend Node.js/Express qui garde la clé API côté serveur.

---

## Structure du projet

```
nimmy/
├── .gitignore         # Protège server/.env et ignore node_modules/
├── server/            # Backend Express — seul endroit qui connaît la clé API
│   ├── server.js
│   ├── package.json
│   └── .env.example
└── public/            # Frontend statique servi par le backend
    ├── index.html
    ├── style.css
    ├── app.js
    └── assets/        # bg.jpg, character.jpg, dragon.jpg
```

---

## Lancer en local (pour tester)

1. Ouvre un terminal dans le dossier `server/` :
   ```bash
   cd server
   npm install
   ```
2. Copie `server/.env.example` vers `server/.env` et renseigne ta clé Gemini dans `GEMINI_API_KEY` (si ce n'est pas déjà fait).
3. Démarre le serveur :
   ```bash
   npm start
   ```
4. Ouvre ton navigateur sur **`http://localhost:3000`**.

---

## Sécurité : comment la clé API reste protégée

- `GEMINI_API_KEY` vit uniquement dans `server/.env`, lu par `server.js` côté Node.js.
- Le navigateur n'a jamais accès à la clé : il appelle uniquement `POST /api/chat` sur ton propre serveur.
- `.gitignore` bloque `server/.env` et `node_modules/` pour qu'ils ne soient **jamais** envoyés sur GitHub.

---

## Hébergement en ligne (important pour GitHub)

**GitHub Pages** héberge uniquement des sites statiques (HTML/CSS/JS) et **ne peut pas exécuter le backend Node.js (`server/server.js`)**. Mettre la clé Gemini dans le frontend l'exposerait publiquement.

Pour héberger Nimmy gratuitement tout en gardant la clé sécurisée :
1. Pousse ce dépôt sur GitHub (`https://github.com/ynesmanai/chatbot-nimmy`).
2. Crée un **Web Service** gratuit sur **[Render](https://render.com)** (ou Railway / Fly.io) connecté à ton repo GitHub :
   - **Root Directory** : `server`
   - **Build Command** : `npm install`
   - **Start Command** : `npm start`
   - **Environment Variables** : ajoute `GEMINI_API_KEY` avec ta clé.

---

## Endpoints API

- `GET /api/health` — vérifie que le serveur est actif.
- `GET /api/welcome?lang=fr|en` — renvoie une phrase d'accueil immersive (sans appel Gemini).
- `POST /api/chat` — body `{ message, history, lang }`, renvoie `{ reply }`.

## Personnaliser Nimmy

- **Personnalité / ton** : `SYSTEM_PROMPT_FR` et `SYSTEM_PROMPT_EN` dans `server/server.js`.
- **Phrases d'accueil** : `WELCOME_LINES` dans `server/server.js`.
- **Palette et ambiance visuelle** : variables CSS en haut de `public/style.css`.
- **Visuels** : `public/assets/` (`bg.jpg`, `character.jpg`, `dragon.jpg`).
