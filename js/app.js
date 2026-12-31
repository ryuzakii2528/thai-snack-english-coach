import {
  SNACKS,
  PHRASE_CATEGORIES,
  ROLEPLAY_SCENARIOS,
} from '../data/content.js';

import {
  SPEECH_RATES,
  isTTSSupported,
  getSpeechRate,
  setSpeechRate,
  getPreferredAccent,
  setPreferredAccent,
  unlockSpeechForIOS,
  speak,
  stopSpeaking,
  isSTTSupported,
  createWalkieTalkieRecognizer,
} from './speech.js';

import {
  API_KEY_STORAGE_KEY,
  getApiKey,
  setApiKey,
  clearApiKey,
  hasApiKey,
  testApiKey,
  sendRoleplayTurn,
  getDemoRoleplayTurn,
} from './gemini.js';

const AUTO_SPEAK_STORAGE_KEY = 'snack_coach_auto_speak';

// ============================================================================
// Safe Storage Helpers (Safari Private Browsing Safe)
// ============================================================================

function getAutoSpeak() {
  try {
    const val = window.localStorage.getItem(AUTO_SPEAK_STORAGE_KEY);
    return val === null ? true : val === 'true';
  } catch {
    return true;
  }
}

function setAutoSpeak(enabled) {
  try {
    window.localStorage.setItem(AUTO_SPEAK_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}

// ============================================================================
// Safe DOM Creation Helper (Zero innerHTML with untrusted data)
// ============================================================================

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null) continue;
    if (key === 'className') {
      node.className = value;
    } else if (key === 'textContent') {
      node.textContent = value;
    } else if (key === 'dataset' && typeof value === 'object') {
      for (const [dk, dv] of Object.entries(value)) {
        node.dataset[dk] = dv;
      }
    } else if (key === 'style' && typeof value === 'object') {
      Object.assign(node.style, value);
    } else if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else {
      node.setAttribute(key, String(value));
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      node.appendChild(document.createTextNode(String(child)));
    } else {
      node.appendChild(child);
    }
  }
  return node;
}

function createSoundWave() {
  return el('span', { className: 'sound-wave', 'aria-hidden': 'true' }, [
    el('span'),
    el('span'),
    el('span'),
  ]);
}

// ============================================================================
// App State & Element References
// ============================================================================

const state = {
  activeTab: 'snacks',
  activeSnackId: SNACKS[0]?.id || null,
  phraseFilter: 'all',
  autoSpeak: getAutoSpeak(),
  speechToken: 0,
  activeSpeakId: null,
  activeSpeakBtn: null,
  activeSpeakOriginalNodes: null,
  toastTimer: null,
  roleplay: {
    scenarioIndex: 0,
    history: [],
    turnIndex: 0,
    isThinking: false,
    isListening: false,
    sessionId: 0,
    hintOpen: false,
  },
};

let recognizer = null;

const dom = {
  appMain: document.getElementById('app-main'),
  speedToggleBtn: document.getElementById('speed-toggle-btn'),
  settingsBtn: document.getElementById('settings-btn'),
  settingsKeyDot: document.getElementById('settings-key-dot'),

  tabPanels: {
    snacks: document.getElementById('tab-snacks'),
    phrases: document.getElementById('tab-phrases'),
    roleplay: document.getElementById('tab-roleplay'),
  },
  navButtons: Array.from(document.querySelectorAll('.nav-item[data-tab]')),

  snackTabsBar: document.getElementById('snack-tabs-bar'),
  snacksList: document.getElementById('snacks-list'),
  phraseFilterBar: document.getElementById('phrase-filter-bar'),
  phrasesList: document.getElementById('phrases-list'),

  demoModeBanner: document.getElementById('demo-mode-banner'),
  bannerOpenSettings: document.getElementById('banner-open-settings'),
  scenarioPills: document.getElementById('scenario-pills'),
  roleplayResetBtn: document.getElementById('roleplay-reset-btn'),
  chatFeed: document.getElementById('chat-feed'),

  hintDrawer: document.getElementById('hint-drawer'),
  closeHintBtn: document.getElementById('close-hint-btn'),
  hintThText: document.getElementById('hint-th-text'),
  hintEnText: document.getElementById('hint-en-text'),
  hintSpeakBtn: document.getElementById('hint-speak-btn'),
  hintUseBtn: document.getElementById('hint-use-btn'),
  toggleHintBtn: document.getElementById('toggle-hint-btn'),
  roleplayModePill: document.getElementById('roleplay-mode-pill'),

  interimBar: document.getElementById('interim-bar'),
  interimText: document.getElementById('interim-text'),
  sttUnsupportedNote: document.getElementById('stt-unsupported-note'),
  micBtn: document.getElementById('mic-btn'),
  chatForm: document.getElementById('chat-form'),
  chatTextInput: document.getElementById('chat-text-input'),
  chatSendBtn: document.getElementById('chat-send-btn'),

  settingsBackdrop: document.getElementById('settings-backdrop'),
  settingsCloseBtn: document.getElementById('settings-close-btn'),
  apiStatusBadge: document.getElementById('api-status-badge'),
  apiKeyInput: document.getElementById('api-key-input'),
  toggleKeyVisibility: document.getElementById('toggle-key-visibility'),
  apiTestFeedback: document.getElementById('api-test-feedback'),
  saveTestKeyBtn: document.getElementById('save-test-key-btn'),
  saveOnlyKeyBtn: document.getElementById('save-only-key-btn'),
  clearKeyBtn: document.getElementById('clear-key-btn'),
  accentUsBtn: document.getElementById('accent-us-btn'),
  accentGbBtn: document.getElementById('accent-gb-btn'),
  rateNormalBtn: document.getElementById('rate-normal-btn'),
  rateSlowBtn: document.getElementById('rate-slow-btn'),
  autoSpeakToggle: document.getElementById('auto-speak-toggle'),
  testVoiceBtn: document.getElementById('test-voice-btn'),

  toast: document.getElementById('toast'),
};

