(() => {
  const STORAGE_KEY = 'nimmy_quest_state_v1';

  const i18n = {
    fr: {
      subtitle: 'Oracle de la Forêt Sacrée',
      tagline: '« La forêt se souvient de tous ceux qui l\'ont traversée. »',
      placeholder: 'Parle de gaming, de code, ou pose ta question...',
      send: 'Envoyer',
      reset: 'Réinitialiser la quête',
      you: 'Voyageur',
      thinking: 'Nimmy consulte les runes...',
      statusReady: 'Dans la Clairière',
      statusThinking: 'Consulte les runes…',
      error: "L'oracle est silencieux pour l'instant. Réessaie dans un moment.",
      questGaming: '✦ Astuces Gaming (GTA, RPG…)',
      questCode: '✦ Aide Code & Debug',
      questReco: '✦ Idée de jeu',
      copy: 'Copier',
      copied: 'Copié !',
      prompts: {
        gaming: 'Donne-moi 3 astuces ou secrets cools sur GTA ou un RPG connu.',
        code: 'Je travaille sur un projet de code. Donne-moi 3 réflexes simples pour éviter les bugs.',
        reco: 'Recommande-moi un jeu vidéo captivant selon l\'ambiance du moment (aventure, action ou monde ouvert).',
      },
    },
    en: {
      subtitle: 'Oracle of the Sacred Forest',
      tagline: '"The forest remembers all who have crossed it."',
      placeholder: 'Ask about gaming, code, or anything...',
      send: 'Send',
      reset: 'Reset the quest',
      you: 'Traveler',
      thinking: 'Nimmy is reading the runes...',
      statusReady: 'In the Glade',
      statusThinking: 'Reading the runes…',
      error: 'The oracle is quiet for now. Try again in a moment.',
      questGaming: '✦ Gaming Tips (GTA, RPG…)',
      questCode: '✦ Code & Debug Help',
      questReco: '✦ Game Idea',
      copy: 'Copy',
      copied: 'Copied!',
      prompts: {
        gaming: 'Share 3 cool tips or secrets about GTA or a popular RPG.',
        code: 'I am working on a coding project. Give me 3 simple habits to avoid bugs.',
        reco: 'Recommend a great video game to play next (adventure, action, or open world).',
      },
    },
  };

  const state = {
    lang: 'fr',
    history: [], // { role: 'user' | 'nimmy', text }
    isBusy: false,
  };

  const chatEl = document.getElementById('chat');
  const composer = document.getElementById('composer');
  const input = document.getElementById('messageInput');
  const sendBtn = document.getElementById('sendBtn');
  const resetBtn = document.getElementById('resetBtn');
  const portraitGlow = document.getElementById('portraitGlow');
  const oracleStatus = document.getElementById('oracleStatus');
  const statusText = oracleStatus.querySelector('.status-text');
  const langBtns = document.querySelectorAll('[data-lang-btn]');
  const questBtns = document.querySelectorAll('[data-quest]');

  function t(key) {
    return i18n[state.lang][key];
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ lang: state.lang, history: state.history.slice(-30) })
      );
    } catch {
      // Ignore storage quota errors
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (parsed.lang === 'en' || parsed.lang === 'fr') {
        state.lang = parsed.lang;
      }
      if (Array.isArray(parsed.history) && parsed.history.length > 0) {
        state.history = parsed.history.filter(
          (item) => item && (item.role === 'user' || item.role === 'nimmy') && typeof item.text === 'string'
        );
        return state.history.length > 0;
      }
    } catch {
      // Ignore malformed storage
    }
    return false;
  }

  function escapeHtml(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatInlineMarkdown(escapedText) {
    return escapedText
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  }

  function renderMarkdown(rawText) {
    const codeBlocks = [];
    const withPlaceholders = rawText.replace(/```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      codeBlocks.push({ lang: lang || 'code', code: code.replace(/\n$/, '') });
      return `\u0000CODEBLOCK_${idx}\u0000`;
    });

    const lines = withPlaceholders.split('\n');
    const htmlParts = [];
    let inList = false;

    const closeList = () => {
      if (inList) {
        htmlParts.push('</ul>');
        inList = false;
      }
    };

    for (const line of lines) {
      const blockMatch = line.match(/^\u0000CODEBLOCK_(\d+)\u0000$/);
      if (blockMatch) {
        closeList();
        const block = codeBlocks[Number(blockMatch[1])];
        htmlParts.push(
          `<div class="code-block-wrap">` +
            `<div class="code-block-header"><span>${escapeHtml(block.lang)}</span>` +
            `<button type="button" class="copy-code-btn">${escapeHtml(t('copy'))}</button></div>` +
            `<pre><code>${escapeHtml(block.code)}</code></pre>` +
          `</div>`
        );
        continue;
      }

      const listMatch = line.match(/^\s*[-*]\s+(.*)$/);
      if (listMatch) {
        if (!inList) {
          htmlParts.push('<ul>');
          inList = true;
        }
        htmlParts.push(`<li>${formatInlineMarkdown(escapeHtml(listMatch[1]))}</li>`);
        continue;
      }

      closeList();
      if (line.trim() === '') continue;
      htmlParts.push(`<p>${formatInlineMarkdown(escapeHtml(line))}</p>`);
    }

    closeList();
    return htmlParts.join('') || `<p>${escapeHtml(rawText)}</p>`;
  }

  function applyStaticCopy() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      if (i18n[state.lang][key]) {
        el.textContent = t(key);
      }
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder));
    });
    langBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.langBtn === state.lang);
    });
    statusText.textContent = state.isBusy ? t('statusThinking') : t('statusReady');
  }

  function addMessage(role, text, { isMarkdown = true } = {}) {
    const wrap = document.createElement('div');
    wrap.className = `msg ${role}`;

    const who = document.createElement('span');
    who.className = 'who';
    who.textContent = role === 'nimmy' ? 'Nimmy' : t('you');

    const bubble = document.createElement('span');
    bubble.className = 'bubble';
    if (isMarkdown && role === 'nimmy') {
      bubble.innerHTML = renderMarkdown(text);
    } else {
      bubble.textContent = text;
    }

    wrap.appendChild(who);
    wrap.appendChild(bubble);
    chatEl.appendChild(wrap);
    chatEl.scrollTop = chatEl.scrollHeight;
    return wrap;
  }

  function setThinking(isThinking) {
    state.isBusy = isThinking;
    portraitGlow.classList.toggle('thinking', isThinking);
    oracleStatus.classList.toggle('thinking', isThinking);
    statusText.textContent = isThinking ? t('statusThinking') : t('statusReady');
    input.disabled = isThinking;
    sendBtn.disabled = isThinking;
    questBtns.forEach((btn) => {
      btn.disabled = isThinking;
    });
  }

  async function fetchWelcome() {
    try {
      const res = await fetch(`/api/welcome?lang=${state.lang}`);
      const data = await res.json();
      addMessage('nimmy', data.reply);
      state.history.push({ role: 'nimmy', text: data.reply });
      saveState();
    } catch {
      addMessage('nimmy', t('error'), { isMarkdown: false });
    }
  }

  async function sendMessage(message) {
    if (state.isBusy) return;

    addMessage('user', message, { isMarkdown: false });
    state.history.push({ role: 'user', text: message });
    saveState();

    const thinkingEl = addMessage('nimmy', t('thinking'), { isMarkdown: false });
    thinkingEl.classList.add('thinking');
    setThinking(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message,
          history: state.history.slice(0, -1),
          lang: state.lang,
        }),
      });
      const data = await res.json();
      thinkingEl.remove();

      if (!res.ok) {
        addMessage('nimmy', data.error || t('error'), { isMarkdown: false });
        return;
      }

      addMessage('nimmy', data.reply);
      state.history.push({ role: 'nimmy', text: data.reply });
      saveState();
    } catch {
      thinkingEl.remove();
      addMessage('nimmy', t('error'), { isMarkdown: false });
    } finally {
      setThinking(false);
      input.focus();
    }
  }

  // Copy button delegation for code blocks
  chatEl.addEventListener('click', async (e) => {
    const btn = e.target.closest('.copy-code-btn');
    if (!btn) return;
    const codeEl = btn.closest('.code-block-wrap')?.querySelector('pre code');
    if (!codeEl) return;
    try {
      await navigator.clipboard.writeText(codeEl.textContent);
      btn.textContent = t('copied');
      setTimeout(() => {
        btn.textContent = t('copy');
      }, 1500);
    } catch {
      // Clipboard unavailable
    }
  });

  composer.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = input.value.trim();
    if (!value || state.isBusy) return;
    input.value = '';
    sendMessage(value);
  });

  questBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.isBusy) return;
      const prompt = i18n[state.lang].prompts[btn.dataset.quest];
      if (prompt) sendMessage(prompt);
    });
  });

  resetBtn.addEventListener('click', () => {
    if (state.isBusy) return;
    state.history = [];
    chatEl.innerHTML = '';
    saveState();
    fetchWelcome();
  });

  langBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.langBtn;
      if (next === state.lang) return;
      state.lang = next;
      applyStaticCopy();
      saveState();
    });
  });

  // ---------------- Fireflies & Spores ----------------
  function spawnParticles(count = 26) {
    const container = document.getElementById('fireflies');
    for (let i = 0; i < count; i += 1) {
      const f = document.createElement('div');
      f.className = i % 3 === 0 ? 'firefly spore' : 'firefly';
      f.style.left = `${Math.random() * 100}%`;
      f.style.top = `${Math.random() * 100}%`;
      f.style.setProperty('--fx', `${(Math.random() - 0.5) * 75}px`);
      f.style.setProperty('--fy', `${(Math.random() - 0.5) * 75}px`);
      const duration = 5 + Math.random() * 7;
      f.style.animationDuration = `${duration}s, ${duration * 0.8}s`;
      f.style.animationDelay = `${Math.random() * 6}s`;
      container.appendChild(f);
    }
  }

  // ---------------- Init ----------------
  const hasSavedHistory = loadState();
  applyStaticCopy();
  spawnParticles();

  if (hasSavedHistory) {
    state.history.forEach((turn) => addMessage(turn.role, turn.text));
  } else {
    fetchWelcome();
  }
})();
