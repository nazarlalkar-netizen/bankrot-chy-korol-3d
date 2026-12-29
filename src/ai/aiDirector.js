import { FUNNY_ROAST_REPLIES, normalizeSingleLetter } from '../data/gameConstants.js';

const GEMINI_INTERACTIONS_URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
// Notice: gemini-2.5-* is deprecated; gemini-helium is the recommended fast default.
export const GEMINI_MODEL = 'gemini-helium';

const RADAR_KEYWORDS = [
  'крінж',
  'база',
  'розйоб',
  'ахах',
  'хаха',
  'орр',
  'ору',
  'жесть',
  'шок',
  'геній',
  'лол',
  'бляха',
  'теща',
  'колишній',
  'колишня',
  'маршрут',
  'шаурм',
  'зарплат',
  'банкрот',
  'король',
  'підкрут',
  'шахраї',
  'ніфіга',
  'капець',
  'вайб',
  'скуф',
  'чіназес',
  'душнила',
  'потужно',
];

/**
 * Zero-latency Smart Roast Radar: highlights witty, ironic, chaotic, or funny viewer messages.
 */
export function scoreCommentForRoast(text, currentWord = '') {
  const clean = String(text || '').trim();
  if (!clean) return { isHot: false, score: 0, badge: '' };
  if (normalizeSingleLetter(clean)) return { isHot: false, score: 0, badge: '' };

  let score = 0;
  const low = clean.toLowerCase();

  if (clean.length >= 16) score += 2;
  if (clean.length >= 30) score += 2;
  if (/[!?]{2,}/.test(clean)) score += 2;
  if (/[\u{1F300}-\u{1FAFF}]/u.test(clean)) score += 2;
  if (clean.length >= 6 && clean === clean.toUpperCase() && /[А-ЯЄІЇҐA-Z]/.test(clean)) {
    score += 2;
  }

  for (const kw of RADAR_KEYWORDS) {
    if (low.includes(kw)) score += 3;
  }

  // Wrong funny word guess (at least 5 chars, not an exact single-char spam)
  if (
    currentWord &&
    low.length >= 5 &&
    !low.includes(String(currentWord).toLowerCase()) &&
    clean.split(/\s+/).length >= 2
  ) {
    score += 1;
  }

  return {
    isHot: score >= 4,
    score,
    badge: score >= 6 ? '🔥 ШІ-ТОП' : score >= 4 ? '✨ ШІ-ПІДБІР' : '',
  };
}

/**
 * Live contextual Co-Pilot recommendations for the host under current board state.
 */
export function getCoPilotSuggestions(gameState) {
  if (!gameState) return [];
  const round = gameState.round || {};
  const traffic = gameState.traffic || {};
  const masked = round.revealedLetters || [];
  const hiddenCount = masked.filter((x) => x === null).length;
  const totalCount = masked.length || 1;
  const recent = gameState.recentEvents || [];
  const hints = [];

  if (hiddenCount > 0 && hiddenCount <= 2) {
    hints.push({
      id: 'finisher',
      label: `🔥 Лишилось ${hiddenCount} літ.! Нагнітай фінал!`,
      sayText: `Увага чату, залишилося всього ${hiddenCount} закритих літери! Хто перший забере слово цілком?`,
    });
  } else if (!round.hint1Visible && hiddenCount >= Math.ceil(totalCount * 0.6)) {
    hints.push({
      id: 'hint1_cue',
      label: '💡 Застрягли — відкрий П1 або підколи чат',
      sayText: `Так, народ трохи підвисає на цій загадці! Може відкриємо першу підказку?`,
    });
  }

  const recentStealOrBurn = recent
    .slice(0, 5)
    .find((ev) => /БАНКРОТ|ГОП-СТОП|РОКІРОВКА/i.test(ev.text || ''));
  if (recentStealOrBurn) {
    hints.push({
      id: 'drama',
      label: `🎭 ${recentStealOrBurn.nickname}: обіграй драму!`,
      sayText: `Оце поворот! ${recentStealOrBurn.text} Хто тепер триматиме корону?!`,
    });
  }

  if (traffic.mode === 'quiet' && hints.length < 2) {
    hints.push({
      id: 'quiet_push',
      label: '💤 Тихо в чаті — заклич писати 1 літеру',
      sayText: `Тихий режим увімкнено! Навіть ОДНА твоя літера в чаті може зірвати куш просто зараз!`,
    });
  }

  if (hints.length < 2 && round.hostJoke) {
    hints.push({
      id: 'joke',
      label: '💬 Озвучити жарт до слова',
      sayText: round.hostJoke,
    });
  }

  if (hints.length < 2) {
    hints.push({
      id: 'tap_likes',
      label: '❤️ Попросити заряджати барабан лайками',
      sayText: `Тапайте екран серцем! Коли шкала лайків на 100 відсотків — барабан крутиться безкоштовно!`,
    });
  }

  return hints.slice(0, 2);
}