// ============================================================================
// Toast Feedback
// ============================================================================

function showToast(message, durationMs = 2600) {
  if (!dom.toast) return;
  if (state.toastTimer) {
    clearTimeout(state.toastTimer);
  }
  dom.toast.textContent = message;
  dom.toast.hidden = false;
  state.toastTimer = setTimeout(() => {
    dom.toast.hidden = true;
    state.toastTimer = null;
  }, durationMs);
}

// ============================================================================
// Speech Playback Controller (Toggle-to-Stop + Active Animation)
// ============================================================================

function clearActiveSpeakUI() {
  if (state.activeSpeakBtn && state.activeSpeakOriginalNodes) {
    state.activeSpeakBtn.classList.remove('is-speaking');
    state.activeSpeakBtn.setAttribute('aria-pressed', 'false');
    state.activeSpeakBtn.replaceChildren(...state.activeSpeakOriginalNodes);
  }
  state.activeSpeakId = null;
  state.activeSpeakBtn = null;
  state.activeSpeakOriginalNodes = null;
}

function stopAllAudio() {
  state.speechToken += 1;
  stopSpeaking();
  clearActiveSpeakUI();
}

function speakWithButton({
  id,
  text,
  button,
  rateMode,
  compactLabel = false,
  silentOnError = false,
}) {
  unlockSpeechForIOS();

  if (!isTTSSupported()) {
    if (!silentOnError) {
      showToast('อุปกรณ์นี้ไม่รองรับเสียงอ่านอัตโนมัติ (TTS)');
    }
    return;
  }

  // Tapping the same active button stops audio cleanly.
  if (id && state.activeSpeakId === id) {
    stopAllAudio();
    return;
  }

  // Cancel active microphone capture cleanly if user taps any listen button.
  if (recognizer && recognizer.isListening()) {
    recognizer.cancel ? recognizer.cancel() : recognizer.stop();
  }

  stopAllAudio();

  const token = ++state.speechToken;
  const effectiveRate = rateMode || getSpeechRate();

  if (button) {
    state.activeSpeakId = id;
    state.activeSpeakBtn = button;
    state.activeSpeakOriginalNodes = Array.from(button.childNodes);
    button.classList.add('is-speaking');
    button.setAttribute('aria-pressed', 'true');
    button.replaceChildren(
      createSoundWave(),
      el('span', {
        textContent: compactLabel ? 'หยุด' : 'กำลังอ่าน... แตะเพื่อหยุด',
      })
    );
  }

  speak(text, {
    rateMode: effectiveRate,
    lang: getPreferredAccent(),
    onEnd: () => {
      if (state.speechToken !== token) return;
      clearActiveSpeakUI();
    },
    onError: () => {
      if (state.speechToken !== token) return;
      clearActiveSpeakUI();
      if (!silentOnError) {
        showToast('เล่นเสียงไม่สำเร็จ ลองแตะปุ่มฟังอีกครั้งนะครับ');
      }
    },
  });
}

// ============================================================================
// Header Speed Pill & Settings Sync
// ============================================================================

function syncSpeedUI() {
  const mode = getSpeechRate();
  const isSlow = mode === 'slow';

  if (dom.speedToggleBtn) {
    dom.speedToggleBtn.classList.toggle('is-slow', isSlow);
    dom.speedToggleBtn.setAttribute('aria-pressed', String(isSlow));
    dom.speedToggleBtn.replaceChildren(
      el('span', {
        className: 'speed-pill-icon',
        'aria-hidden': 'true',
        textContent: isSlow ? '🐢' : '🗣️',
      }),
      el('span', {
        className: 'speed-pill-label',
        textContent: isSlow ? 'ช้า' : 'ปกติ',
      })
    );
  }

  if (dom.rateNormalBtn && dom.rateSlowBtn) {
    dom.rateNormalBtn.classList.toggle('is-active', !isSlow);
    dom.rateSlowBtn.classList.toggle('is-active', isSlow);
    dom.rateNormalBtn.textContent = `🗣️ ปกติ (${SPEECH_RATES.normal}x)`;
    dom.rateSlowBtn.textContent = `🐢 ช้า (${SPEECH_RATES.slow}x)`;
  }
}

function syncAccentUI() {
  const accent = getPreferredAccent();
  if (dom.accentUsBtn && dom.accentGbBtn) {
    dom.accentUsBtn.classList.toggle('is-active', accent === 'en-US');
    dom.accentGbBtn.classList.toggle('is-active', accent === 'en-GB');
  }
}

function syncApiKeyUI() {
  const connected = hasApiKey();

  if (dom.settingsKeyDot) {
    dom.settingsKeyDot.classList.toggle('is-connected', connected);
  }

  if (dom.apiStatusBadge) {
    dom.apiStatusBadge.classList.toggle('is-connected', connected);
    dom.apiStatusBadge.textContent = connected
      ? '✅ เชื่อมต่อ API Key แล้ว'
      : '🧪 โหมดทดลอง (Demo)';
  }

  if (dom.demoModeBanner) {
    dom.demoModeBanner.hidden = connected;
  }

  if (dom.roleplayModePill) {
    dom.roleplayModePill.classList.toggle('is-ai', connected);
    dom.roleplayModePill.textContent = connected
      ? '✨ โหมด AI จริง'
      : '🧪 โหมดทดลอง';
  }
}

