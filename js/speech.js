/**
 * Web Speech API utilities for Snack English Coach.
 * Provides Safari iOS-safe SpeechSynthesis (TTS) and walkie-talkie SpeechRecognition (STT).
 */

export const SPEECH_RATES = { normal: 0.95, slow: 0.7 };

const RATE_STORAGE_KEY = 'snack_coach_speech_rate';
const ACCENT_STORAGE_KEY = 'snack_coach_speech_accent';

const VALID_RATES = new Set(['normal', 'slow']);
const VALID_ACCENTS = new Set(['en-US', 'en-GB']);

// In-memory fallbacks for Safari Private Browsing or restricted storage contexts.
let memoryRate = 'normal';
let memoryAccent = 'en-US';

// TTS module state.
let cachedVoices = [];
let voicesListenerAttached = false;
let iosUnlocked = false;
let activeSessionId = 0;
let activeUtterance = null;
let activeOnEnd = null;
let delayedSpeakTimer = null;
let safetyEndTimer = null;
let startupWatchdogTimer = null;
let lastCancelAt = 0;

function safeStorageGet(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Ignore storage access errors (e.g. Safari Private Mode).
  }
  return null;
}

function safeStorageSet(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage write errors and rely on in-memory fallback.
  }
}

function isIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || '';
  const maxTouchPoints = navigator.maxTouchPoints || 0;
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (platform === 'MacIntel' && maxTouchPoints > 1)
  );
}

function isSafariOrIOS() {
  if (typeof navigator === 'undefined') return false;
  if (isIOS()) return true;
  const ua = navigator.userAgent || '';
  return /Safari/i.test(ua) && !/Chrome|CriOS|Chromium|Edg|Android/i.test(ua);
}

function normalizeLangTag(lang) {
  return String(lang || '').replace(/_/g, '-').toLowerCase();
}

export function isTTSSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

export function getSpeechRate() {
  const stored = safeStorageGet(RATE_STORAGE_KEY);
  if (stored && VALID_RATES.has(stored)) {
    memoryRate = stored;
    return stored;
  }
  return memoryRate;
}

export function setSpeechRate(mode) {
  const normalized = mode === 'slow' ? 'slow' : 'normal';
  memoryRate = normalized;
  safeStorageSet(RATE_STORAGE_KEY, normalized);
  return normalized;
}

export function getPreferredAccent() {
  const stored = safeStorageGet(ACCENT_STORAGE_KEY);
  if (stored && VALID_ACCENTS.has(stored)) {
    memoryAccent = stored;
    return stored;
  }
  return memoryAccent;
}

export function setPreferredAccent(lang) {
  const normalized = lang === 'en-GB' ? 'en-GB' : 'en-US';
  memoryAccent = normalized;
  safeStorageSet(ACCENT_STORAGE_KEY, normalized);
  return normalized;
}

function loadVoices() {
  if (!isTTSSupported()) return [];
  try {
    const voices = window.speechSynthesis.getVoices();
    if (Array.isArray(voices) && voices.length > 0) {
      cachedVoices = voices;
    }
  } catch {
    // Ignore errors when reading voice list.
  }
  return cachedVoices;
}

function ensureVoicesListener() {
  if (!isTTSSupported() || voicesListenerAttached) return;
  voicesListenerAttached = true;
  loadVoices();
  try {
    const synth = window.speechSynthesis;
    if (typeof synth.addEventListener === 'function') {
      synth.addEventListener('voiceschanged', loadVoices);
    } else if ('onvoiceschanged' in synth) {
      const prev = synth.onvoiceschanged;
      synth.onvoiceschanged = (ev) => {
        loadVoices();
        if (typeof prev === 'function') prev(ev);
      };
    }
  } catch {
    // Ignore listener registration errors.
  }
}

