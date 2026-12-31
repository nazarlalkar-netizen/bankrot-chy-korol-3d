import {
  FUNNY_ROAST_REPLIES,
  normalizeSingleLetter,
  DEFAULT_GIFT_TIERS,
  normalizeGiftTiers,
} from '../data/gameConstants.js';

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

async function callGeminiStructured({ apiKey, systemInstruction, prompt, schema, timeoutMs = 14000 }) {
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
    signal: AbortSignal.timeout(Math.max(800, Number(timeoutMs) || 14000)),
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

// =========================================================
// LIVE CONTEXT BUILDER + AI BOT BRAIN (170+ LINES, ANTI-REPEAT 25)
// =========================================================
export function buildRichGameContext(gameState = null, extra = {}) {
  const leaderboard = Array.isArray(gameState?.leaderboard) ? gameState.leaderboard : [];
  const round = gameState?.round || {};
  const likeMeter = gameState?.likeMeter || {};
  const traffic = gameState?.traffic || {};
  const scoring = gameState?.settings?.scoring || {};
  const tiers = normalizeGiftTiers(
    gameState?.giftTiers || gameState?.settings?.giftTiers || DEFAULT_GIFT_TIERS,
    scoring
  );

  const revealed = Array.isArray(round.revealedLetters) ? round.revealedLetters : [];
  const hidden = revealed.length
    ? revealed.filter((x) => x === null).length
    : Math.max(0, Number(round.wordLength || 6));
  const wordLen = revealed.length || Number(round.wordLength || 6);
  const revealedCount = Math.max(0, wordLen - hidden);
  const maskedWord = revealed.length
    ? revealed.map((ch) => (ch ? ch : '_')).join(' ')
    : '_ '.repeat(wordLen).trim();

  const rawWrong = Array.isArray(extra.wrongLetters)
    ? extra.wrongLetters
    : Array.isArray(round.usedWrongLetters)
      ? round.usedWrongLetters
      : [];
  const wrongLetters = rawWrong
    .map((ch) => normalizeSingleLetter(ch) || String(ch || '').trim().toUpperCase())
    .filter(Boolean)
    .slice(-5);
  const wrongLettersSummary = wrongLetters.join(', ');

  const top1Row = leaderboard[0] || null;
  const top2Row = leaderboard[1] || null;
  const top3Rows = leaderboard.slice(0, 3);
  const top1 = top1Row?.nickname || 'Лідер';
  const top2 = top2Row?.nickname || 'Претендент';
  const top1Score = Number(top1Row?.score || 0);
  const top2Score = Number(top2Row?.score || 0);
  const hasTwoLeaders = Boolean(top1Row && top2Row);
  const gap12 = hasTwoLeaders ? Math.max(0, top1Score - top2Score) : 0;

  const likesTarget = Math.max(100, Number(likeMeter.target || 10000));
  const likesCurrent = Math.max(0, Number(likeMeter.current || 0));
  const likeRemaining = Math.max(0, likesTarget - likesCurrent);

  const t1 = tiers[0];
  const t2 = tiers[1];
  const t3 = tiers[2];
  const t4 = tiers[3];

  const dj = gameState?.activeDjTrack || null;
  const djNick = String(extra.djNick || dj?.nickname || '');
  const djTrackTitle = String(extra.djTrackTitle || extra.trackTitle || dj?.trackTitle || '');
  const clue = String(round.clue || '');

  return {
    top1,
    top2,
    top1Score,
    top2Score,
    hasTwoLeaders,
    top3Summary: top3Rows.length
      ? top3Rows.map((p, idx) => `#${idx + 1} ${p.nickname} (${p.score})`).join(', ')
      : 'Поки порожньо',
    gap12,
    gap: gap12,
    hidden,
    revealedCount,
    wordLen,
    maskedWord,
    wrongLetters,
    wrongLettersSummary,
    category: round.category || 'УКР ЖИЗА',
    clue,
    riddle: clue,
    hint1Visible: Boolean(round.hint1Visible),
    hint2Visible: Boolean(round.hint2Visible),
    hint1Text: round.hint1Visible ? round.hint1 || '' : '',
    hint2Text: round.hint2Visible ? round.hint2 || '' : '',
    bombActive: (round.bombTotalSec || 0) > 0,
    bombSecondsLeft: Number(round.bombSecondsLeft || 0),
    feverActive: Boolean(round.feverActive),
    feverSecondsLeft: Number(round.feverSecondsLeft || 0),
    blitzActive: Boolean(round.blitzActive),
    blitzSecondsLeft: Number(round.blitzSecondsLeft || 0),
    blitzMultiplier: Number(round.blitzMultiplier || 2),
    djActive: Boolean(dj),
    djNick,
    djTrackTitle: djTrackTitle || 'секретний трек',
    djTrack: dj ? `${dj.nickname} — ${dj.trackTitle}` : '',
    likesCurrent,
    likesTarget,
    likeRemaining,
    cpm: Number(traffic.cpm || 0),
    trafficMode: traffic.mode || 'normal',
    pointsPerLetter: Number(scoring.pointsPerLetter ?? 40),
    pointsPerWord: Number(scoring.pointsPerWord ?? 250),
    t1,
    t2,
    t3,
    t4,
    actor: extra.actor || extra.nickname || top1,
    nickname: extra.nickname || extra.nick || extra.actor || top1,
    nick: extra.nick || extra.nickname || extra.actor || top1,
    openedCount: Number(extra.openedCount ?? extra.opened ?? extra.count ?? 0),
    missStreak: Number(extra.missStreak ?? round.wrongStreak ?? 0),
    repeatAlreadyOpen: Boolean(extra.repeatAlreadyOpen),
    sectorType: String(extra.sectorType || ''),
    sectorLabel: String(extra.sectorLabel || ''),
    shieldSaved: Boolean(extra.shieldSaved),
    victim: extra.victim || top2,
    target: extra.target || top2,
    stolen: Number(extra.stolen || 0),
    burned: Number(extra.burned || 0),
    tier: Number(extra.tier || 0),
    points: Number(extra.points || 0),
    gain: Number(extra.gain ?? extra.points ?? 0),
    letter: String(extra.letter || ''),
    word: String(extra.word || ''),
    seconds: Number(extra.seconds || 45),
    action: String(extra.action || 'letter'),
    reward: Number(extra.reward || 150),
    giftName: String(extra.giftName || t1.giftName),
    effectTitle: String(extra.effectTitle || 'Сюрприз'),
    trackTitle: String(extra.trackTitle || djTrackTitle || 'секретний трек'),
  };
}

export function buildLiveContext(gameState = null, extra = {}) {
  return buildRichGameContext(gameState, extra);
}

const CONTEXTUAL_BANK = {
  round_start: [
    ({ category, wordLen, bombActive, bombSecondsLeft }) =>
      `Новий раунд у темі «${category}» на ${wordLen} літер!${bombActive ? ` Бомба цокає — ${bombSecondsLeft}с!` : ''} Погнали!`,
    ({ category, clue }) =>
      `Свіжа загадка (${category}): «${String(clue || '').slice(0, 72)}»! Хто відкриє першу літеру?`,
    ({ wordLen, pointsPerWord }) =>
      `У слові ${wordLen} плиток і +${pointsPerWord} балів за цілу відгадку! Чекаю перші букви в чат!`,
    ({ category, t1 }) =>
      `Категорія «${category}» уже на 3D-табло! Пиши літеру або залітай із ${t1.giftName} (${t1.minCoins}🪙)!`,
    ({ wordLen }) =>
      `Нове слово на ${wordLen} букв! Якщо TikTok блокує одну букву — пишіть «буква А» або «А 1»!`,
    ({ top1, top1Score }) =>
      `Раунд стартує! Поки корону тримає ${top1} (${top1Score} балів) — час скидати лідера з трону!`,
  ],
  letter_open: [
    ({ nickname, letter, points, hidden }) =>
      `В яблучко! ${nickname} відкриває «${letter}» (+${points} балів)! Лишилось ${hidden} літер!`,
    ({ nickname, letter, maskedWord }) =>
      `Плитка крутиться! ${nickname} вгадав «${letter}», на табло: ${maskedWord}!`,
    ({ nickname, letter, hidden }) =>
      `Сильний хід від ${nickname} з літерою «${letter}»! До перемоги залишилось усього ${hidden} букв!`,
    ({ nickname, letter, points }) =>
      `${nickname} заносить «${letter}» і додає собі +${points} балів у рейтинг ТОП-3!`,
    ({ letter, hidden, pointsPerWord }) =>
      `Літера «${letter}» відкрита! Ще ${hidden} закритих — або пиши ціле слово на +${pointsPerWord}!`,
    ({ nickname, letter }) =>
      `Браво, ${nickname}! Літера «${letter}» горить золотом на 3D-табло! Хто наступний?`,
  ],
  hint1: [
    ({ clue }) =>
      `Перша підказка вже на екрані! Перечитайте загадку: «${String(clue || '').slice(0, 64)}»!`,
    ({ hidden, category }) =>
      `Ловіть рятівну Першу Підказку в темі «${category}» — лишилось ${hidden} літер!`,
    ({ hidden }) =>
      `Бомба тисне, тому відкриваємо П1! ${hidden} букв чекають у чаті!`,
    ({ t1 }) =>
      `Усім свіжу П1 на табло! Або кидай ${t1.giftName} (${t1.minCoins}🪙) і крути барабан!`,
    ({ pointsPerWord }) =>
      `Перша підказка в грі — тепер слово за +${pointsPerWord} балів майже на долоні!`,
  ],
  hint2: [
    ({ hidden }) =>
      `Остання П2 вже на екрані! У слові всього ${hidden} закритих плиток — хто найшвидший?!`,
    ({ bombSecondsLeft }) =>
      `Увага, П2 відкрито! До вибуху бомби ${bombSecondsLeft || 30} секунд — добивайте відповідь!`,
    ({ hidden }) =>
      `Максимальна халява: і П1, і П2 відкриті! Залишилось ${hidden} літер до фінішу!`,
    ({ pointsPerWord }) =>
      `Друга підказка рятує чат! Пиши готове слово цілком і забирай +${pointsPerWord} балів!`,
    ({ top1 }) =>
      `Друга підказка в студії! ${top1} напружується — зараз хтось увірветься в ТОП-1!`,
  ],
  win: [
    ({ nickname, points, word }) =>
      `БУМ! ${nickname} розгадує слово${word ? ` «${word}»` : ''} і зриває +${points} балів!`,
    ({ nickname, points }) =>
      `Оплески студії! ${nickname} забирає раунд і кладе в кишеню жирні +${points} балів!`,
    ({ nickname, top1, gap }) =>
      `Фантастика від ${nickname}! Тепер у ТОП-1 ${top1}, розрив до другого місця ${gap} балів!`,
    ({ nickname, points }) =>
      `Чиста перемога! ${nickname} не чекав підказок і забрав +${points} балів!`,
    ({ nickname }) =>
      `Оце снайпер! ${nickname} розкусив загадку раніше за весь чат!`,
    ({ nickname, t3 }) =>
      `${nickname} забирає слово! Хто хоче обігнати — ловіть ${t3.giftName} (${t3.minCoins}🪙) на Рейд!`,
  ],
  gift_tier1: [
    ({ nickname, giftName, points, t1 }) =>
      `Летить ${giftName}! ${nickname} отримує +${points} балів і крутить 3D-Барабан! (${t1.minCoins}+🪙)`,
    ({ nickname, points, giftName }) =>
      `Дякуємо, ${nickname}, за ${giftName}! +${points} у рейтинг — аватарка вже в центрі колеса!`,
    ({ nickname, feverActive, points }) =>
      `${feverActive ? 'ЛИХОМАНКА x2! ' : ''}${nickname} заряджає барабан і хапає +${points} балів!`,
    ({ nickname, t2 }) =>
      `${nickname} на колесі! А за ${t2.giftName} (${t2.minCoins}🪙) ще й ставимо твою пісню в ефір!`,
    ({ nickname, points }) =>
      `Каса дзвенить! ${nickname} бере +${points} балів — крутимо на удачу!`,
  ],
  gift_tier2: [
    ({ nickname, giftName, points }) =>
      `ДІДЖЕЙ В ХАТІ! ${nickname} кинув ${giftName} (+${points} балів) — пиши назву пісні в чат!`,
    ({ nickname, points }) =>
      `+1 літера на табло і +${points} балів! ${nickname}, у тебе 90 секунд замовити трек в ефір!`,
    ({ nickname, giftName }) =>
      `Опа, ${giftName} від ${nickname}! Пульт DJ відкритий — кидай свій улюблений трек!`,
    ({ nickname, t3 }) =>
      `Музичний донат від ${nickname}! Наступний рівень — ${t3.giftName} (${t3.minCoins}🪙) з Рейдом -30%!`,
  ],
  gift_tier3: [
    ({ nickname, giftName, points }) =>
      `ТРИВОГА! ${nickname} кидає ${giftName} (+${points} б.) — РЕЙД -30% у ТОП-1 і Супер-Спін x2!`,
    ({ nickname, top1, points }) =>
      `Жорсткий грабіж від ${nickname}! Мінус 30% у лідера, +2 літери і +${points} балів! (${top1} у шоці)`,
    ({ nickname }) =>
      `Оце РЕЙД БОСА! ${nickname} ламає рейтинг і залітає в колесо з множником два!`,
    ({ nickname, points }) =>
      `${nickname} показує, хто тут бос: +${points} балів і подвійний спін 3D-барабана!`,
  ],
  gift_tier4: [
    ({ nickname, giftName, points }) =>
      `УСІМ ВСТАТИ! ${nickname} кидає ${giftName} (+${points} б.) — КОРОЛЬ ЕФІРУ, БЛІЦ x3 і /vip!`,
    ({ nickname, points }) =>
      `ІМПЕРАТОРСЬКИЙ ЗАЛІТ! ${nickname} зносить 50% лідеру, забирає +${points} і загадує СВОЄ слово!`,
    ({ nickname }) =>
      `КОРОНАЦІЯ GOD MODE! ${nickname} засипав студію золотом і ввімкнув потрійні бали!`,
    ({ nickname, t4 }) =>
      `${t4.giftEmoji} ${nickname} бере джекпот-статус за ${t4.minCoins}+🪙 — перевіряй секретний PIN на /vip!`,
  ],
  leader_gap: [
    ({ top1, top2, gap, t1 }) =>
      `До трону ${top1} лишилось усього ${gap} балів — ${top2}, один ${t1.giftName} (${t1.minCoins}🪙) і ти перший!`,
    ({ top1, top2, gap }) =>
      `Гаряча погоня в ТОП-3! Між ${top1} і ${top2} розрив лише ${gap} балів!`,
    ({ top1, gap, t3 }) =>
      `Корона ${top1} під загрозою: перевага всього ${gap} балів! Хто кине ${t3.giftName} (${t3.minCoins}🪙) на Рейд?!`,
    ({ top1, top2, gap }) =>
      `${top2} дихає в спину лідеру ${top1} — усього ${gap} балів різниці!`,
    ({ top1, gap }) =>
      `Увага! До першого місця ${top1} бракує буквально ${gap} балів — одна літера все переверне!`,
    ({ top1, top2, gap }) =>
      `${top1} тримає корону, але ${top2} відстає на жалюгідні ${gap} балів!`,
    ({ top1, gap }) =>
      `Тривога для ${top1}! Відрив скоротився до ${gap} балів — зараз почнеться заруба!`,
    ({ top1, top2 }) =>
      `Дуель ефіру: ${top1} проти ${top2}! Хто перший дотягнеться до наступної літери?`,
    ({ top1, gap, t3 }) =>
      `Справжній трилер: ${top1} попереду на ${gap} балів. ${t3.giftName} — і на троні новий король!`,
    ({ top2, gap, pointsPerWord }) =>
      `${top2}, не спати! Забирай це слово (+${pointsPerWord} б.) — тобі всього ${gap} балів до ТОП-1!`,
  ],
  finisher: [
    ({ hidden, category, maskedWord }) =>
      `Лишилось усього ${hidden} закритих літери в «${category}» (${maskedWord})! Хто забере першим?!`,
    ({ hidden, wordLen, pointsPerWord }) =>
      `Слово з ${wordLen} літер майже відкрите (${hidden} лишилось)! Пиши відповідь за +${pointsPerWord} балів!`,
    ({ hidden, top1, pointsPerWord }) =>
      `Фінальний ривок: ${hidden} літери до кінця! ${top1} напружується, бо хтось вирве +${pointsPerWord}!`,
    ({ hidden }) =>
      `Один крок до перемоги! Закрито лише ${hidden} плитки — хто найшвидший у чаті?`,
    ({ hidden }) =>
      `Дивіться уважно на табло: усього ${hidden} літери лишилось! Перечитайте загадку і добийте її!`,
    ({ hidden }) =>
      `Саспенс на максимумі — усього ${hidden} букви до розгадки! Не підглядати в Ґуґл!`,
    ({ hidden }) =>
      `Всього ${hidden} закритих плитки! Хто зараз напише правильне слово цілком — забирає овації студії!`,
    ({ hidden, maskedWord }) =>
      `Ну вже ж очевидно! ${maskedWord} — ${hidden} літери лишилось, тисніть газ у чаті!`,
  ],
  wheel_gop_stop: [
    ({ actor, victim, stolen }) =>
      `Оце гоп-стоп! ${actor} залетів із криком і віджав ${stolen} балів прямо в ${victim}!`,
    ({ actor, victim, stolen }) =>
      `Кримінальна хроніка студії: ${actor} щойно обчистив ${victim} на ${stolen} балів!`,
    ({ actor, victim }) =>
      `${victim}, перевір кишені! ${actor} крутонув Гоп-Стоп і забрав чверть твого скарбу!`,
    ({ actor, stolen }) =>
      `Нічого особистого, просто бізнес на барабані: ${actor} підняв +${stolen} балів через Гоп-Стоп!`,
    ({ actor, victim, stolen }) =>
      `Увага, грабіж століття! ${actor} забрав ${stolen} балів у лідера ${victim}!`,
    ({ actor, victim, t3 }) =>
      `Оце підстава для ${victim} від ${actor}! Помста через ${t3.giftName} (${t3.minCoins}🪙) буде солодкою!`,
  ],
  wheel_castling_win: [
    ({ actor, target }) =>
      `СЮДИИИ! Рокіровка міняє ${actor} місцями з ${target} — ось це джекпот удачі!`,
    ({ actor, target }) =>
      `Офіційний обмін коронами! ${actor} забрав бали у ${target} одним рухом барабана!`,
    ({ actor, target }) =>
      `Тримайся за стілець! ${actor} помінявся рейтингом із ${target} і полетів у космос!`,
    ({ actor }) =>
      `Квантовий стрибок! ${actor} зірвав рокіровку і підірвав таблицю лідерів!`,
    ({ target }) =>
      `Бідний ${target}! Щойно був на висоті, а Рокіровка сказала "посунься"!`,
  ],
  wheel_castling_fail: [
    ({ actor, target }) =>
      `Ой, не туди! ${actor} вибив Рокіровку і подарував свої бали гравцю ${target}! Брух!`,
    ({ actor, target }) =>
      `Щедрість року: ${actor} перекрутився і віддав свій рахунок ${target}! Чат сміється!`,
    ({ actor }) =>
      `Ухх, ${actor}, це була найболючіша рокіровка вечора! Співчуває вся студія!`,
    ({ actor, target }) =>
      `${target} навіть не крутив, але Рокіровка занесла йому бали від ${actor}!`,
    ({ actor }) =>
      `Коли хотів обігнати всіх, але переплутав сторони — тримайся, ${actor}!`,
  ],
  wheel_shield_save: [
    ({ actor }) =>
      `Щит спрацював як швейцарський годинник! ${actor} відбив Банкрот і зберіг усі бали!`,
    ({ actor }) =>
      `Хитрюга ${actor}! Запасний Щит Анти-Банкрот щойно врятував тебе від спалення рейтингу!`,
    ({ actor }) =>
      `Бум об броню! ${actor} ламає щит, зате жоден бал не згорів!`,
    ({ actor }) =>
      `Страховка окупилась на сто відсотків — ${actor} уцілів проти Банкрота!`,
    ({ actor }) =>
      `Упс, Банкрот зламав зуби об щит ${actor}! Вчіться, як треба грати в шоу!`,
  ],
  wheel_bankrupt: [
    ({ actor, burned }) =>
      `Емоціонал демедж! ${actor} ловить Банкрот і спалює ${burned} балів у попіл!`,
    ({ actor }) =>
      `Череп посміхається: ${actor} влетів у Банкрот! Ось чому треба ловити Щит!`,
    ({ actor, burned }) =>
      `Мінус пів кишені — ${actor} втрачає ${burned} балів на червоному секторі!`,
    ({ actor }) =>
      `Сумний тромбон для ${actor}! Барабан сьогодні не має жодної пощади!`,
    ({ actor, burned }) =>
      `Тримайся, ${actor}, згоріло ${burned} балів — відіграєшся наступним словом!`,
  ],
  wheel_black_box: [
    ({ actor, effectTitle }) =>
      `Скринька відкрилась! Для ${actor} всередині ховалося: ${effectTitle}!`,
    ({ actor }) =>
      `Чорний ящик для ${actor} видає справжній сюрприз — інтрига до останньої секунди!`,
    ({ actor, effectTitle }) =>
      `Із темної скриньки вилітає ${effectTitle} спеціально для ${actor}!`,
    ({ actor }) =>
      `Оце рулетка всередині рулетки! ${actor} відкриває Чорну скриньку!`,
    ({ actor, effectTitle }) =>
      `Та-даам! ${actor} забирає зі скриньки: ${effectTitle}!`,
  ],
  wheel_challenge: [
    ({ actor }) =>
      `Турбо-челендж на 20 секунд від ${actor}! Наступна правильна літера дає +500 балів!`,
    ({ actor }) =>
      `Запущено Челендж від ${actor}! Хто перший вгадає літеру за 20 секунд — забере +500!`,
    ({ actor }) =>
      `Гонка почалась! У вас 20 секунд і +500 балів на кону! Дякуємо ${actor} за драйв!`,
    ({ actor }) =>
      `Не гальмуйте! Двадцять секунд на літеру і +500 у кишеню — крутий сектор від ${actor}!`,
  ],
  dj_order: [
    ({ nick, trackTitle }) =>
      `Опа, замовлення на пульт! DJ ${nick} ставить трек: ${trackTitle}!`,
    ({ nick, t2 }) =>
      `${t2.giftName} ${t2.minCoins}+ прилетіла! DJ ${nick}, пиши назву своєї пісні прямо в чат — пульт готовий!`,
    ({ nick, trackTitle }) =>
      `Увага студії: у нас діджей-сет! ${nick} замовив у ефір «${trackTitle}»!`,
    ({ nick, trackTitle }) =>
      `Розкачуємо TikTok! Скоро в ефірі заграє «${trackTitle}» від DJ ${nick}!`,
  ],
  boss_raid: [
    ({ nick, victim, points }) =>
      `Увага, РЕЙД БОСА! ${nick} забирає +${points} балів, відкриває дві літери і грабує ${victim} на 30%!`,
    ({ nick, t3 }) =>
      `Тримайтесь за екрани! ${nick} залетів із ${t3.giftName} (${t3.minCoins}+🪙) — полетів Супер-Спін x2!`,
    ({ nick, victim }) =>
      `${victim}, вибачай, це РЕЙД! ${nick} забрав 30% твоїх балів і забирає дві літери на табло!`,
  ],
  king_tier4: [
    ({ nick, victim, points }) =>
      `УСІМ ВСТАТИ! Король ${nick} входить у залу (+${points} б.), зносить 50% у ${victim} і вмикає Бліц x3!`,
    ({ nick, points }) =>
      `КОРОЛЬ ЕФІРУ! ${nick} забрав +${points} балів і отримав секретний PIN на власне слово!`,
    ({ nick, t4 }) =>
      `${t4.giftEmoji} Найдорожчий подарунок шоу (${t4.giftName}) від ${nick}! Секретне слово чекає!`,
  ],
  bomb_explode: [
    ({ word }) =>
      `БУУУМ! Бомба зірвалась — чат не встиг! Секретне слово було «${word}»! Беремо нове!`,
    ({ word }) =>
      `Таймер на нулі! Відповідь «${word}» згоріла, але наступне слово вже летить на 3D-табло!`,
    ({ word, top1 }) =>
      `Вибух у студії! Ніхто не розкусив «${word}», тому ${top1} тримає корону далі!`,
    ({ word }) =>
      `Час вийшов! Слово «${word}» лишилось нерозгаданим — у новому раунді не гальмуємо!`,
  ],
  donate_fever: [
    ({ seconds, t1 }) =>
      `ДОНАТ-ЛИХОМАНКА x2 на ${seconds} секунд! ${t1.giftName} (${t1.minCoins}🪙) зараз приносить удвічі більше балів!`,
    ({ seconds, t3 }) =>
      `Увага, золоті ${seconds} секунд x2! Навіть ${t3.giftName} зараз подвоює бали за подарунок!`,
    ({ seconds }) =>
      `ЛИХОМАНКА ПОДАРУНКІВ! Наступні ${seconds} секунд кожен донат сипле бали ×2!`,
    ({ t1, t2 }) =>
      `Вмикаємо золотий дощ ×2! Лови шанс кинути ${t1.giftName} або ${t2.giftName} із подвійним кушем!`,
  ],
  anti_silence: [
    ({ action, letter, reward }) =>
      action === 'letter'
        ? `Чат задумався — ШІ-Режисер сам відкрив літеру «${letter}»! Пишіть наступні в коментарі!`
        : `Тиша в студії! Ловіть +${reward} бонусних балів за наступну вгадану літеру за 20 секунд!`,
    ({ letter }) =>
      letter
        ? `Допомога залу: відкриваємо «${letter}»! Нагадую — можна писати «буква А» або «А 1»!`
        : `Прокидаємось! Хто першим влучить у літеру — забирає жирний бонус у ТОП-3!`,
    () =>
      `Агов, хто живий? Якщо TikTok ховає одну літеру — напиши «буква А» або «АА», гра розпізнає миттєво!`,
  ],
  member_welcome: [
    ({ nick, category }) =>
      `Вітаємо ${nick} у студії! Категорія «${category}» — влітай у чат із першою літерою!`,
    ({ nick }) =>
      `Опа, ${nick} щойно зайшов на вогник! Пиши українську букву або «буква А» в чат!`,
    ({ nick, top1 }) =>
      `${nick}, залітай у гру! Забери слово і посунь ${top1} із першого місця!`,
    ({ nick, likeRemaining }) =>
      `Привіт, ${nick}! Тапай екран — нам бракує ${likeRemaining} лайків до безкоштовного спіну!`,
  ],
  quiet: [
    ({ category, hidden, likeRemaining }) =>
      `Тема «${category}», лишилось ${hidden} літер! А до безкоштовного спіну ще ${likeRemaining} лайків!`,
    ({ likeRemaining }) =>
      `Чат не мовчить! Добивайте ${likeRemaining} тапів серцем і запустимо Народний спін для всіх!`,
    ({ category, pointsPerLetter }) =>
      `Хто розкусить цю загадку з категорії «${category}»? Навіть одна літера дає +${pointsPerLetter} балів!`,
    ({ hidden, maskedWord }) =>
      `На табло ${maskedWord} — ще ${hidden} закритих букв! Вмикайте інтуїцію і залітайте в ТОП-3!`,
    ({ top1 }) =>
      `Поки всі мовчать, ${top1} спокійно забирає корону! Невже ніхто не переб’є?!`,
    ({ t1, pointsPerLetter, pointsPerWord }) =>
      `За літеру +${pointsPerLetter}, за ціле слово +${pointsPerWord}, а за ${t1.giftName} (${t1.minCoins}🪙) крутиться барабан!`,
    ({ clue }) =>
      `Слухайте уважно загадку: «${String(clue || '').slice(0, 72)}» — які будуть версії?`,
    ({ likeRemaining }) =>
      `Поки думаєте над літерою — затисніть екран тапами! Залишилось ${likeRemaining} лайків до заряду!`,
    () =>
      `Лайфхак: якщо TikTok спам-фільтр не пропускає 1 букву — пишіть «буква О» або «О 1»!`,
    ({ bombActive, bombSecondsLeft }) =>
      bombActive
        ? `Таймер бомби цокає — лишилось ${bombSecondsLeft} секунд! Не дайте слову згоріти!`
        : `Чат, активніше! Напиши хоча б одну літеру — ти можеш здивувати сам себе!`,
    ({ t2, djActive, djTrack }) =>
      djActive
        ? `У студії вже грає трек від ${djTrack}! Хочеш свій? ${t2.giftName} (${t2.minCoins}🪙)!`
        : `Хто стане діджеєм ефіру? Подарунок ${t2.giftName} (${t2.minCoins}🪙) ставить твою пісню на всю студію!`,
    ({ wrongLettersSummary, hidden, maskedWord }) =>
      wrongLettersSummary
        ? `Підказка від Моаї: букви «${wrongLettersSummary}» вже мимо! На табло ${maskedWord} (ще ${hidden}).`
        : `Слово тримає інтригу: ${maskedWord} — закрито ${hidden} літер! Хто зламає код першим?`,
    ({ djActive, djNick, djTrackTitle, clue }) =>
      djActive
        ? `Під трек «${djTrackTitle}» від ${djNick} думається швидше! Загадка: «${String(clue || '').slice(0, 48)}».`
        : `Моаї дивиться на загадку «${String(clue || '').slice(0, 52)}» і чекає сміливців у чаті!`,
    ({ hasTwoLeaders, top1, top2, gap12 }) =>
      hasTwoLeaders
        ? `${top1} веде перед ${top2} на ${gap12} балів — одна вдала літера може все перевернути!`
        : `Корона ще не приклеїлась до ${top1}! Залітайте в чат і забирайте перше місце!`,
  ],
  letter_miss: [
    ({ nick, letter, wrongLettersSummary }) =>
      `${nick}, літера «${letter}» полетіла у смітник! Уже промазали: ${wrongLettersSummary || letter}!`,
    ({ nick, letter, hidden, clue }) =>
      `Отакої, ${nick}: «${letter}» не підійшла! Перечитайте загадку «${String(clue || '').slice(0, 44)}», лишилось ${hidden}.`,
    ({ missStreak, wrongLettersSummary, nick }) =>
      missStreak >= 3
        ? `ТРИ ПРОМАХИ ПОСПІЛЬ! ${nick}, брова вгору — мимо: ${wrongLettersSummary || 'нічого немає'}!`
        : `Мимо каси, ${nick}! Обережно, вже повз пролетіли: ${wrongLettersSummary || letter}!`,
    ({ nick, letter, maskedWord }) =>
      `${nick} шукав «${letter}», але тут пусто! Свіже табло: ${maskedWord}!`,
    ({ letter, hidden, bombActive, bombSecondsLeft }) =>
      bombActive
        ? `«${letter}» у молоко, а до бомби ${bombSecondsLeft}с! Рятуйте останні ${hidden} літер!`
        : `«${letter}» пролітає повз! Ще ${hidden} закритих клітинок чекають на геніїв!`,
    ({ nick, wrongLettersSummary, revealedCount }) =>
      `Не туди, ${nick}! Відкрили ${revealedCount} букв, а в архіві промахів вже: ${wrongLettersSummary || 'свіжа хиба'}.`,
  ],
  letter_repeat: [
    ({ nick, letter }) =>
      `${nick}, очі відкрий — «${letter}» вже горить золотом на 3D-табло!`,
    ({ nick, letter, hidden }) =>
      `Ей, ${nick}, «${letter}» вже відкрили раніше! Полюй на решту ${hidden} закритих літер!`,
    ({ nick, letter, maskedWord }) =>
      `${nick} трошки проспав і знову пише «${letter}»! Глянь на маску: ${maskedWord}!`,
    ({ nick, letter, pointsPerLetter }) =>
      `${nick}, за повтор «${letter}» я можу лише підняти брову! За свіжу дають +${pointsPerLetter}!`,
    ({ letter, clue }) =>
      `Літеру «${letter}» уже всі бачать! Подумайте краще над загадкою: «${String(clue || '').slice(0, 44)}»!`,
  ],
  wheel_jackpot: [
    ({ nick, gain, top1 }) =>
      `ДЖЕКПОООТ! ${nick} зриває +${gain} балів і вже дихає в спину ${top1}!`,
    ({ nick, gain, sectorLabel }) =>
      `Чисте золото! ${nick} вибиває «${sectorLabel || 'Джекпот'}» на +${gain} балів!`,
    ({ nick, gain, maskedWord }) =>
      `Королівський заніс для ${nick}: +${gain} балів у рейтинг, а на табло ще ${maskedWord}!`,
    ({ nick, gain, gap12 }) =>
      `БАМ! ${nick} бере +${gain} балів на барабані — відрив лідера ${gap12} під прицілом!`,
    ({ nick, gain }) =>
      `Барабан розщедрився: +${gain} балів летять прямо в кишеню ${nick}!`,
  ],
  wheel_points: [
    ({ nick, gain, sectorLabel }) =>
      `Клац-клац — сектор «${sectorLabel || 'Приз'}» віддає +${gain} балів для ${nick}!`,
    ({ nick, gain, top1Score }) =>
      `${nick} крутить у жирний плюс на +${gain} балів! До лідера (${top1Score}) стає гаряче!`,
    ({ nick, gain, t1 }) =>
      `+${gain} балів залітає ${nick}! Хочеш так само? ${t1.giftName} (${t1.minCoins}🪙)!`,
    ({ nick, gain, hidden }) =>
      `${nick} забрав +${gain} балів зі спіну! Тепер добийте решту ${hidden} букв!`,
    ({ nick, gain }) =>
      `Хороший оберт для ${nick}: +${gain} балів чесно і по-царськи!`,
  ],
  wheel_double: [
    ({ nick }) =>
      `РАКЕТА x2! ${nick} вмикає подвійні бали для всього ефіру на цей раунд!`,
    ({ nick, hidden }) =>
      `Епік від ${nick}: сектор x2 БАЛІВ! Хапайте останні ${hidden} букв за подвійним тарифом!`,
    ({ nick, pointsPerWord }) =>
      `${nick} подвоює ставки! Тепер вгадане слово коштує аж ${pointsPerWord * 2} балів!`,
    ({ nick }) =>
      `Оце підкрутка від ${nick}! Усі літери та слова раунду щойно помножились на два!`,
  ],
  wheel_open_letter: [
    ({ nick, gain, hidden }) =>
      `БОНУСНА ЛІТЕРА! ${nick} відкриває букву барабаном і бере +${gain} балів (лишилось ${hidden})!`,
    ({ nick, maskedWord }) =>
      `${nick} вибив рятівну літеру на колесі! Табло вже показує: ${maskedWord}!`,
    ({ nick, gain, category }) =>
      `Снайпер ${nick} відкриває букву +${gain} балів у категорії «${category}»!`,
    ({ nick, clue, hidden }) =>
      `Плитка перевернулась завдяки ${nick}! Закрито ще ${hidden} букв до «${String(clue || '').slice(0, 40)}»!`,
  ],
  wheel_hint: [
    ({ nick, gain, hint1Text, hint2Text }) =>
      `${nick} відкрив підказку (+${gain} б.): «${hint2Text || hint1Text || 'Читайте табло уважніше!'}»!`,
    ({ nick, gain, hidden }) =>
      `Сектор ПІДКАЗКА для ${nick} (+${gain} б.)! Лишилось ${hidden} літер — пора брати слово!`,
    ({ nick, category }) =>
      `Барабан подав руку допомоги: ${nick} розкрив підказку у темі «${category}»!`,
    ({ nick, gain }) =>
      `${nick} викрутив підказку і +${gain} балів! Тепер навіть Моаї здогадався б!`,
  ],
  wheel_shield_gain: [
    ({ nick, gain }) =>
      `БРОНЯ НА МІСЦІ! ${nick} хапає Щит Анти-Банкроту і +${gain} балів!`,
    ({ nick, gain }) =>
      `${nick} закрився золотим Щитом (+${gain} б.) — жоден Банкрот тепер не зріже очки!`,
    ({ nick, top1 }) =>
      `Хитрий хід, ${nick}: Щит у кишені й бонусні бали у гонитві за ${top1}!`,
    ({ nick, gain }) =>
      `Плюс +${gain} балів і Щит безпеки для ${nick}! Серйозна заявка на Короля!`,
  ],
  bankrupt: [
    ({ nick, burned, shieldSaved }) =>
      shieldSaved
        ? `ЩИТ СПРАЦЮВАВ! ${nick} уберіг усі бали від Банкроту!`
        : burned > 0
          ? `КАТАСТРОФА! БАНКРОТ зрізав -${burned} балів у ${nick}! У мене аж щелепа відвисла!`
          : `${nick} зловив Банкрот у нуль! Головне — не здаватись і відбити на слові!`,
    ({ nick, burned }) =>
      `Ой-ой, ${nick}! Сектор ЧЕРЕП спалив ${burned} балів — камбек року починається зараз!`,
    ({ nick, clue }) =>
      `Барабан не пробачив ${nick}! Поки він оговтується, добийте загадку: «${String(clue || '').slice(0, 42)}»!`,
    ({ nick, top1 }) =>
      `${nick} полетів на Банкрот, і ${top1} полегшено видихнув у ТОП-1!`,
  ],
  like_charge: [
    ({ likesTarget }) =>
      `ЗАРЯД 100%! Чат натапав ${likesTarget} лайків — НАРОДНИЙ СПІН ЛЕТИТЬ НА БАРАБАН!`,
    ({ likesTarget, maskedWord }) =>
      `${likesTarget} ЛАЙКІВ ПРОБИТО! Народний спін крутиться, на табло вже ${maskedWord}!`,
    ({ likesTarget, hidden }) =>
      `Красавчики! ${likesTarget} тапів зібрали безкоштовний прокрут, поки закрито ${hidden} літер!`,
    ({ hidden, t1 }) =>
      `Енергія чату 100%! Халявний спін пішов, а наступний VIP-прокрут — ${t1.giftName} (${t1.minCoins}🪙), ще ${hidden} букв!`,
  ],
};

function renderContextualPhrase(tpl, ctx) {
  try {
    return typeof tpl === 'function' ? tpl(ctx) : String(tpl || '');
  } catch {
    return '';
  }
}

export function buildContextualBotLine({
  eventType = 'quiet',
  gameState = null,
  extra = {},
  recentHistory = [],
} = {}) {
  const ctx = buildRichGameContext(gameState, extra);

  let chosenKey = eventType;
  if (eventType === 'quiet' && ctx.hasTwoLeaders && ctx.gap12 <= 450 && Math.random() < 0.35) {
    chosenKey = 'leader_gap';
  } else if (eventType === 'quiet' && ctx.hidden > 0 && ctx.hidden <= 2 && Math.random() < 0.45) {
    chosenKey = 'finisher';
  } else if (eventType === 'quiet' && ctx.wrongLetters.length >= 3 && Math.random() < 0.28) {
    chosenKey = 'letter_miss';
  } else if (eventType === 'bankrupt' && ctx.shieldSaved) {
    chosenKey = 'wheel_shield_save';
  }

  const pool =
    CONTEXTUAL_BANK[chosenKey] ||
    CONTEXTUAL_BANK[eventType] ||
    (eventType === 'bankrupt' ? CONTEXTUAL_BANK.wheel_bankrupt : null) ||
    CONTEXTUAL_BANK.quiet;

  const recentSet = new Set((recentHistory || []).slice(-25));
  const candidates = pool
    .map((fn) => renderContextualPhrase(fn, ctx))
    .filter((txt) => txt && !recentSet.has(txt));

  const fallbackAll = pool.map((fn) => renderContextualPhrase(fn, ctx)).filter(Boolean);
  const pickList = candidates.length ? candidates : fallbackAll;
  const picked = pickList[Math.floor(Math.random() * pickList.length)] || '';

  if (picked && Array.isArray(recentHistory)) {
    recentHistory.push(picked);
    if (recentHistory.length > 25) {
      recentHistory.splice(0, recentHistory.length - 25);
    }
  }
  return picked;
}

export async function generateContextualGeminiLine({
  apiKey = '',
  eventType = 'quiet',
  gameState = null,
  extra = {},
  recentHistory = [],
  timeoutMs = 2000,
} = {}) {
  const cleanKey = String(apiKey || '').trim();
  const fallback = buildContextualBotLine({ eventType, gameState, extra, recentHistory });
  if (!cleanKey) return fallback;

  // Never include wordSecret in context/prompt; only extract locally to enforce anti-spoiler scrub
  const rawSecret = String(extra?._secretWord || gameState?.round?.wordSecret || '').trim();
  const safeExtra = extra && typeof extra === 'object' ? { ...extra } : {};
  delete safeExtra._secretWord;

  try {
    const ctx = buildRichGameContext(gameState, safeExtra);
    const systemInstruction = `Ти — харизматичний український 3D-маскот Сігма-Моаї у золотій короні на TikTok LIVE.
Відповідай СТРОГО ОДНИМ гострим, смішним, живим реченням українською (8–15 слів), обов’язково прив’язуючись до конкретного факту з event і context.
Можеш тонко пожартувати над змістом самої загадки.
СУВОРО ЗАБОРОНЕНО називати або палити загадане слово, вигадувати неіснуючі ціни подарунків чи вживати мати/росіянізми.`;

    const prompt = [
      `event=${eventType}`,
      `maskedWord=${ctx.maskedWord} (revealed=${ctx.revealedCount}/${ctx.wordLen}, hidden=${ctx.hidden})`,
      `category=${ctx.category}; riddle=${ctx.riddle}`,
      ctx.wrongLettersSummary ? `wrongLetters=${ctx.wrongLettersSummary}` : '',
      ctx.hint1Text ? `hint1=${ctx.hint1Text}` : '',
      ctx.hint2Text ? `hint2=${ctx.hint2Text}` : '',
      ctx.bombActive ? `bombSecondsLeft=${ctx.bombSecondsLeft}` : '',
      ctx.feverActive ? `feverActive=true (${ctx.feverSecondsLeft}s)` : '',
      ctx.blitzActive ? `blitzActive=x${ctx.blitzMultiplier} (${ctx.blitzSecondsLeft}s)` : '',
      ctx.djActive ? `djActive=true djNick=${ctx.djNick} djTrackTitle=${ctx.djTrackTitle}` : '',
      `top3=${ctx.top3Summary}; gap12=${ctx.gap12}`,
      `likeRemaining=${ctx.likeRemaining}`,
      `giftTiers=${ctx.t1.giftName}:${ctx.t1.minCoins}🪙, ${ctx.t2.giftName}:${ctx.t2.minCoins}🪙, ${ctx.t3.giftName}:${ctx.t3.minCoins}🪙, ${ctx.t4.giftName}:${ctx.t4.minCoins}🪙`,
      `eventPayload=${JSON.stringify(safeExtra)}`,
    ]
      .filter(Boolean)
      .join(' | ');

    const raw = await callGeminiStructured({
      apiKey: cleanKey,
      systemInstruction,
      prompt,
      schema: null,
      timeoutMs,
    });
    const clean = String(raw || '')
      .replace(/["«»*`\n\r]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const secretNorm = rawSecret.toUpperCase().replace(/[^А-ЩЬЮЯЄІЇҐ]/g, '');
    const cleanNorm = clean.toUpperCase().replace(/[^А-ЩЬЮЯЄІЇҐ]/g, '');
    const spoilsSecret = secretNorm.length >= 4 && cleanNorm.includes(secretNorm);
    const wordsCount = clean ? clean.split(/\s+/).length : 0;

    if (!spoilsSecret && clean.length >= 10 && clean.length <= 185 && wordsCount >= 4 && wordsCount <= 24) {
      if (Array.isArray(recentHistory)) {
        recentHistory.push(clean);
        if (recentHistory.length > 25) recentHistory.splice(0, recentHistory.length - 25);
      }
      return clean;
    }
  } catch {
    // Smooth local fallback
  }
  return fallback;
}