// ============================================================================
// Navigation Between 3 Bottom Tabs
// ============================================================================

function switchTab(tabName) {
  if (!dom.tabPanels[tabName]) return;
  state.activeTab = tabName;

  // Cancel listening cleanly if leaving Roleplay tab
  if (tabName !== 'roleplay' && recognizer && recognizer.isListening()) {
    recognizer.cancel ? recognizer.cancel() : recognizer.stop();
  }

  for (const [key, panel] of Object.entries(dom.tabPanels)) {
    const active = key === tabName;
    panel.hidden = !active;
    panel.classList.toggle('is-active', active);
  }

  for (const btn of dom.navButtons) {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }

  if (tabName === 'roleplay') {
    scrollChatToBottom();
  }
}

// ============================================================================
// Tab 1: Render 5 Thai Snack Tabs & Active Snack Card
// ============================================================================

function getSnackTabLabel(snack) {
  if (snack.id === 'khao-niao-kuan') return 'ข้าวเหนียวขาว-ดำ';
  return snack.thaiName;
}

function renderSnackTabs() {
  if (!dom.snackTabsBar) return;
  const fragment = document.createDocumentFragment();

  for (const snack of SNACKS) {
    const isActive = state.activeSnackId === snack.id;
    const btn = el(
      'button',
      {
        type: 'button',
        id: `snack-tab-${snack.id}`,
        className: `snack-tab-btn${isActive ? ' is-active' : ''}`,
        role: 'tab',
        'aria-selected': String(isActive),
        'aria-controls': 'snacks-list',
        title: snack.thaiName,
        onClick: () => {
          if (state.activeSnackId === snack.id) return;
          stopAllAudio();
          state.activeSnackId = snack.id;
          renderSnackTabs();
          renderSnacks();
          if (dom.appMain) {
            dom.appMain.scrollTop = 0;
          }
        },
      },
      [
        el('span', {
          className: 'snack-tab-emoji',
          'aria-hidden': 'true',
          textContent: snack.emoji || '🍌',
        }),
        el('span', {
          className: 'snack-tab-label',
          textContent: getSnackTabLabel(snack),
        }),
      ]
    );
    fragment.appendChild(btn);
  }

  dom.snackTabsBar.replaceChildren(fragment);
}

function renderSnacks() {
  const snack = SNACKS.find((s) => s.id === state.activeSnackId) || SNACKS[0];
  if (!snack) {
    dom.snacksList.replaceChildren();
    return;
  }

  state.activeSnackId = snack.id;
  dom.snacksList.setAttribute('aria-labelledby', `snack-tab-${snack.id}`);

  const emojiBadge = el('div', {
    className: 'snack-emoji-badge',
    'aria-hidden': 'true',
    textContent: snack.emoji || '🍌',
  });

  if (snack.accentColor) {
    emojiBadge.style.borderColor = snack.accentColor;
  }

  const ingredientChips = (snack.ingredients || []).map((ing) =>
    el('span', { className: 'ingredient-chip' }, [
      el('span', { textContent: ing.th }),
      el('span', { textContent: '·' }),
      el('span', { className: 'ingredient-chip-en', textContent: ing.en }),
    ])
  );

  const fullSpeakText = `${snack.englishName}. ${snack.englishDesc}`;

  const mainListenBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn-primary full-width',
      'aria-pressed': 'false',
      onClick: (e) =>
        speakWithButton({
          id: `snack-main-${snack.id}`,
          text: fullSpeakText,
          button: e.currentTarget,
        }),
    },
    ['🔊 ฟังชื่อและคำอธิบาย']
  );

  const slowListenBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn-secondary',
      'aria-pressed': 'false',
      onClick: (e) =>
        speakWithButton({
          id: `snack-slow-${snack.id}`,
          text: fullSpeakText,
          button: e.currentTarget,
          rateMode: 'slow',
          compactLabel: true,
        }),
    },
    ['🐢 ฟังช้าๆ']
  );

  const pitchSpeakBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn-secondary btn-pandan',
      'aria-pressed': 'false',
      onClick: (e) =>
        speakWithButton({
          id: `snack-pitch-${snack.id}`,
          text: snack.tastePitch?.en || snack.englishName,
          button: e.currentTarget,
          compactLabel: true,
        }),
    },
    ['✨ ฟังคำชวนชิม']
  );

  const card = el('article', { className: 'snack-card snack-card-enter' }, [
    el('div', { className: 'snack-header' }, [
      el('div', { className: 'snack-title-group' }, [
        emojiBadge,
        el('div', {}, [
          el('h2', { className: 'snack-thai-name', textContent: snack.thaiName }),
          el('p', { className: 'snack-thai-desc', textContent: snack.thaiDesc }),
        ]),
      ]),
      el('span', { className: 'price-pill', textContent: snack.samplePrice }),
    ]),

    el('div', { className: 'snack-en-block' }, [
      el('p', { className: 'snack-en-name', textContent: snack.englishName }),
      el('div', { className: 'reading-box' }, [
        el('span', { className: 'reading-label', textContent: 'คำอ่าน' }),
        el('span', { textContent: snack.thaiReading }),
      ]),
    ]),

    el('div', { className: 'snack-desc-box' }, [
      el('p', { className: 'snack-desc-en', textContent: snack.englishDesc }),
      el('p', {
        className: 'snack-desc-reading',
        textContent: `คำอ่าน: ${snack.descThaiReading}`,
      }),
    ]),

    ingredientChips.length > 0
      ? el('div', { className: 'ingredient-chips' }, ingredientChips)
      : null,

    snack.tastePitch
      ? el('details', { className: 'pitch-details' }, [
          el('summary', { textContent: '✨ ประโยคชวนชิมหน้าร้าน (แตะเพื่อดู)' }),
          el('div', { className: 'pitch-body' }, [
            el('p', { className: 'pitch-en', textContent: snack.tastePitch.en }),
            el('p', {
              className: 'pitch-reading',
              textContent: `คำอ่าน: ${snack.tastePitch.thaiReading}`,
            }),
            el('p', {
              className: 'pitch-th',
              textContent: `แปล: ${snack.tastePitch.th}`,
            }),
          ]),
        ])
      : null,

    el('div', { className: 'snack-actions' }, [
      mainListenBtn,
      el('div', { className: 'snack-secondary-actions' }, [
        slowListenBtn,
        pitchSpeakBtn,
      ]),
    ]),
  ]);

  dom.snacksList.replaceChildren(card);
}