function scoreVoice(voice, targetLang) {
  const voiceLang = normalizeLangTag(voice.lang);
  const target = normalizeLangTag(targetLang);
  const name = String(voice.name || '');

  if (!voiceLang.startsWith('en')) return -1;

  let score = 0;

  if (voiceLang === target) {
    score += 100;
  } else if (voiceLang.startsWith(target.split('-')[0])) {
    score += 30;
  }

  // Prefer natural-sounding Apple / Google / system voices for each accent.
  const preferredByAccent =
    target === 'en-gb'
      ? [
          'Daniel',
          'Martha',
          'Arthur',
          'Serena',
          'Kate',
          'Google UK English Female',
          'Google UK English Male',
          'Microsoft Libby',
          'Microsoft Ryan',
        ]
      : [
          'Samantha',
          'Ava',
          'Allison',
          'Nicky',
          'Aaron',
          'Google US English',
          'Microsoft Aria',
          'Microsoft Jenny',
        ];

  const niceFallbackVoices = ['Karen', 'Moira', 'Tessa', 'Alex'];

  for (let i = 0; i < preferredByAccent.length; i++) {
    if (name.toLowerCase().includes(preferredByAccent[i].toLowerCase())) {
      score += 60 - i * 3;
      break;
    }
  }

  for (const fallbackName of niceFallbackVoices) {
    if (name.toLowerCase().includes(fallbackName.toLowerCase())) {
      score += 20;
      break;
    }
  }

  if (/enhanced|premium|natural|neural|siri/i.test(name)) {
    score += 25;
  }

  // Avoid novelty / robotic voices when natural voices exist.
  if (/albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|kathy|organ|superstar|trinoids|whisper|wobble|zarvox/i.test(name)) {
    score -= 80;
  }

  if (voice.localService) {
    score += 5;
  }
  if (voice.default) {
    score += 3;
  }

  return score;
}