function extractTextFromInteraction(data) {
  if (!data) return '';
  if (typeof data.output_text === 'string' && data.output_text.trim()) {
    return data.output_text.trim();
  }
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for (let i = steps.length - 1; i >= 0; i--) {
    const s = steps[i];
    if (s?.type === 'model_output' && Array.isArray(s.content)) {
      const txt = s.content
        .filter((c) => c?.type === 'text' && typeof c.text === 'string')
        .map((c) => c.text)
        .join('')
        .trim();
      if (txt) return txt;
    }
  }
  const outputs = Array.isArray(data.outputs) ? data.outputs : [];
  if (outputs.length) {
    const last = outputs[outputs.length - 1];
    if (typeof last?.text === 'string') return last.text.trim();
  }
  return '';
}

function sanitizeUkrainianWord(raw) {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^А-ЩЬЮЯЄІЇҐ]/g, '');
}

async function callGeminiStructured({ apiKey, systemInstruction, prompt, schema }) {
  const key = String(apiKey || '').trim();
  if (!key) throw new Error('NO_KEY');

  const res = await fetch(GEMINI_INTERACTIONS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': key,
    },
    body: JSON.stringify({
      model: GEMINI_MODEL,
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      response_format: schema
        ? {
            type: 'text',
            mime_type: 'application/json',
            schema,
          }
        : undefined,
      generation_config: {
        temperature: 0.9,
        max_output_tokens: 450,
      },
    }),
    signal: AbortSignal.timeout(14000),
  });

  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const body = await res.json();
      errText = body?.error?.message || errText;
    } catch {
      // ignore
    }
    throw new Error(errText);
  }

  const json = await res.json();
  return extractTextFromInteraction(json);
}

export async function verifyGeminiApiKey(apiKey) {
  const key = String(apiKey || '').trim();
  if (!key) return { ok: false, error: 'Введи Gemini API Key' };
  try {
    const res = await fetch(GEMINI_INTERACTIONS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': key,
      },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        input: 'Відповідай одним словом: ОК',
        store: false,
        generation_config: { max_output_tokens: 16 },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) {
      let msg = `Помилка HTTP ${res.status}`;
      try {
        const j = await res.json();
        msg = j?.error?.message || msg;
      } catch {
        // ignore
      }
      return { ok: false, error: msg };
    }
    return { ok: true, model: GEMINI_MODEL };
  } catch (err) {
    return { ok: false, error: err?.message || 'Помилка мережі при перевірці ключа' };
  }
}