// ============================================================================
// Tab 2: Render Phrase Category Chips & Phrase Cards
// ============================================================================

function renderPhraseFilters() {
  const fragment = document.createDocumentFragment();

  const chips = [
    { id: 'all', label: 'ทั้งหมด', icon: '📋' },
    ...PHRASE_CATEGORIES.map((cat) => ({
      id: cat.id,
      label: cat.titleTh,
      icon: cat.icon,
    })),
  ];

  for (const chip of chips) {
    const isActive = state.phraseFilter === chip.id;
    const btn = el(
      'button',
      {
        type: 'button',
        className: `filter-chip${isActive ? ' is-active' : ''}`,
        role: 'tab',
        'aria-selected': String(isActive),
        onClick: () => {
          state.phraseFilter = chip.id;
          renderPhraseFilters();
          renderPhrases();
        },
      },
      [
        el('span', { 'aria-hidden': 'true', textContent: chip.icon }),
        el('span', { textContent: chip.label }),
      ]
    );
    fragment.appendChild(btn);
  }

  dom.phraseFilterBar.replaceChildren(fragment);
}

function renderPhrases() {
  const fragment = document.createDocumentFragment();
  const visibleCategories =
    state.phraseFilter === 'all'
      ? PHRASE_CATEGORIES
      : PHRASE_CATEGORIES.filter((cat) => cat.id === state.phraseFilter);

  for (const cat of visibleCategories) {
    const cards = (cat.phrases || []).map((phrase) => {
      const listenBtn = el(
        'button',
        {
          type: 'button',
          className: 'btn-primary',
          'aria-pressed': 'false',
          onClick: (e) =>
            speakWithButton({
              id: `phrase-${phrase.id}`,
              text: phrase.en,
              button: e.currentTarget,
            }),
        },
        ['🔊 ฟังเสียง']
      );

      const slowBtn = el(
        'button',
        {
          type: 'button',
          className: 'btn-secondary',
          'aria-pressed': 'false',
          onClick: (e) =>
            speakWithButton({
              id: `phrase-slow-${phrase.id}`,
              text: phrase.en,
              button: e.currentTarget,
              rateMode: 'slow',
              compactLabel: true,
            }),
        },
        ['🐢 ช้าๆ']
      );

      return el('article', { className: 'phrase-card' }, [
        el('p', { className: 'phrase-en', textContent: phrase.en }),
        el('div', { className: 'reading-box' }, [
          el('span', { className: 'reading-label', textContent: 'คำอ่าน' }),
          el('span', { textContent: phrase.thaiReading }),
        ]),
        el('p', { className: 'phrase-th', textContent: phrase.th }),
        phrase.tipTh
          ? el('p', { className: 'phrase-tip', textContent: `💡 ${phrase.tipTh}` })
          : null,
        el('div', { className: 'phrase-actions' }, [listenBtn, slowBtn]),
      ]);
    });

    const section = el('section', { className: 'phrase-group' }, [
      el('div', { className: 'phrase-group-header' }, [
        el('h2', { className: 'phrase-group-title' }, [
          el('span', { 'aria-hidden': 'true', textContent: cat.icon }),
          el('span', { textContent: cat.titleTh }),
        ]),
        el('span', { className: 'phrase-group-en', textContent: cat.titleEn }),
      ]),
      ...cards,
    ]);

    fragment.appendChild(section);
  }

  dom.phrasesList.replaceChildren(fragment);
}

// ============================================================================
// Tab 3: Roleplay Chat & Walkie-Talkie Mic
// ============================================================================

function getCurrentScenario() {
  return ROLEPLAY_SCENARIOS[state.roleplay.scenarioIndex] || ROLEPLAY_SCENARIOS[0];
}

function scrollChatToBottom() {
  requestAnimationFrame(() => {
    if (dom.chatFeed) {
      dom.chatFeed.scrollTop = dom.chatFeed.scrollHeight;
    }
  });
}

function setHintDrawerOpen(open) {
  state.roleplay.hintOpen = open;
  dom.hintDrawer.hidden = !open;
  dom.toggleHintBtn.setAttribute('aria-expanded', String(open));
}

function syncHintContent() {
  const scenario = getCurrentScenario();
  if (!scenario) return;
  dom.hintThText.textContent = scenario.hintTh || '';
  dom.hintEnText.textContent = scenario.suggestedReplyEn || '';
}

