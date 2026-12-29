/**
 * Gemini REST API client & offline Demo Mode engine for Snack English Coach.
 * Stores the user's Gemini API key strictly in browser localStorage (never hardcoded).
 */

export const API_KEY_STORAGE_KEY = 'snack_coach_gemini_api_key';
export const MODEL_STORAGE_KEY = 'snack_coach_gemini_model';
export const DEFAULT_GEMINI_MODEL = 'gemini-helium';
export const FALLBACK_GEMINI_MODELS = [
  'gemini-helium',
  'gemini-4-hydrogen',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-3.1-flash-lite',
];

const GEMINI_INTERACTIONS_URL =
  'https://generativelanguage.googleapis.com/v1/interactions';
const REQUEST_TIMEOUT_MS = 25000;
const TEST_TIMEOUT_MS = 15000;

const DEPRECATED_MODEL_PREFIXES = ['gemini-2.5-', 'gemini-2.0-', 'gemini-1.5-', 'gemini-1.0-'];

// In-memory fallbacks when localStorage is unavailable (e.g. Safari Private Mode).
let memoryApiKey = '';
let memoryModel = DEFAULT_GEMINI_MODEL;

const DEFAULT_STALL_MENU_SUMMARY = [
  '1. ข้าวเม่าทอด — Fried banana coated with crispy rice (~20 baht/bag)',
  '2. ขนมดอกโดน — Southern Thai sweet coconut pancake (~20 baht/bag)',
  '3. หัวมันกวนทอด — Fried sweet cassava balls: Made from grated cassava, coconut milk, and sugar, then deep-fried (~20 baht/bag)',
  '4. ข้าวเหนียวขาวและข้าวเหนียวดำกวนทอด — Fried sweet sticky rice cakes, white and black (~20 baht/bag)',
  '5. ขนมมดทอด — Crispy fried sweet rice balls with mung bean filling: Stuffed with sweet yellow split mung beans (~20 baht/bag)',
];

const ROLEPLAY_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    customerReplyEn: {
      type: 'string',
      description: '1-2 short natural sentences from a friendly foreign tourist.',
    },
    customerReplyTh: {
      type: 'string',
      description: 'Concise natural Thai translation of customerReplyEn.',
    },
    understood: {
      type: 'boolean',
      description: 'True if the tourist could reasonably understand the seller.',
    },
    feedbackTh: {
      type: 'string',
      description: 'Short encouraging Thai coaching feedback (1-2 sentences).',
    },
    betterPhraseEn: {
      type: 'string',
      description: 'A natural, simple street-vendor English phrase the seller could say.',
    },
    betterPhraseReadingTh: {
      type: 'string',
      description: 'Easy-to-read Thai phonetic reading (คำอ่านภาษาไทย) of betterPhraseEn.',
    },
  },
  required: [
    'customerReplyEn',
    'customerReplyTh',
    'understood',
    'feedbackTh',
    'betterPhraseEn',
    'betterPhraseReadingTh',
  ],
};

function safeStorageGet(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(key);
    }
  } catch {
    // Ignore storage access errors (Safari Private Mode / SecurityError).
  }
  return null;
}

function safeStorageSet(key, value) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage write errors and keep in-memory copy.
  }
}

function safeStorageRemove(key) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage remove errors.
  }
}

function createUserError(messageTh, { status = null, cause = null } = {}) {
  const err = new Error(messageTh);
  err.userMessageTh = messageTh;
  if (status !== null) {
    err.status = status;
  }
  if (cause !== null) {
    err.cause = cause;
  }
  return err;
}

function isDeprecatedModel(modelName) {
  const lower = String(modelName || '').trim().toLowerCase();
  return DEPRECATED_MODEL_PREFIXES.some((prefix) => lower.startsWith(prefix));
}

function getConfiguredModel() {
  const stored = safeStorageGet(MODEL_STORAGE_KEY);
  const trimmed = String(stored || '').trim();
  if (trimmed && !isDeprecatedModel(trimmed)) {
    memoryModel = trimmed;
    return trimmed;
  }
  if (trimmed && isDeprecatedModel(trimmed)) {
    safeStorageRemove(MODEL_STORAGE_KEY);
  }
  if (memoryModel && !isDeprecatedModel(memoryModel)) {
    return memoryModel;
  }
  memoryModel = DEFAULT_GEMINI_MODEL;
  return DEFAULT_GEMINI_MODEL;
}