function selectBestVoice(targetLang) {
  ensureVoicesListener();
  const voices = loadVoices();
  if (!voices.length) return null;

  let bestVoice = null;
  let bestScore = -1;

  for (const voice of voices) {
    const s = scoreVoice(voice, targetLang);
    if (s > bestScore) {
      bestScore = s;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

function clearSpeakTimers() {
  if (delayedSpeakTimer !== null) {
    clearTimeout(delayedSpeakTimer);
    delayedSpeakTimer = null;
  }
  if (safetyEndTimer !== null) {
    clearTimeout(safetyEndTimer);
    safetyEndTimer = null;
  }
  if (startupWatchdogTimer !== null) {
    clearTimeout(startupWatchdogTimer);
    startupWatchdogTimer = null;
  }
}

/**
 * Warms up SpeechSynthesis inside a user gesture so Safari iOS permits
 * speech playback and populates its voice list cleanly.
 */
export function unlockSpeechForIOS() {
  if (!isTTSSupported()) return;
  ensureVoicesListener();
  loadVoices();

  const synth = window.speechSynthesis;
  try {
    if (synth.paused) {
      synth.resume();
    }
  } catch {
    // Ignore resume errors.
  }

  if (iosUnlocked) return;
  if (activeUtterance || synth.speaking || synth.pending) {
    iosUnlocked = true;
    return;
  }

  try {
    const silent = new window.SpeechSynthesisUtterance(' ');
    silent.volume = 0;
    silent.rate = 1;
    silent.lang = getPreferredAccent();
    silent.onend = () => {
      loadVoices();
    };
    silent.onerror = () => {};
    synth.speak(silent);
    iosUnlocked = true;
  } catch {
    // Ignore unlock errors on platforms that disallow empty utterances.
  }
}

export function stopSpeaking() {
  activeSessionId += 1;
  clearSpeakTimers();

  const hadActiveUtterance = Boolean(activeUtterance);
  const pendingOnEnd = activeOnEnd;
  activeUtterance = null;
  activeOnEnd = null;

  if (isTTSSupported()) {
    try {
      const synth = window.speechSynthesis;
      if (hadActiveUtterance || synth.speaking || synth.pending) {
        synth.cancel();
        lastCancelAt = Date.now();
      }
    } catch {
      // Ignore cancel errors.
    }
  }

  if (typeof pendingOnEnd === 'function') {
    try {
      pendingOnEnd();
    } catch {
      // Ignore callback errors during cleanup.
    }
  }
}

export function speak(text, { rateMode, lang, onStart, onEnd, onError } = {}) {
  const cleanText = String(text ?? '').trim();

  if (!isTTSSupported()) {
    if (typeof onError === 'function') {
      onError(new Error('เบราว์เซอร์นี้ไม่รองรับการอ่านออกเสียง'));
    }
    return { cancel() {} };
  }

  if (!cleanText) {
    if (typeof onEnd === 'function') {
      onEnd();
    }
    return { cancel() {} };
  }

  ensureVoicesListener();

  const synth = window.speechSynthesis;
  const wasSpeaking = Boolean(
    activeUtterance || delayedSpeakTimer !== null || synth.speaking || synth.pending
  );

  // Stop any existing speech cleanly before starting the new utterance.
  if (wasSpeaking) {
    stopSpeaking();
  }

  const sessionId = ++activeSessionId;
  const targetLang = VALID_ACCENTS.has(lang) ? lang : getPreferredAccent();

  let rate;
  if (typeof rateMode === 'number' && Number.isFinite(rateMode)) {
    rate = Math.min(1.5, Math.max(0.5, rateMode));
  } else {
    const resolvedMode = VALID_RATES.has(rateMode) ? rateMode : getSpeechRate();
    rate = SPEECH_RATES[resolvedMode];
  }

  let hasStarted = false;
  let hasFinished = false;

  const finalize = (triggerEnd = true) => {
    if (hasFinished) return;
    hasFinished = true;
    clearSpeakTimers();
    if (activeSessionId === sessionId) {
      activeUtterance = null;
      activeOnEnd = null;
    }
    if (triggerEnd && typeof onEnd === 'function') {
      try {
        onEnd();
      } catch {
        // Ignore user callback errors.
      }
    }
  };

  activeOnEnd = () => finalize(true);

  const estimatedDurationMs = Math.min(
    45000,
    Math.max(5500, Math.ceil((cleanText.length / (10 * rate)) * 1000) + 4500)
  );

  const armSafetyTimer = (delayMs) => {
    if (safetyEndTimer !== null) {
      clearTimeout(safetyEndTimer);
    }
    safetyEndTimer = setTimeout(() => {
      if (sessionId !== activeSessionId || hasFinished) return;
      // Guard against Safari iOS occasionally dropping onend.
      if (!synth.speaking && !synth.pending) {
        finalize(true);
      } else {
        // Still actively speaking a longer phrase; give a short extra grace window.
        safetyEndTimer = setTimeout(() => {
          if (sessionId !== activeSessionId || hasFinished) return;
          finalize(true);
        }, 4000);
      }
    }, delayMs);
  };

  const utterance = new window.SpeechSynthesisUtterance(cleanText);
  utterance.lang = targetLang;
  utterance.rate = rate;
  utterance.pitch = 1.0;
  utterance.volume = 1.0;

  const voice = selectBestVoice(targetLang);
  if (voice) {
    utterance.voice = voice;
    // Match the chosen voice's lang tag on iOS to prevent voice fallback glitches.
    if (voice.lang) {
      utterance.lang = voice.lang;
    }
  }

  // Keep a module reference to prevent WebKit/Chromium GC before onend fires.
  activeUtterance = utterance;

  utterance.onstart = () => {
    if (sessionId !== activeSessionId || hasFinished) return;
    hasStarted = true;
    iosUnlocked = true;
    if (startupWatchdogTimer !== null) {
      clearTimeout(startupWatchdogTimer);
      startupWatchdogTimer = null;
    }
    armSafetyTimer(estimatedDurationMs);
    if (typeof onStart === 'function') {
      try {
        onStart();
      } catch {
        // Ignore callback errors.
      }
    }
  };

  utterance.onend = () => {
    if (sessionId !== activeSessionId || hasFinished) return;
    finalize(true);
  };

  utterance.onerror = (event) => {
    if (sessionId !== activeSessionId || hasFinished) return;
    const code = event?.error || '';
    if (code === 'canceled' || code === 'interrupted') {
      finalize(true);
      return;
    }
    finalize(false);
    if (typeof onError === 'function') {
      try {
        onError(event || new Error('เกิดข้อผิดพลาดในการเล่นเสียง'));
      } catch {
        // Ignore callback errors.
      }
    }
  };

  const startPlayback = () => {
    if (sessionId !== activeSessionId || hasFinished) return;
    try {
      if (synth.paused) {
        synth.resume();
      }
      synth.speak(utterance);
      armSafetyTimer(estimatedDurationMs);

      // Watchdog for Safari iOS blocking async auto-speak without firing onstart/onerror.
      startupWatchdogTimer = setTimeout(() => {
        if (sessionId !== activeSessionId || hasFinished || hasStarted) return;
        if (!synth.speaking && !synth.pending) {
          finalize(true);
        }
      }, 1800);
    } catch (err) {
      finalize(false);
      if (typeof onError === 'function') {
        onError(err);
      }
    }
  };

  // On Safari/iOS, calling speak() synchronously right after cancel() while
  // speech was active can silently drop the new utterance. Delay briefly ONLY
  // when active speech was just canceled so fresh taps stay in-gesture.
  const recentlyCanceled = Date.now() - lastCancelAt < 100;
  if ((wasSpeaking || recentlyCanceled) && isSafariOrIOS()) {
    delayedSpeakTimer = setTimeout(() => {
      delayedSpeakTimer = null;
      startPlayback();
    }, 70);
  } else {
    startPlayback();
  }

  return {
    cancel() {
      if (sessionId === activeSessionId) {
        stopSpeaking();
      }
    },
  };
}

// ---------------------------------------------------------------------------
// SpeechRecognition (Walkie-Talkie mode for Safari iOS & modern browsers)
// ---------------------------------------------------------------------------

const STT_ERROR_MESSAGES_TH = {
  'not-allowed':
    'ไม่ได้รับอนุญาตให้ใช้ไมโครโฟน กรุณาเปิดสิทธิ์ไมค์ใน Safari หรือพิมพ์ภาษาอังกฤษด้านล่างแทนครับ',
  'service-not-allowed':
    'เบราว์เซอร์ไม่อนุญาตให้ใช้ระบบรู้จำเสียง ลองเปิด Dictation ในตั้งค่าเครื่อง หรือพิมพ์ข้อความด้านล่างแทนครับ',
  'audio-capture':
    'ไม่พบไมโครโฟน หรือไมค์กำลังถูกแอปอื่นใช้งานอยู่ กรุณาตรวจสอบแล้วลองใหม่อีกครั้งครับ',
  'no-speech':
    'ไม่ได้ยินเสียงพูด ลองกดปุ่มไมค์แล้วพูดภาษาอังกฤษใกล้ๆ โทรศัพท์อีกครั้งครับ',
  network:
    'เชื่อมต่ออินเทอร์เน็ตไม่ได้ ระบบฟังเสียงต้องใช้เน็ต กรุณาลองใหม่หรือพิมพ์ข้อความแทนครับ',
  aborted: 'หยุดการฟังเสียงแล้วครับ',
};

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export function isSTTSupported() {
  return Boolean(getSpeechRecognitionCtor());
}

export function createWalkieTalkieRecognizer({
  lang = 'en-US',
  onListeningChange,
  onInterim,
  onFinal,
  onError,
} = {}) {
  let recognition = null;
  let listening = false;
  let userStopped = false;
  let finalTranscript = '';
  let interimTranscript = '';
  let hasEmittedFinal = false;
  let hadError = false;
  let activeRunId = 0;
  let stopFallbackTimer = null;

  const clearStopTimer = () => {
    if (stopFallbackTimer !== null) {
      clearTimeout(stopFallbackTimer);
      stopFallbackTimer = null;
    }
  };

  const setListeningState = (next) => {
    if (listening === next) return;
    listening = next;
    if (typeof onListeningChange === 'function') {
      try {
        onListeningChange(next);
      } catch {
        // Ignore callback errors.
      }
    }
  };

  const getCombinedTranscript = () =>
    [finalTranscript, interimTranscript].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();

  const emitError = (code) => {
    const messageTh =
      STT_ERROR_MESSAGES_TH[code] ||
      'เกิดข้อผิดพลาดในการฟังเสียง ลองกดพูดอีกครั้งหรือพิมพ์ข้อความด้านล่างแทนครับ';
    if (typeof onError === 'function') {
      try {
        onError(messageTh, code);
      } catch {
        // Ignore callback errors.
      }
    }
  };

  const detachRecognition = (rec) => {
    if (!rec) return;
    rec.onstart = null;
    rec.onresult = null;
    rec.onerror = null;
    rec.onend = null;
  };

  const finishRun = (runId) => {
    if (runId !== activeRunId) return;
    clearStopTimer();
    detachRecognition(recognition);
    recognition = null;
    setListeningState(false);

    const combined = getCombinedTranscript();
    if (!hasEmittedFinal) {
      if (combined) {
        hasEmittedFinal = true;
        if (typeof onFinal === 'function') {
          try {
            onFinal(combined);
          } catch {
            // Ignore callback errors.
          }
        }
      } else if (userStopped && !hadError) {
        emitError('no-speech');
      }
    }
  };

  const start = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      emitError('service-not-allowed');
      return false;
    }

    // Guard against double-start (InvalidStateError).
    if (listening) {
      return false;
    }

    // Stop active TTS first so iOS doesn't hit an audio-session conflict or record itself.
    stopSpeaking();

    const runId = ++activeRunId;
    clearStopTimer();
    userStopped = false;
    finalTranscript = '';
    interimTranscript = '';
    hasEmittedFinal = false;
    hadError = false;

    const rec = new Ctor();
    recognition = rec;

    const resolvedLang =
      typeof lang === 'function' ? lang() : lang || getPreferredAccent();
    rec.lang = resolvedLang;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    // Continuous mode on iOS Safari can duplicate results or fail silently;
    // desktop browsers benefit from continuous walkie-talkie capture until Stop.
    rec.continuous = !isIOS();

    rec.onstart = () => {
      if (runId !== activeRunId) return;
      setListeningState(true);
    };

    rec.onresult = (event) => {
      if (runId !== activeRunId) return;
      const results = event?.results;
      if (!results) return;

      // Rebuild from index 0 to avoid iOS/Android duplicate transcript bugs.
      const finals = [];
      const interims = [];
      for (let i = 0; i < results.length; i += 1) {
        const res = results[i];
        const alt = res && res[0] ? String(res[0].transcript || '').trim() : '';
        if (!alt) continue;
        if (res.isFinal) {
          finals.push(alt);
        } else {
          interims.push(alt);
        }
      }

      finalTranscript = finals.join(' ').trim();
      interimTranscript = interims.join(' ').trim();

      const combined = getCombinedTranscript();
      if (combined && typeof onInterim === 'function') {
        try {
          onInterim(combined);
        } catch {
          // Ignore callback errors.
        }
      }
    };

    rec.onerror = (event) => {
      if (runId !== activeRunId) return;
      const code = String(event?.error || 'unknown');
      const captured = getCombinedTranscript();

      // If we already captured speech before a benign stop/silence error,
      // preserve the user's words and let onend emit them cleanly.
      if (captured && (code === 'no-speech' || code === 'aborted')) {
        return;
      }

      // If the user intentionally tapped stop and we have no speech, let finishRun handle it.
      if (userStopped && code === 'aborted') {
        return;
      }

      hadError = true;
      emitError(code);
    };

    rec.onend = () => {
      finishRun(runId);
    };

    try {
      setListeningState(true);
      rec.start();
      return true;
    } catch (err) {
      const errName = String(err?.name || '');
      detachRecognition(rec);
      recognition = null;
      setListeningState(false);

      if (errName === 'NotAllowedError' || errName === 'SecurityError') {
        emitError('not-allowed');
      } else if (errName !== 'InvalidStateError') {
        emitError('audio-capture');
      }
      return false;
    }
  };

  const stop = () => {
    if (!listening && !recognition) {
      return false;
    }

    const runId = activeRunId;
    userStopped = true;

    try {
      recognition?.stop();
    } catch {
      finishRun(runId);
      return true;
    }

    // Fallback in case Safari iOS never fires onend after stop().
    clearStopTimer();
    stopFallbackTimer = setTimeout(() => {
      if (runId !== activeRunId) return;
      try {
        recognition?.abort();
      } catch {
        // Ignore abort errors.
      }
      finishRun(runId);
    }, 1200);

    return true;
  };

  const cancel = () => {
    const wasActive = Boolean(listening || recognition);
    activeRunId += 1;
    clearStopTimer();

    const rec = recognition;
    recognition = null;
    detachRecognition(rec);

    userStopped = false;
    finalTranscript = '';
    interimTranscript = '';
    hasEmittedFinal = false;
    hadError = false;

    if (rec) {
      try {
        rec.abort();
      } catch {
        // Ignore abort errors on already-stopped recognition instances.
      }
    }

    setListeningState(false);
    return wasActive;
  };

  const toggle = () => {
    if (listening) {
      return stop();
    }
    return start();
  };

  return {
    start,
    stop,
    cancel,
    toggle,
    isListening: () => listening,
    isSupported: () => isSTTSupported(),
  };
}