function renderScenarioPills() {
  const fragment = document.createDocumentFragment();

  ROLEPLAY_SCENARIOS.forEach((sc, index) => {
    const active = index === state.roleplay.scenarioIndex;
    const btn = el(
      'button',
      {
        type: 'button',
        className: `scenario-pill${active ? ' is-active' : ''}`,
        'aria-pressed': String(active),
        onClick: () => {
          unlockSpeechForIOS();
          startScenario(index, { speakOpening: true });
        },
      },
      [sc.badgeTh || sc.titleTh]
    );
    fragment.appendChild(btn);
  });

  dom.scenarioPills.replaceChildren(fragment);
}

function appendTouristBubble({ en, th, uniqueId }) {
  const replayBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn-mini',
      'aria-pressed': 'false',
      onClick: (e) =>
        speakWithButton({
          id: `chat-en-${uniqueId}`,
          text: en,
          button: e.currentTarget,
          compactLabel: true,
        }),
    },
    ['🔊 ฟังซ้ำ']
  );

  const slowBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn-mini',
      'aria-pressed': 'false',
      onClick: (e) =>
        speakWithButton({
          id: `chat-slow-${uniqueId}`,
          text: en,
          button: e.currentTarget,
          rateMode: 'slow',
          compactLabel: true,
        }),
    },
    ['🐢 ช้าๆ']
  );

  const row = el('div', { className: 'chat-row chat-row-tourist' }, [
    el('span', { className: 'chat-sender', textContent: '🧳 ลูกค้าต่างชาติ' }),
    el('div', { className: 'chat-bubble chat-bubble-tourist' }, [
      el('p', { className: 'chat-en', textContent: en }),
      th ? el('p', { className: 'chat-th-sub', textContent: `แปล: ${th}` }) : null,
      el('div', { className: 'bubble-audio-row' }, [replayBtn, slowBtn]),
    ]),
  ]);

  dom.chatFeed.appendChild(row);
  scrollChatToBottom();
}

function appendSellerBubble(text) {
  const row = el('div', { className: 'chat-row chat-row-seller' }, [
    el('span', { className: 'chat-sender', textContent: '🧑‍🍳 คุณ (แม่ค้า)' }),
    el('div', { className: 'chat-bubble chat-bubble-seller' }, [
      el('p', { className: 'chat-en', textContent: text }),
    ]),
  ]);

  dom.chatFeed.appendChild(row);
  scrollChatToBottom();
}

function appendCoachCard(result, uniqueId) {
  const isGood = result.understood !== false;
  const speakBetterBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn-mini btn-mini-primary',
      'aria-pressed': 'false',
      onClick: (e) =>
        speakWithButton({
          id: `coach-better-${uniqueId}`,
          text: result.betterPhraseEn,
          button: e.currentTarget,
          compactLabel: true,
        }),
    },
    ['🔊 ฟังประโยคนี้']
  );

  const slowBetterBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn-mini',
      'aria-pressed': 'false',
      onClick: (e) =>
        speakWithButton({
          id: `coach-slow-${uniqueId}`,
          text: result.betterPhraseEn,
          button: e.currentTarget,
          rateMode: 'slow',
          compactLabel: true,
        }),
    },
    ['🐢 ช้าๆ']
  );

  const card = el(
    'div',
    {
      className: `coach-card ${isGood ? 'coach-card-good' : 'coach-card-tip'}`,
    },
    [
      el('div', { className: 'coach-head' }, [
        el('span', {
          className: 'coach-badge',
          textContent: isGood ? '✅ สื่อสารเข้าใจได้!' : '💡 ลองปรับอีกนิด',
        }),
      ]),
      el('p', { className: 'coach-feedback-th', textContent: result.feedbackTh }),
      result.betterPhraseEn
        ? el('div', { className: 'coach-better-box' }, [
            el('span', {
              className: 'coach-better-label',
              textContent: 'ประโยคที่ฟังดูธรรมชาติขึ้น:',
            }),
            el('p', {
              className: 'coach-better-en',
              textContent: result.betterPhraseEn,
            }),
            result.betterPhraseReadingTh
              ? el('p', {
                  className: 'coach-better-reading',
                  textContent: `คำอ่าน: ${result.betterPhraseReadingTh}`,
                })
              : null,
            el('div', { className: 'bubble-audio-row' }, [
              speakBetterBtn,
              slowBetterBtn,
            ]),
          ])
        : null,
    ]
  );

  dom.chatFeed.appendChild(card);
  scrollChatToBottom();
}

function appendErrorCard(messageTh, showSettingsShortcut = false) {
  const children = [
    el('strong', { textContent: '⚠️ ไม่สามารถรับคำตอบจาก AI ได้' }),
    el('span', { textContent: messageTh }),
  ];

  if (showSettingsShortcut) {
    children.push(
      el('div', { className: 'bubble-audio-row' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'btn-mini btn-mini-primary',
            onClick: () => openSettingsModal(),
          },
          ['⚙️ ตรวจสอบ API Key']
        ),
      ])
    );
  }

  dom.chatFeed.appendChild(el('div', { className: 'coach-error-card' }, children));
  scrollChatToBottom();
}

function createThinkingBubble() {
  return el('div', { className: 'thinking-bubble', id: 'chat-thinking-bubble' }, [
    el('span', { textContent: '⏳ ลูกค้ากำลังตอบ' }),
    el('span', { className: 'typing-dots', 'aria-hidden': 'true' }, [
      el('span'),
      el('span'),
      el('span'),
    ]),
  ]);
}