export function generateMemeWordLocal({ topic = '', allWords = [], seenIds = [] } = {}) {
  const cleanTopic = String(topic || '').trim().toLowerCase();
  const seenSet = new Set(seenIds || []);

  if (cleanTopic && Array.isArray(allWords) && allWords.length) {
    const tokens = cleanTopic
      .split(/[\s,.;:!?]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 3);

    const scored = allWords
      .map((w) => {
        const blob = `${w.word} ${w.category} ${w.clue} ${w.hint1} ${w.hint2} ${w.hostJoke || ''}`.toLowerCase();
        let hits = 0;
        if (blob.includes(cleanTopic)) hits += 6;
        tokens.forEach((tk) => {
          if (blob.includes(tk)) hits += 3;
          else if (tk.length >= 4 && blob.includes(tk.slice(0, -1))) hits += 2;
        });
        if (!seenSet.has(w.id)) hits += 0.5;
        return { item: w, hits };
      })
      .filter((x) => x.hits >= 2)
      .sort((a, b) => b.hits - a.hits);

    if (scored.length) {
      const top = scored.slice(0, Math.min(4, scored.length));
      const pick = top[Math.floor(Math.random() * top.length)].item;
      return {
        source: 'local',
        word: pick.word,
        category: pick.category,
        clue: pick.clue,
        hint1: pick.hint1,
        hint2: pick.hint2,
        hostJoke: pick.hostJoke || '',
      };
    }

    // Check if the user entered a valid 4-14 Cyrillic topic word directly!
    const directClean = sanitizeUkrainianWord(cleanTopic);
    if (directClean.length >= 4 && directClean.length <= 14) {
      return {
        source: 'local',
        word: directClean,
        category: 'ТЕМА ВІД ЧАТУ',
        clue: `Щось із теми «${topic.trim()}», про що зараз точно сперечатиметься весь чат!`,
        hint1: `Ключова тема замовлення: ${topic.trim()}`,
        hint2: `Пригадай мемні факти про «${topic.trim()}»`,
        hostJoke: `Хто підкинув тему «${topic.trim()}» — тримай п’ять у карму!`,
      };
    }
  }

  // Fallback to an unseen witty word from our 312+ deck
  const pool = allWords.filter((w) => !seenSet.has(w.id));
  const candidates = pool.length ? pool : allWords;
  const pick = candidates[Math.floor(Math.random() * candidates.length)] || {
    word: 'ПАКЕТИК',
    category: 'УКР ЖИЗА 100%',
    clue: 'Сімейна реліквія на кожній кухні, всередині якої живуть сорок її родичів',
    hint1: 'На касі просять за нього пару гривень',
    hint2: 'Складається трикутником в інший такий самий',
    hostJoke: 'Признавайтесь чесно, у кого вдома теж є шафка з пакетами!',
  };

  return {
    source: 'local',
    word: pick.word,
    category: pick.category,
    clue: pick.clue,
    hint1: pick.hint1,
    hint2: pick.hint2,
    hostJoke: pick.hostJoke || '',
  };
}