function setConfiguredModel(modelName) {
  const trimmed = String(modelName || '').trim();
  if (!trimmed || isDeprecatedModel(trimmed)) return;
  memoryModel = trimmed;
  safeStorageSet(MODEL_STORAGE_KEY, trimmed);
}

function getCandidateModels() {
  const preferred = getConfiguredModel();
  const list = [preferred, ...FALLBACK_GEMINI_MODELS];
  return Array.from(new Set(list.filter(Boolean)));
}

export function getApiKey() {
  const stored = safeStorageGet(API_KEY_STORAGE_KEY);
  if (stored !== null) {
    const trimmed = stored.trim();
    memoryApiKey = trimmed;
    return trimmed;
  }
  return memoryApiKey;
}

export function setApiKey(key) {
  const trimmed = String(key ?? '').trim();
  memoryApiKey = trimmed;
  if (!trimmed) {
    safeStorageRemove(API_KEY_STORAGE_KEY);
    return '';
  }
  safeStorageSet(API_KEY_STORAGE_KEY, trimmed);
  return trimmed;
}

export function clearApiKey() {
  memoryApiKey = '';
  safeStorageRemove(API_KEY_STORAGE_KEY);
}

export function hasApiKey() {
  return getApiKey().length > 0;
}

function extractApiErrorDetail(errorBodyText = '') {
  try {
    const parsed = JSON.parse(String(errorBodyText || ''));
    const msg = parsed?.error?.message || parsed?.message || '';
    return String(msg).trim();
  } catch {
    return String(errorBodyText || '').trim();
  }
}

function isModelUnavailableError(status, errorBodyText = '') {
  const lower = extractApiErrorDetail(errorBodyText).toLowerCase();
  if (status === 404) return true;
  if (
    status === 400 &&
    (lower.includes('model') &&
      (lower.includes('not found') ||
        lower.includes('not supported') ||
        lower.includes('invalid') ||
        lower.includes('unavailable') ||
        lower.includes('deprecated')))
  ) {
    return true;
  }
  return false;
}

function mapHttpErrorMessageTh(status, errorBodyText = '') {
  const detail = extractApiErrorDetail(errorBodyText);
  const lower = detail.toLowerCase();

  if (
    lower.includes('verify') ||
    lower.includes('verification') ||
    lower.includes('free tier') ||
    lower.includes('billing')
  ) {
    return `โปรเจกต์ Google AI Studio นี้อาจยังต้องยืนยันตัวตนหรือเปิดสิทธิ์ใช้งาน Free Tier/Billing ก่อน (${status}) กรุณาตรวจสอบที่ aistudio.google.com ครับ`;
  }
  if (
    status === 401 ||
    status === 403 ||
    (status === 400 &&
      (lower.includes('api key') ||
        lower.includes('api_key') ||
        lower.includes('unauthenticated') ||
        lower.includes('permission')))
  ) {
    return 'API Key ไม่ถูกต้อง ถูกจำกัดสิทธิ์ หรือถูกเพิกถอนแล้ว กรุณาตรวจสอบหรือสร้างคีย์ใหม่จาก Google AI Studio ครับ';
  }
  if (status === 400) {
    return 'คำขอไม่ถูกต้อง (400) กรุณาลองใหม่อีกครั้งครับ';
  }
  if (status === 404) {
    return 'ไม่พบโมเดล Gemini ที่โปรเจกต์นี้ใช้งานได้ (404) กรุณาตรวจสอบโปรเจกต์และสิทธิ์โมเดลใน Google AI Studio ครับ';
  }
  if (status === 429) {
    return 'ใช้งานเกินโควต้าชั่วคราว (429) กรุณารอสักครู่แล้วลองใหม่อีกครั้งครับ';
  }
  if (status >= 500) {
    return 'ระบบ Gemini ขัดข้องชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้งครับ';
  }
  return `เชื่อมต่อ Gemini ไม่สำเร็จ (รหัส ${status}) กรุณาลองใหม่อีกครั้งครับ`;
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw createUserError(
        'การเชื่อมต่อใช้เวลานานเกินไป กรุณาตรวจสอบสัญญาณอินเทอร์เน็ตแล้วลองใหม่ครับ',
        { cause: err }
      );
    }
    throw createUserError(
      'เชื่อมต่ออินเทอร์เน็ตไม่ได้ กรุณาตรวจสอบเน็ตหรือลองใช้โหมดทดลอง (Demo Mode) แทนครับ',
      { cause: err }
    );
  } finally {
    clearTimeout(timer);
  }
}