function updateDockControls() {
  const sttSupported = isSTTSupported();
  const { isThinking, isListening } = state.roleplay;

  if (dom.sttUnsupportedNote) {
    dom.sttUnsupportedNote.hidden = sttSupported;
  }

  if (dom.micBtn) {
    dom.micBtn.classList.toggle('is-listening', isListening);
    dom.micBtn.classList.toggle('is-thinking', isThinking);
    dom.micBtn.disabled = !sttSupported || isThinking;
    dom.micBtn.setAttribute('aria-pressed', String(isListening));

    let icon = '🎙️';
    let label = 'กดเพื่อพูดภาษาอังกฤษ';

    if (!sttSupported) {
      icon = '⌨️';
      label = 'เบราว์เซอร์ไม่รองรับไมค์ (ใช้พิมพ์ด้านล่าง)';
    } else if (isThinking) {
      icon = '⏳';
      label = 'ลูกค้ากำลังตอบ...';
    } else if (isListening) {
      icon = '⏹️';
      label = 'กำลังฟัง... กดเพื่อหยุดและส่ง';
    }

    dom.micBtn.replaceChildren(
      el('span', { className: 'mic-btn-icon', 'aria-hidden': 'true', textContent: icon }),
      el('span', { className: 'mic-btn-label', textContent: label })
    );
  }

  if (dom.chatSendBtn) {
    dom.chatSendBtn.disabled = isThinking;
  }
  if (dom.chatTextInput) {
    dom.chatTextInput.disabled = isThinking;
  }
}

function startScenario(index, { speakOpening = false } = {}) {
  stopAllAudio();
  if (recognizer && recognizer.isListening()) {
    recognizer.cancel ? recognizer.cancel() : recognizer.stop();
  }

  state.roleplay.scenarioIndex = index;
  state.roleplay.sessionId += 1;
  state.roleplay.history = [];
  state.roleplay.turnIndex = 0;
  state.roleplay.isThinking = false;
  state.roleplay.isListening = false;

  setHintDrawerOpen(false);
  dom.interimBar.hidden = true;
  dom.interimText.textContent = '';

  const scenario = getCurrentScenario();
  renderScenarioPills();
  syncHintContent();
  updateDockControls();

  dom.chatFeed.replaceChildren(
    el('div', {
      className: 'scenario-banner-card',
      textContent: `📍 สถานการณ์: ${scenario.titleTh}`,
    })
  );

  if (scenario.customerOpeningEn) {
    state.roleplay.history.push({
      role: 'customer',
      text: scenario.customerOpeningEn,
    });
    appendTouristBubble({
      en: scenario.customerOpeningEn,
      th: scenario.customerOpeningTh,
      uniqueId: `open-${state.roleplay.sessionId}`,
    });

    if (speakOpening && state.autoSpeak && isTTSSupported()) {
      speak(scenario.customerOpeningEn, {
        rateMode: getSpeechRate(),
        lang: getPreferredAccent(),
        onError: () => {},
      });
    }
  }
}

async function handleSellerMessage(rawText) {
  const text = String(rawText || '').trim();
  if (!text || state.roleplay.isThinking) return;

  unlockSpeechForIOS();
  stopAllAudio();
  setHintDrawerOpen(false);

  dom.interimBar.hidden = true;
  dom.interimText.textContent = '';

  const scenario = getCurrentScenario();
  const activeSession = state.roleplay.sessionId;
  const historySnapshot = state.roleplay.history.slice();

  appendSellerBubble(text);

  state.roleplay.isThinking = true;
  updateDockControls();

  const thinkingNode = createThinkingBubble();
  dom.chatFeed.appendChild(thinkingNode);
  scrollChatToBottom();

  try {
    let result;
    if (hasApiKey()) {
      result = await sendRoleplayTurn({
        history: historySnapshot,
        sellerMessage: text,
        scenario,
        snacks: SNACKS,
      });
    } else {
      // Short natural pause for offline Demo Mode
      await new Promise((resolve) => setTimeout(resolve, 380));
      result = getDemoRoleplayTurn({
        sellerMessage: text,
        turnIndex: state.roleplay.turnIndex,
        scenario,
      });
    }

    if (activeSession !== state.roleplay.sessionId) return;

    thinkingNode.remove();
    state.roleplay.isThinking = false;
    state.roleplay.history.push(
      { role: 'seller', text },
      { role: 'customer', text: result.customerReplyEn }
    );
    state.roleplay.turnIndex += 1;
    updateDockControls();

    const turnUid = `${activeSession}-${state.roleplay.turnIndex}`;
    appendCoachCard(result, turnUid);
    appendTouristBubble({
      en: result.customerReplyEn,
      th: result.customerReplyTh,
      uniqueId: turnUid,
    });

    // Auto-speak tourist reply; if iOS Safari blocks async TTS, fail silently because
    // every tourist bubble has a clear 1-tap "🔊 ฟังซ้ำ" button right on it.
    if (state.autoSpeak && isTTSSupported() && result.customerReplyEn) {
      speak(result.customerReplyEn, {
        rateMode: getSpeechRate(),
        lang: getPreferredAccent(),
        onError: () => {},
      });
    }
  } catch (err) {
    if (activeSession !== state.roleplay.sessionId) return;
    thinkingNode.remove();
    state.roleplay.isThinking = false;
    updateDockControls();

    const messageTh =
      err?.userMessageTh ||
      'เกิดข้อผิดพลาดในการเชื่อมต่อ AI กรุณาลองใหม่อีกครั้งนะครับ';
    const isAuthIssue =
      err?.status === 400 ||
      err?.status === 401 ||
      err?.status === 403 ||
      /API Key|คีย์/i.test(messageTh);

    appendErrorCard(messageTh, isAuthIssue);
  }
}