export async function generateMemeWord({
  apiKey = '',
  topic = '',
  donorName = '',
  allWords = [],
  seenIds = [],
  excludeWords = [],
} = {}) {
  const cleanKey = String(apiKey || '').trim();
  const cleanTopic = String(topic || '').trim() || 'життєвий український прикол';

  if (cleanKey) {
    try {
      const schema = {
        type: 'object',
        properties: {
          word: { type: 'string' },
          category: { type: 'string' },
          clue: { type: 'string' },
          hint1: { type: 'string' },
          hint2: { type: 'string' },
          hostJoke: { type: 'string' },
        },
        required: ['word', 'category', 'clue', 'hint1', 'hint2', 'hostJoke'],
      };

      const systemInstruction = `Ти — креативний сценарист вірусного українського TikTok LIVE телешоу «БАНКРОТ ЧИ КОРОЛЬ 3D».
Пиши живою сучасною українською мовою БЕЗ росіянізмів, БЕЗ політики, БЕЗ теми війни та БЕЗ матів.
Слово: одне українське слово (іменник чи сленгове поняття) довжиною СТРОГО від 5 до 13 українських літер, БЕЗ пробілів, цифр і дефісів.
Загадка (clue): дотепна, іронічна, життєва загадка з легким підвохом у 1–2 речення (щоб чат сперечався і ржав, а не гуглив сухе визначення з Вікіпедії).
Підказка 1 (hint1): тонка іронічна асоціація (до 7 слів).
Підказка 2 (hint2): точніша підказка-порятунок (до 6 слів).
Жарт ведучого (hostJoke): 1 коротке смішне речення для озвучення в ефір.
Категорія (category): коротка стильна мітка українською великими літерами.`;

      const skipNote = excludeWords.length
        ? `Не використовуй слова: ${excludeWords.slice(0, 15).join(', ')}.`
        : '';

      const rawText = await callGeminiStructured({
        apiKey: cleanKey,
        systemInstruction,
        prompt: `Придумай слово-загадку на тему: «${cleanTopic}». ${skipNote}`,
        schema,
      });

      const parsed = JSON.parse(rawText);
      const validWord = sanitizeUkrainianWord(parsed.word);
      if (validWord.length >= 4 && validWord.length <= 14) {
        return {
          source: 'gemini',
          word: validWord,
          category: String(parsed.category || 'ШІ-ГЕНЕРАЦІЯ').toUpperCase().slice(0, 26),
          clue: String(parsed.clue || '').slice(0, 200),
          hint1: String(parsed.hint1 || 'Слухайте уважно ведучого!').slice(0, 90),
          hint2: String(parsed.hint2 || 'Це слово ближче, ніж здається!').slice(0, 90),
          hostJoke: String(parsed.hostJoke || '').slice(0, 160),
          donorName: donorName || '',
        };
      }
    } catch {
      // Smooth local fallback below if API error/rate limit
    }
  }

  const localResult = generateMemeWordLocal({ topic: cleanTopic, allWords, seenIds });
  return {
    ...localResult,
    donorName: donorName || '',
  };
}

export async function generateAiRoast({
  apiKey = '',
  nickname = 'Глядач',
  comment = '',
  currentWord = '',
} = {}) {
  const cleanKey = String(apiKey || '').trim();
  const nick = String(nickname || 'Глядач').slice(0, 24);
  const text = String(comment || '').slice(0, 120);

  if (cleanKey && text) {
    try {
      const schema = {
        type: 'object',
        properties: {
          roastText: { type: 'string' },
          stampId: { type: 'string', enum: ['baza', 'clown', 'megabrain', 'wtf'] },
        },
        required: ['roastText', 'stampId'],
      };

      const systemInstruction = `Ти — харизматичний саркастичний ШІ-співведучий українського TikTok-шоу.
Придумай ОДИН короткий (до 15 слів) веселий, беззлобний підкол («прожарку») на коментар глядача.
Чиста українська мова, без матів, без політики, без грубих образ — лише добрий мемний сарказм для шоу.`;

      const raw = await callGeminiStructured({
        apiKey: cleanKey,
        systemInstruction,
        prompt: `Глядач @${nick} написав у чат: «${text}». Поточне секретне слово (не називай його прямо!): ${currentWord}. Зроби смішний підкол і обери штамп.`,
        schema,
      });

      const parsed = JSON.parse(raw);
      if (parsed?.roastText) {
        return {
          source: 'gemini',
          roastText: String(parsed.roastText).slice(0, 140),
          stampId: ['baza', 'clown', 'megabrain', 'wtf'].includes(parsed.stampId)
            ? parsed.stampId
            : 'clown',
        };
      }
    } catch {
      // Fallback below
    }
  }

  const line = FUNNY_ROAST_REPLIES[Math.floor(Math.random() * FUNNY_ROAST_REPLIES.length)];
  return {
    source: 'local',
    roastText: `${nick}, «${text.slice(0, 42)}»? ${line}`.slice(0, 140),
    stampId: /лол|крінж|ахах/i.test(text) ? 'clown' : 'wtf',
  };
}