async function callInteractionsWithFallback({ apiKey, buildPayload, timeoutMs }) {
  const candidates = getCandidateModels();
  let lastStatus = null;
  let lastBodyText = '';

  for (let i = 0; i < candidates.length; i += 1) {
    const model = candidates[i];
    const response = await fetchWithTimeout(
      GEMINI_INTERACTIONS_URL,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify(buildPayload(model)),
      },
      timeoutMs
    );

    if (response.ok) {
      setConfiguredModel(model);
      const apiJson = await response.json();
      return { model, apiJson };
    }

    let bodyText = '';
    try {
      bodyText = await response.text();
    } catch {
      // Ignore body read error.
    }

    lastStatus = response.status;
    lastBodyText = bodyText;

    // If this model is unavailable on the user's project/tier, try the next fallback model.
    if (isModelUnavailableError(response.status, bodyText) && i < candidates.length - 1) {
      continue;
    }

    throw createUserError(mapHttpErrorMessageTh(response.status, bodyText), {
      status: response.status,
    });
  }

  throw createUserError(mapHttpErrorMessageTh(lastStatus || 404, lastBodyText), {
    status: lastStatus || 404,
  });
}

export async function testApiKey(apiKey) {
  const candidateKey = String(apiKey ?? getApiKey()).trim();
  if (!candidateKey) {
    return {
      ok: false,
      messageTh: 'กรุณากรอก Gemini API Key ก่อนกดทดสอบครับ',
    };
  }

  try {
    const { model } = await callInteractionsWithFallback({
      apiKey: candidateKey,
      timeoutMs: TEST_TIMEOUT_MS,
      buildPayload: (modelName) => ({
        model: modelName,
        input: 'Reply with OK',
        generation_config: {
          max_output_tokens: 64,
        },
        store: false,
      }),
    });

    return {
      ok: true,
      messageTh: `เชื่อมต่อ Gemini API สำเร็จ! (${model}) พร้อมฝึกพูดโต้ตอบกับลูกค้า AI แล้วครับ`,
    };
  } catch (err) {
    return {
      ok: false,
      messageTh:
        err?.userMessageTh ||
        'เชื่อมต่ออินเทอร์เน็ตไม่ได้ กรุณาตรวจสอบสัญญาณเน็ตแล้วลองใหม่ครับ',
    };
  }
}

