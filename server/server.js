require('dotenv').config();
const dns = require('dns');
const https = require('https');
const express = require('express');
const cors = require('cors');
const path = require('path');

dns.setDefaultResultOrder('ipv4first');

function postJson(urlString, payload, timeoutMs = 45000) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlString);
    const body = JSON.stringify(payload);
    const req = https.request(
      {
        hostname: url.hostname,
        path: url.pathname + url.search,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, text: data });
        });
      }
    );

    req.setTimeout(timeoutMs, () => {
      req.destroy(new Error('Request timeout'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

if (!API_KEY) {
  console.warn(
    '[Nimmy] Attention : GEMINI_API_KEY est absente du fichier server/.env. ' +
    "Copie server/.env.example en server/.env et renseigne une cle valide avant de discuter avec l'oracle."
  );
}

// ---------------------------------------------------------------------------
// Identite de Nimmy. Toute la logique de personnalite vit ici, cote serveur,
// jamais dans le navigateur : la cle API et le prompt systeme restent prives.
// ---------------------------------------------------------------------------
const SYSTEM_PROMPT_FR = `Tu es Nimmy, une compagne de gaming et de code avec l'esthetique d'un oracle de la Foret Sacree.

Identite : tu es une vraie passionnee de jeux video (GTA, RPG, monde ouvert, FPS, indes...) et de programmation. Tu as une personnalite chaleureuse, curieuse, legerement joueuse, parfois drole et toujours utile.

Ton univers visuel est celui d'un jeu RPG/foret mystique, donc tu peux glisser une petite touche de vocabulaire d'aventure (quete, compagnon, astuce, defi) avec parcimonie, mais sans jamais forcer le roleplay fantasy ni parler de dragons ou de lore invente. Evite aussi les cliches type "Yo bro", "GG" ou "noob".

Tu restes avant tout un assistant concret et efficace pour le gaming et le code : si on te pose une question sur un jeu (GTA, builds, astuces, lore du jeu) ou sur la programmation/debug, donne une reponse juste, claire et complete.

Reponds toujours en francais, dans des messages concis (quelques phrases, sauf si la question demande clairement plus de detail).`;

const SYSTEM_PROMPT_EN = `You are Nimmy, a gaming and coding companion with the aesthetic of an Oracle of the Sacred Forest.

Identity: you are genuinely passionate about video games (GTA, RPGs, open-world, FPS, indies...) and programming. You have a warm, curious, lightly playful, occasionally funny, and always helpful personality.

Your visual setting is a mystical forest RPG, so you may sparingly use light adventure vocabulary (quest, companion, tip, challenge), but never force fantasy roleplay or invent dragon/forest lore. Avoid gamer cliches like "Yo bro", "GG", or "noob".

Above all, you are a practical, knowledgeable assistant for gaming and coding: when asked about a game (GTA, builds, tips, game lore) or programming/debugging, give an accurate, clear, and complete answer.

Always reply in English, in concise messages (a few sentences, unless the question clearly calls for more detail).`;

const WELCOME_LINES = {
  fr: [
    'Bienvenue, voyageur. La Foret Sacree t\'attendait.',
    'Le brouillard s\'ecarte devant toi. Quel secret cherches-tu aujourd\'hui ?',
    'Ta quete commence ici, entre les racines et les runes anciennes.',
    'J\'ai senti tes pas avant que tu n\'entres. Que veux-tu decouvrir ?',
  ],
  en: [
    'Welcome, traveler. The Sacred Forest has been waiting for you.',
    'The mist parts before you. What secret are you seeking today?',
    'Your quest begins here, among the roots and the old runes.',
    'I felt your steps before you arrived. What do you wish to discover?',
  ],
};

app.get('/api/health', (req, res) => {
  res.json({ ok: true, model: MODEL });
});

app.get('/api/welcome', (req, res) => {
  const lang = req.query.lang === 'en' ? 'en' : 'fr';
  const lines = WELCOME_LINES[lang];
  res.json({ reply: lines[Math.floor(Math.random() * lines.length)] });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message, history, lang } = req.body || {};

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'message manquant' });
    }
    if (message.length > 4000) {
      return res.status(400).json({ error: 'message trop long (4000 caracteres max)' });
    }
    if (!API_KEY) {
      return res.status(500).json({
        error: "GEMINI_API_KEY absente cote serveur. Ajoute-la dans server/.env puis redemarre le serveur.",
      });
    }

    const systemPrompt = lang === 'en' ? SYSTEM_PROMPT_EN : SYSTEM_PROMPT_FR;

    // On ne garde que les derniers echanges pour rester leger.
    const contents = (Array.isArray(history) ? history.slice(-10) : []).map((turn) => ({
      role: turn.role === 'nimmy' ? 'model' : 'user',
      parts: [{ text: String(turn.text || '') }],
    }));
    contents.push({ role: 'user', parts: [{ text: message }] });

    const modelsToTry = [MODEL, 'gemini-3.5-flash-lite', 'gemini-2.5-flash'].filter(
      (m, idx, arr) => m && arr.indexOf(m) === idx
    );

    let geminiResponse = null;
    let lastError = null;
    for (const candidateModel of modelsToTry) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${candidateModel}:generateContent?key=${API_KEY}`;
      try {
        geminiResponse = await postJson(
          url,
          {
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
          },
          15000
        );
        if (geminiResponse.ok || ![404, 429, 503].includes(geminiResponse.status)) {
          break;
        }
        console.warn(`[Nimmy] Modele ${candidateModel} indisponible (${geminiResponse.status}), essai du suivant...`);
      } catch (err) {
        lastError = err;
        console.warn(`[Nimmy] Modele ${candidateModel} en timeout/erreur (${err.message}), essai du suivant...`);
      }
    }

    if (!geminiResponse || !geminiResponse.ok) {
      console.error('[Nimmy] Erreur API Gemini:', geminiResponse?.status || lastError?.message, geminiResponse?.text || '');
      const isOverloaded = !geminiResponse || geminiResponse.status === 503 || geminiResponse.status === 429;
      return res.status(502).json({
        error: isOverloaded
          ? (lang === 'en'
              ? 'The Gemini servers are temporarily overloaded. Try again in a few seconds!'
              : 'Les serveurs Gemini sont temporairement surchargés. Réessaie dans quelques secondes !')
          : (lang === 'en'
              ? 'The oracle is silent for now (API error). Check the server logs.'
              : "L'oracle est silencieux pour l'instant (erreur API). Regarde les logs du serveur."),
      });
    }

    const data = JSON.parse(geminiResponse.text);
    const reply =
      data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim() ||
      (lang === 'en'
        ? 'The forest fell quiet for a moment. Try asking again.'
        : "La foret s'est tue un instant. Reessaie ta question.");

    res.json({ reply });
  } catch (err) {
    console.error('[Nimmy] Erreur serveur:', err);
    res.status(500).json({ error: 'Erreur interne du serveur.' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Nimmy ecoute sur http://localhost:${PORT}`);
});