function initRecognizer() {
  if (recognizer && recognizer.isListening()) {
    recognizer.cancel ? recognizer.cancel() : recognizer.stop();
  }

  if (!isSTTSupported()) {
    recognizer = null;
    updateDockControls();
    return;
  }

  recognizer = createWalkieTalkieRecognizer({
    lang: getPreferredAccent(),
    onListeningChange: (listening) => {
      state.roleplay.isListening = listening;
      updateDockControls();
      if (listening) {
        dom.interimBar.hidden = false;
        dom.interimText.textContent = 'กำลังฟัง... พูดภาษาอังกฤษได้เลย';
      } else {
        dom.interimBar.hidden = true;
      }
    },
    onInterim: (transcript) => {
      if (!transcript) return;
      dom.interimBar.hidden = false;
      dom.interimText.textContent = `กำลังฟัง: "${transcript}"`;
    },
    onFinal: (transcript) => {
      dom.interimBar.hidden = true;
      dom.interimText.textContent = '';
      const cleaned = String(transcript || '').trim();
      if (cleaned) {
        handleSellerMessage(cleaned);
      } else {
        showToast('ยังไม่ได้ยินเสียงพูด ลองกดไมค์แล้วพูดใกล้ๆ หรือพิมพ์ด้านล่างนะครับ');
      }
    },
    onError: (messageTh, code) => {
      dom.interimBar.hidden = true;
      dom.interimText.textContent = '';
      state.roleplay.isListening = false;
      updateDockControls();
      if (code !== 'aborted') {
        showToast(messageTh || 'เกิดข้อผิดพลาดกับไมโครโฟน กรุณาลองใหม่หรือพิมพ์แทนนะครับ', 3600);
      }
    },
  });

  updateDockControls();
}

// ============================================================================
// Settings Slide-Up Sheet Modal
// ============================================================================

function showApiFeedback(type, message) {
  dom.apiTestFeedback.hidden = false;
  dom.apiTestFeedback.className = `api-feedback is-${type}`;
  dom.apiTestFeedback.textContent = message;
}

function openSettingsModal() {
  dom.apiKeyInput.value = getApiKey();
  dom.apiKeyInput.type = 'password';
  dom.toggleKeyVisibility.textContent = '👁️';
  dom.toggleKeyVisibility.setAttribute('aria-pressed', 'false');
  dom.apiTestFeedback.hidden = true;

  syncApiKeyUI();
  syncAccentUI();
  syncSpeedUI();
  dom.autoSpeakToggle.checked = state.autoSpeak;

  dom.settingsBackdrop.hidden = false;
  dom.settingsCloseBtn.focus();
}

function closeSettingsModal() {
  dom.settingsBackdrop.hidden = true;
  dom.settingsBtn.focus();
}

async function handleSaveAndTestKey() {
  const candidate = dom.apiKeyInput.value.trim();
  if (!candidate) {
    showApiFeedback('err', 'กรุณาวาง Gemini API Key ก่อนกดทดสอบและบันทึกนะครับ');
    return;
  }

  dom.saveTestKeyBtn.disabled = true;
  dom.saveTestKeyBtn.textContent = '⏳ กำลังทดสอบคีย์...';
  showApiFeedback('info', 'กำลังเชื่อมต่อ Google Gemini เพื่อตรวจสอบคีย์...');

  try {
    const res = await testApiKey(candidate);
    if (res.ok) {
      setApiKey(candidate);
      syncApiKeyUI();
      showApiFeedback(
        'ok',
        res.messageTh || '✅ เชื่อมต่อสำเร็จ! บันทึกคีย์ไว้ในเครื่องแล้ว'
      );
      showToast('บันทึก Gemini API Key เรียบร้อยแล้ว');
    } else {
      showApiFeedback(
        'err',
        res.messageTh || '❌ คีย์ไม่ถูกต้องหรือไม่สามารถเชื่อมต่อได้'
      );
    }
  } catch (err) {
    showApiFeedback(
      'err',
      err?.userMessageTh || '❌ ทดสอบคีย์ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ตและคีย์อีกครั้ง'
    );
  } finally {
    dom.saveTestKeyBtn.disabled = false;
    dom.saveTestKeyBtn.textContent = 'ทดสอบและบันทึก';
  }
}

function handleSaveOnlyKey() {
  const candidate = dom.apiKeyInput.value.trim();
  if (!candidate) {
    showApiFeedback('err', 'กรุณาวาง Gemini API Key ก่อนกดบันทึกนะครับ');
    return;
  }
  setApiKey(candidate);
  syncApiKeyUI();
  showApiFeedback(
    'ok',
    '✅ บันทึกคีย์ไว้ในเครื่องแล้วครับ! ลองไปที่แท็บ "ฝึกพูด Roleplay" แล้วเริ่มคุยกับลูกค้า AI ได้เลย'
  );
  showToast('บันทึก Gemini API Key เรียบร้อยแล้ว');
}

function handleClearKey() {
  clearApiKey();
  dom.apiKeyInput.value = '';
  syncApiKeyUI();
  showApiFeedback('info', 'ลบคีย์ออกจากเครื่องแล้ว แอปกลับมาใช้โหมดทดลอง (Demo Mode)');
  showToast('ลบ API Key แล้ว');
}

// ============================================================================
// Event Wiring
// ============================================================================