function buildSystemInstruction(scenario, snacks) {
  let menuLines = DEFAULT_STALL_MENU_SUMMARY;
  if (Array.isArray(snacks) && snacks.length > 0) {
    menuLines = snacks.map((snack, index) => {
      const nameTh = snack.thaiName || '';
      const nameEn = snack.englishName || '';
      const descEn = snack.englishDesc ? ` — ${snack.englishDesc}` : '';
      const price = snack.samplePrice ? ` (${snack.samplePrice})` : ' (~20 baht/bag)';
      return `${index + 1}. ${nameTh} — ${nameEn}${descEn}${price}`;
    });
  }

  const scenarioBlock = scenario
    ? [
        '',
        'Current Practice Scenario:',
        `- Scenario: ${scenario.titleTh || scenario.id || 'Street snack stall practice'}`,
        scenario.customerOpeningEn
          ? `- Customer opening line: "${scenario.customerOpeningEn}"`
          : '',
        scenario.hintTh ? `- Seller practice focus (Thai): ${scenario.hintTh}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  return [
    'You are playing TWO roles simultaneously for "Snack English Coach", a mobile app helping a Thai street-food vendor practice selling 5 traditional Thai fried snacks to foreign tourists.',
    '',
    'The stall sells these exact 5 Thai snacks (about 20 baht per bag):',
    ...menuLines,
    scenarioBlock,
    '',
    'ROLE 1 — Friendly Foreign Tourist Customer:',
    '- Stay completely in character as a warm, polite, curious foreign tourist buying snacks at this Thai street stall.',
    '- React naturally to what the vendor actually said (ask what it tastes like, ask price, ask to try a piece, accept waiting 5 minutes for a fresh batch, order 1–3 bags, pay, thank them, etc.).',
    '- Keep customerReplyEn short, clear, and realistic: 1 to 2 simple English sentences suitable for a beginner Thai vendor.',
    '- Provide customerReplyTh as a concise, natural Thai translation of customerReplyEn.',
    '',
    'ROLE 2 — Encouraging Thai English Coach:',
    '- Set understood = true if a tourist would reasonably understand the vendor (be generous with minor grammar mistakes or voice-to-text typos). Set understood = false only if the message is very unclear or completely unrelated.',
    '- Write feedbackTh in warm, practical, encouraging Thai (1–2 short sentences): praise what worked and give one tiny actionable tip if needed.',
    '- Write betterPhraseEn as a natural, easy-to-speak street-vendor English version of what the vendor meant to say (1 short sentence).',
    '- Write betterPhraseReadingTh as an easy-to-read Thai phonetic reading (คำอ่านภาษาไทย) of betterPhraseEn with clear spacing/hyphens so a Thai speaker can read it aloud right away.',
    '',
    'Return ONLY a valid JSON object matching the required schema.',
  ].join('\n');
}

function normalizeHistoryToSteps(history, sellerMessage) {
  const steps = [];

  const pushStep = (type, text) => {
    const clean = String(text || '').trim();
    if (!clean) return;
    const prev = steps[steps.length - 1];
    if (prev && prev.type === type) {
      prev.content[0].text = `${prev.content[0].text}\n${clean}`;
    } else {
      steps.push({
        type,
        content: [{ type: 'text', text: clean }],
      });
    }
  };

  const recentHistory = Array.isArray(history) ? history.slice(-12) : [];

  for (const item of recentHistory) {
    if (!item || typeof item !== 'object') continue;

    const rawRole = String(item.role || item.sender || '').toLowerCase();
    const isModel =
      rawRole === 'model' ||
      rawRole === 'assistant' ||
      rawRole === 'customer' ||
      rawRole === 'tourist' ||
      rawRole === 'ai';

    const text =
      item.text ??
      item.en ??
      item.customerReplyEn ??
      item.content ??
      item.parts?.[0]?.text ??
      '';

    pushStep(isModel ? 'model_output' : 'user_input', text);
  }

  // Ensure the conversation history begins with a user_input step.
  if (steps.length > 0 && steps[0].type === 'model_output') {
    steps.unshift({
      type: 'user_input',
      content: [
        {
          type: 'text',
          text: '[The tourist walks up to the Thai snack stall and starts talking.]',
        },
      ],
    });
  }

  pushStep('user_input', `Seller says: "${sellerMessage}"`);
  return steps;
}

function extractResponseText(apiJson) {
  // 1. Interactions API v1 schema: `steps` array with `model_output` steps.
  if (Array.isArray(apiJson?.steps)) {
    const modelOutputSteps = apiJson.steps.filter(
      (step) => step && step.type === 'model_output' && Array.isArray(step.content)
    );
    if (modelOutputSteps.length > 0) {
      const texts = [];
      for (const step of modelOutputSteps) {
        for (const item of step.content) {
          if (item && item.type === 'text' && typeof item.text === 'string') {
            texts.push(item.text);
          }
        }
      }
      if (texts.length > 0) {
        return texts.join('\n').trim();
      }
    }
  }

  // 2. Fallback: legacy Interactions `outputs` array.
  if (Array.isArray(apiJson?.outputs)) {
    const texts = apiJson.outputs
      .filter((out) => out && out.type === 'text' && typeof out.text === 'string')
      .map((out) => out.text);
    if (texts.length > 0) {
      return texts.join('\n').trim();
    }
  }

  // 3. Fallback: classic `candidates` structure.
  const parts = apiJson?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const visibleParts = parts
      .filter((part) => part && !part.thought && typeof part.text === 'string')
      .map((part) => part.text);
    if (visibleParts.length > 0) {
      return visibleParts.join('\n').trim();
    }
  }

  return '';
}

function parseJsonWithFallback(rawText) {
  const cleaned = String(rawText || '').trim();
  if (!cleaned) {
    throw new Error('Empty model response');
  }

  // 1. Direct JSON parse.
  try {
    return JSON.parse(cleaned);
  } catch {
    // Continue to fence stripping.
  }

  // 2. Strip markdown code fences (```json ... ``` or ``` ... ```).
  const unfenced = cleaned
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(unfenced);
  } catch {
    // Continue to substring extraction.
  }

  // 3. Extract the outermost JSON object block.
  const firstBrace = unfenced.indexOf('{');
  const lastBrace = unfenced.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = unfenced.slice(firstBrace, lastBrace + 1);
    return JSON.parse(candidate);
  }

  throw new Error('Could not parse JSON from Gemini response');
}

function normalizeRoleplayResult(parsed, fallbackSellerMessage = '') {
  const customerReplyEn = String(parsed?.customerReplyEn || '').trim();
  const customerReplyTh = String(parsed?.customerReplyTh || '').trim();
  const understood =
    typeof parsed?.understood === 'boolean' ? parsed.understood : true;
  const feedbackTh = String(parsed?.feedbackTh || '').trim();
  const betterPhraseEn = String(parsed?.betterPhraseEn || '').trim();
  const betterPhraseReadingTh = String(parsed?.betterPhraseReadingTh || '').trim();

  return {
    customerReplyEn:
      customerReplyEn || 'That sounds delicious! How much is one bag?',
    customerReplyTh: customerReplyTh || 'ฟังดูน่าอร่อยมากเลย! ถุงละเท่าไหร่ครับ?',
    understood,
    feedbackTh:
      feedbackTh || 'สื่อสารได้ดีเลยครับ ลองพูดช้าๆ ชัดๆ แบบนี้ต่อไปได้เลย!',
    betterPhraseEn:
      betterPhraseEn ||
      (fallbackSellerMessage
        ? "It's 20 baht per bag. Would you like to try a piece?"
        : "Hello! It's 20 baht per bag."),
    betterPhraseReadingTh:
      betterPhraseReadingTh ||
      'อิทส์ ทเวน-ตี้ บาท เพอร์ แบ็ก วุด ยู ไลค์ ทู ทาย อะ พีซ?',
  };
}

export async function sendRoleplayTurn({
  history = [],
  sellerMessage,
  scenario = null,
  snacks = [],
} = {}) {
  const cleanMessage = String(sellerMessage ?? '').trim();
  if (!cleanMessage) {
    throw createUserError('กรุณาพูดหรือพิมพ์ภาษาอังกฤษก่อนส่งนะครับ');
  }

  const apiKey = getApiKey();
  if (!apiKey) {
    throw createUserError(
      'ยังไม่ได้ใส่ Gemini API Key กรุณาตั้งค่าคีย์ก่อน หรือใช้โหมดทดลอง (Demo Mode) ครับ'
    );
  }

  const systemInstruction = buildSystemInstruction(scenario, snacks);
  const inputSteps = normalizeHistoryToSteps(history, cleanMessage);

  let apiJson;
  try {
    const result = await callInteractionsWithFallback({
      apiKey,
      timeoutMs: REQUEST_TIMEOUT_MS,
      buildPayload: (modelName) => ({
        model: modelName,
        system_instruction: systemInstruction,
        input: inputSteps,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ROLEPLAY_RESPONSE_SCHEMA,
        },
        generation_config: {
          max_output_tokens: 2048,
        },
        store: false,
      }),
    });
    apiJson = result.apiJson;
  } catch (err) {
    if (err?.userMessageTh) {
      throw err;
    }
    throw createUserError('อ่านคำตอบจาก Gemini ไม่สำเร็จ กรุณาลองใหม่อีกครั้งครับ', {
      cause: err,
    });
  }

  const rawText = extractResponseText(apiJson);
  if (!rawText) {
    throw createUserError('AI ไม่ได้ส่งข้อความตอบกลับ ลองพูดหรือส่งใหม่อีกครั้งครับ');
  }

  try {
    const parsed = parseJsonWithFallback(rawText);
    return normalizeRoleplayResult(parsed, cleanMessage);
  } catch (err) {
    throw createUserError('รูปแบบคำตอบจาก AI ผิดพลาดชั่วคราว กรุณาลองส่งใหม่อีกครั้งครับ', {
      cause: err,
    });
  }
}

// ---------------------------------------------------------------------------
// Offline Demo Mode (no API key required)
// ---------------------------------------------------------------------------

export function getDemoRoleplayTurn({
  sellerMessage = '',
  turnIndex = 0,
  scenario = null,
} = {}) {
  const clean = String(sellerMessage ?? '').trim();
  const lower = clean.toLowerCase();
  const latinLetters = (clean.match(/[a-zA-Z]/g) || []).length;

  // Unclear or non-English input -> gentle encouraging coaching.
  if (latinLetters < 2) {
    const suggested =
      scenario?.suggestedReplyEn ||
      "It's crispy outside, soft and sweet inside. It's 20 baht per bag.";
    return {
      customerReplyEn:
        'Sorry, I did not catch that! Could you tell me what this snack is?',
      customerReplyTh:
        'ขอโทษครับ ฟังไม่ทัน ช่วยบอกอีกทีได้ไหมครับว่าขนมนี้คืออะไร?',
      understood: false,
      feedbackTh:
        'ลองพูดเป็นภาษาอังกฤษสั้นๆ ช้าๆ ดูนะครับ กดดูตัวอย่างคำตอบด้านล่างแล้วอ่านตามได้เลย!',
      betterPhraseEn: suggested,
      betterPhraseReadingTh:
        suggested === scenario?.suggestedReplyEn
          ? 'ลองกดปุ่มฟังเสียงแล้วพูดตามทีละคำได้เลยครับ'
          : 'อิทส์ คริส-ปี้ เอาท์-ไซด์ ซอฟท์ แอนด์ สวีท อิน-ไซด์ อิทส์ ทเวน-ตี้ บาท เพอร์ แบ็ก',
    };
  }

  // 1. Reserved / out of stock / waiting for fresh batch.
  if (
    /\b(reserv\w*|another|booked|taken|sold\s*out|wait|minute|min|frying|fresh|batch|sorry|finish\w*)\b/.test(
      lower
    )
  ) {
    return {
      customerReplyEn:
        "Oh, no problem at all! I don't mind waiting 5 minutes for a hot fresh bag.",
      customerReplyTh:
        'อ๋อ ไม่เป็นไรเลยครับ! ผมรอ 5 นาทีเพื่อเอาถุงที่ทอดใหม่ๆ ร้อนๆ ได้ครับ',
      understood: true,
      feedbackTh:
        'เยี่ยมมากครับ! แจ้งลูกค้าเรื่องจองหรือให้รอทอดใหม่ได้สุภาพและชัดเจนมาก',
      betterPhraseEn:
        "Sorry, this one is already reserved. I'm frying a fresh batch, please wait 5 minutes.",
      betterPhraseReadingTh:
        'ซอร์-รี่ ดิส วัน อิส ออล-เรด-ดี้ รี-เซิร์ฟด ไอม์ ฟราย-อิ้ง อะ เฟรช แบทช์ พลีส เวท ไฟว์ มิ-นิทส์',
    };
  }

  // 2. Price / bags / payment.
  if (/\b(20|twenty|baht|price|cost|bag|bags|how many|cash|qr|mix)\b/.test(lower)) {
    const isFinalizing = turnIndex >= 2;
    return {
      customerReplyEn: isFinalizing
        ? "Great! I'll take two bags, please. Here is 40 baht. Thank you!"
        : "Only 20 baht per bag? That's so cheap! Can I get two bags, please?",
      customerReplyTh: isFinalizing
        ? 'เยี่ยมเลยครับ! ขอ 2 ถุงนะครับ นี่ 40 บาทครับ ขอบคุณครับ!'
        : 'ถุงละ 20 บาทเองเหรอครับ? ถูกมากเลย! ขอ 2 ถุงได้ไหมครับ?',
      understood: true,
      feedbackTh:
        'ชัดเจนมากครับ ลูกค้าเข้าใจราคาทันที ลองถามต่อได้เลยว่าจะรับกี่ถุงหรือรวมรสกันไหม',
      betterPhraseEn: "It's 20 baht per bag. How many bags would you like?",
      betterPhraseReadingTh:
        'อิทส์ ทเวน-ตี้ บาท เพอร์ แบ็ก ฮาว เม-นี่ แบ็กส์ วุด ยู ไลค์?',
    };
  }

  // 3. Offering a sample / taste.
  if (/\b(try|taste|sample|piece|free|bite)\b/.test(lower)) {
    return {
      customerReplyEn:
        "Ooh, yes please! Mmm, it's so crispy and fragrant! I'll buy one bag.",
      customerReplyTh:
        'โอ้ เอาครับ! อืมม กรอบและหอมมากเลยครับ! ขอซื้อ 1 ถุงครับ',
      understood: true,
      feedbackTh:
        'เก่งมากครับ! ชวนชิมแบบนี้ลูกค้าต่างชาติชอบมาก ปิดการขายได้ง่ายขึ้นเยอะเลย',
      betterPhraseEn:
        "Would you like to try a piece? It's freshly fried and warm.",
      betterPhraseReadingTh:
        'วุด ยู ไลค์ ทู ทาย อะ พีซ? อิทส์ เฟรช-ลี่ ฟรายด์ แอนด์ วอร์ม',
    };
  }

  // 4. Specific snacks & taste/ingredients.
  if (/\b(banana|khao\s*mao)\b/.test(lower)) {
    return {
      customerReplyEn:
        'Fried banana with crispy rice? That sounds amazing! Is it very sweet?',
      customerReplyTh:
        'กล้วยทอดคลุกข้าวเม่ากรอบเหรอครับ? ฟังดูน่ากินมาก! หวานมากไหมครับ?',
      understood: true,
      feedbackTh:
        'อธิบายข้าวเม่าทอดได้ดีมากครับ! ถ้าเติมคำว่ากรอบนอกนุ่มในด้วยจะยิ่งน่ากินขึ้นอีก',
      betterPhraseEn:
        "This is fried banana coated with crispy rice. It's crispy outside and soft inside.",
      betterPhraseReadingTh:
        'ดิส อิส ฟรายด์ บะ-นา-น่า โคท-ทิด วิธ คริส-ปี้ ไรซ์ อิทส์ คริส-ปี้ เอาท์-ไซด์ แอนด์ ซอฟท์ อิน-ไซด์',
    };
  }

  if (/\b(cassava|hua\s*man|grated)\b/.test(lower)) {
    return {
      customerReplyEn:
        'Sweet cassava with coconut milk? I have never tried that! How much is one bag?',
      customerReplyTh:
        'หัวมันกวนกับกะทิเหรอครับ? ผมไม่เคยลองเลย! ถุงละเท่าไหร่ครับ?',
      understood: true,
      feedbackTh:
        'ยอดเยี่ยมครับ! บอกวัตถุดิบหัวมันสำปะหลังกับกะทิได้ชัดเจน ลูกค้าฟังแล้วอยากลองเลย',
      betterPhraseEn:
        'These are fried sweet cassava balls. Made from grated cassava, coconut milk, and sugar.',
      betterPhraseReadingTh:
        'ดีส อาร์ ฟรายด์ สวีท คะ-ซา-ว่า บอลส์ เมด ฟรอม เกรท-ทิด คะ-ซา-ว่า โค-โค-นัท มิลค์ แอนด์ ชู-การ์',
    };
  }

  if (/\b(mung|bean|stuff\w*|filling|mod)\b/.test(lower)) {
    return {
      customerReplyEn:
        'Oh, sweet mung bean filling inside! I love crispy rice balls. Can I try one?',
      customerReplyTh:
        'โอ้ มีไส้ถั่วเขียวกวนข้างในด้วย! ผมชอบขนมแป้งทอดกรอบครับ ขอชิมชิ้นนึงได้ไหมครับ?',
      understood: true,
      feedbackTh:
        'อธิบายไส้ขนมมดทอดได้ดีเลยครับ! ใช้คำว่า stuffed with mung bean ฝรั่งเข้าใจทันที',
      betterPhraseEn:
        'These are crispy fried sweet rice balls stuffed with sweet yellow split mung beans.',
      betterPhraseReadingTh:
        'ดีส อาร์ คริส-ปี้ ฟรายด์ สวีท ไรซ์ บอลส์ สตัฟฟด์ วิธ สวีท เยล-โล่ สปลิท มัง บีนส์',
    };
  }

  if (/\b(coconut|pancake|dok\s*don|sticky|white|black|crispy|sweet|soft|delicious|yummy)\b/.test(lower)) {
    return {
      customerReplyEn:
        'Mmm, that smells so good! How much is one bag, and can I mix them?',
      customerReplyTh:
        'อืมม หอมน่ากินจังครับ! ถุงละเท่าไหร่ครับ แล้วคละรวมกันได้ไหม?',
      understood: true,
      feedbackTh:
        'อธิบายรสชาติและขนมได้น่ากินมากครับ! ต่อไปลองบอกราคา 20 บาทต่อถุงดูนะครับ',
      betterPhraseEn:
        "It's crispy outside, soft and sweet inside. Only 20 baht per bag.",
      betterPhraseReadingTh:
        'อิทส์ คริส-ปี้ เอาท์-ไซด์ ซอฟท์ แอนด์ สวีท อิน-ไซด์ โอน-ลี่ ทเวน-ตี้ บาท เพอร์ แบ็ก',
    };
  }

  // 5. Thank you / farewell.
  if (/\b(thank|enjoy|bye|welcome|see you)\b/.test(lower)) {
    return {
      customerReplyEn:
        'Thank you so much! These snacks look delicious. Have a wonderful day!',
      customerReplyTh:
        'ขอบคุณมากครับ! ขนมน่ากินมากเลย ขอให้เป็นวันที่ดีนะครับ!',
      understood: true,
      feedbackTh:
        'ปิดการขายได้สุภาพและเป็นกันเองมากครับ! พูดแบบนี้ลูกค้าประทับใจแน่นอน',
      betterPhraseEn: 'Thank you very much! Please enjoy your snacks.',
      betterPhraseReadingTh: 'แธงก์ กิ้ว เว-รี่ มัช! พลีส เอ็น-จอย ยัวร์ สแน็กส์',
    };
  }

  // 6. Default progressive demo replies based on turnIndex.
  const progressiveTurns = [
    {
      customerReplyEn:
        'Oh, nice! They look really crispy. What does this one taste like?',
      customerReplyTh:
        'โอ้ น่ากินจัง! ดูกรอบมากเลย อันนี้รสชาติเป็นยังไงครับ?',
      understood: true,
      feedbackTh:
        'สื่อสารได้ดีเลยครับ! ลองอธิบายรสชาติเพิ่มว่ากรอบนอก นุ่มหวานข้างใน จะยิ่งช่วยให้ลูกค้าตัดสินใจง่ายขึ้น',
      betterPhraseEn: "It's crispy outside, soft and sweet inside.",
      betterPhraseReadingTh: 'อิทส์ คริส-ปี้ เอาท์-ไซด์ ซอฟท์ แอนด์ สวีท อิน-ไซด์',
    },
    {
      customerReplyEn:
        'Sounds yummy! How much is one bag? Can I try a small piece?',
      customerReplyTh:
        'ฟังดูอร่อยมาก! ถุงละเท่าไหร่ครับ ขอชิมชิ้นเล็กๆ ได้ไหมครับ?',
      understood: true,
      feedbackTh:
        'พูดโต้ตอบได้เป็นธรรมชาติขึ้นมากครับ! ต่อไปลองชวนชิมพร้อมบอกราคา 20 บาทได้เลย',
      betterPhraseEn: "Would you like to try a piece? It's 20 baht per bag.",
      betterPhraseReadingTh:
        'วุด ยู ไลค์ ทู ทาย อะ พีซ? อิทส์ ทเวน-ตี้ บาท เพอร์ แบ็ก',
    },
    {
      customerReplyEn:
        "Delicious! I'll take two bags, please. Thank you so much!",
      customerReplyTh: 'อร่อยมากครับ! ผมเอา 2 ถุงนะครับ ขอบคุณมากเลยครับ!',
      understood: true,
      feedbackTh:
        'เก่งมากครับ! คุยขายขนมจนปิดการขายได้ครบขั้นตอนเลย (ใส่ Gemini API Key ในตั้งค่าเพื่อคุยแบบ AI จริงได้ทุกเรื่องนะ)',
      betterPhraseEn: 'Here you are, two bags for 40 baht. Enjoy!',
      betterPhraseReadingTh: 'เฮียร์ ยู อาร์ ทู แบ็กส์ ฟอร์ ฟอร์-ตี้ บาท เอ็น-จอย!',
    },
  ];

  const idx = Math.max(0, Number(turnIndex) || 0) % progressiveTurns.length;
  return progressiveTurns[idx];
}