function bindEvents() {
  // Warm up Safari iOS speech engine on first user gesture anywhere
  const warmUpOnce = () => {
    unlockSpeechForIOS();
  };
  document.addEventListener('pointerdown', warmUpOnce, { once: true, passive: true });

  // Bottom nav tab switching
  for (const btn of dom.navButtons) {
    btn.addEventListener('click', () => {
      switchTab(btn.dataset.tab);
    });
  }

  // Quick Speech Speed Toggle in Header
  dom.speedToggleBtn.addEventListener('click', () => {
    unlockSpeechForIOS();
    const nextMode = getSpeechRate() === 'slow' ? 'normal' : 'slow';
    setSpeechRate(nextMode);
    syncSpeedUI();
    showToast(
      nextMode === 'slow'
        ? '🐢 ปรับความเร็วเสียงเป็น "ช้า" แล้ว'
        : '🗣️ ปรับความเร็วเสียงเป็น "ปกติ" แล้ว'
    );
  });

  // Settings Modal Open / Close
  dom.settingsBtn.addEventListener('click', openSettingsModal);
  dom.bannerOpenSettings.addEventListener('click', openSettingsModal);
  dom.settingsCloseBtn.addEventListener('click', closeSettingsModal);
  dom.settingsBackdrop.addEventListener('click', (e) => {
    if (e.target === dom.settingsBackdrop) {
      closeSettingsModal();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !dom.settingsBackdrop.hidden) {
      closeSettingsModal();
    }
  });

  // API Key Controls
  dom.toggleKeyVisibility.addEventListener('click', () => {
    const showing = dom.apiKeyInput.type === 'text';
    dom.apiKeyInput.type = showing ? 'password' : 'text';
    dom.toggleKeyVisibility.textContent = showing ? '👁️' : '🙈';
    dom.toggleKeyVisibility.setAttribute('aria-pressed', String(!showing));
  });
  dom.saveTestKeyBtn.addEventListener('click', handleSaveAndTestKey);
  if (dom.saveOnlyKeyBtn) {
    dom.saveOnlyKeyBtn.addEventListener('click', handleSaveOnlyKey);
  }
  dom.clearKeyBtn.addEventListener('click', handleClearKey);

  // Sync API key UI if changed in another tab
  window.addEventListener('storage', (e) => {
    if (e.key === API_KEY_STORAGE_KEY) {
      syncApiKeyUI();
    }
  });

  // Accent Selector
  for (const btn of [dom.accentUsBtn, dom.accentGbBtn]) {
    btn.addEventListener('click', () => {
      unlockSpeechForIOS();
      setPreferredAccent(btn.dataset.accent);
      syncAccentUI();
      initRecognizer();
      showToast(
        btn.dataset.accent === 'en-GB'
          ? '🇬🇧 เปลี่ยนสำเนียงเป็นอังกฤษ (UK) แล้ว'
          : '🇺🇸 เปลี่ยนสำเนียงเป็นอเมริกัน (US) แล้ว'
      );
    });
  }

  // Speed Selector inside Settings
  for (const btn of [dom.rateNormalBtn, dom.rateSlowBtn]) {
    btn.addEventListener('click', () => {
      unlockSpeechForIOS();
      setSpeechRate(btn.dataset.rate);
      syncSpeedUI();
    });
  }

  // Auto-speak Toggle
  dom.autoSpeakToggle.addEventListener('change', () => {
    state.autoSpeak = dom.autoSpeakToggle.checked;
    setAutoSpeak(state.autoSpeak);
  });

  // Test Voice Button
  dom.testVoiceBtn.addEventListener('click', (e) => {
    speakWithButton({
      id: 'settings-voice-test',
      text: "Hello! Would you like to try a piece? It's 20 baht per bag.",
      button: e.currentTarget,
    });
  });

  // Roleplay Reset & Hints
  dom.roleplayResetBtn.addEventListener('click', () => {
    unlockSpeechForIOS();
    startScenario(state.roleplay.scenarioIndex, { speakOpening: true });
    showToast('เริ่มบทสนทนาใหม่แล้ว');
  });

  dom.toggleHintBtn.addEventListener('click', () => {
    setHintDrawerOpen(!state.roleplay.hintOpen);
  });

  dom.closeHintBtn.addEventListener('click', () => {
    setHintDrawerOpen(false);
  });

  dom.hintSpeakBtn.addEventListener('click', (e) => {
    const scenario = getCurrentScenario();
    if (!scenario?.suggestedReplyEn) return;
    speakWithButton({
      id: 'roleplay-hint-speak',
      text: scenario.suggestedReplyEn,
      button: e.currentTarget,
      compactLabel: true,
    });
  });

  dom.hintUseBtn.addEventListener('click', () => {
    const scenario = getCurrentScenario();
    if (!scenario?.suggestedReplyEn) return;
    dom.chatTextInput.value = scenario.suggestedReplyEn;
    setHintDrawerOpen(false);
    dom.chatTextInput.focus();
  });

  // Walkie-Talkie Mic Button
  dom.micBtn.addEventListener('click', () => {
    unlockSpeechForIOS();
    if (!recognizer || state.roleplay.isThinking) return;

    if (recognizer.isListening()) {
      recognizer.stop();
    } else {
      stopAllAudio();
      recognizer.start();
    }
  });

  // Fallback Text Input Form
  dom.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const message = dom.chatTextInput.value.trim();
    if (!message || state.roleplay.isThinking) return;
    dom.chatTextInput.value = '';
    handleSellerMessage(message);
  });
}

// ============================================================================
// Service Worker Registration (Relative Path for GitHub Pages + Vercel)
// ============================================================================

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Service worker registration may be skipped on unsupported origins (e.g. file://).
    });
  });
}

// ============================================================================
// Bootstrap
// ============================================================================

function init() {
  syncSpeedUI();
  syncAccentUI();
  syncApiKeyUI();

  renderSnackTabs();
  renderSnacks();
  renderPhraseFilters();
  renderPhrases();

  initRecognizer();
  startScenario(0, { speakOpening: false });

  bindEvents();
  registerServiceWorker();
}

init();
