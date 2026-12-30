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

// =========================================================
// CONTEXTUAL AI BOT BRAIN (85+ TEMPLATES + ANTI-REPEAT 15)
// =========================================================
const CONTEXTUAL_BANK = {
  leader_gap: [
    ({ top1, top2, gap }) =>
      `До трону ${top1} лишилось усього ${gap} балів — ${top2}, один Пончик чи Кепка і ти перший!`,
    ({ top1, top2, gap }) =>
      `Гаряча погоня в ТОП-3! Між ${top1} і ${top2} розрив лише ${gap} балів!`,
    ({ top1, gap }) =>
      `Корона ${top1} під загрозою: перевага всього ${gap} балів! Хто кине Рейд 199 або забере слово?!`,
    ({ top1, top2, gap }) =>
      `${top2} дихає в спину лідеру ${top1} — усього ${gap} балів різниці!`,
    ({ top1, gap }) =>
      `Увага! До першого місця ${top1} бракує буквально ${gap} балів — вгадана літера чи спін усе перевернуть!`,
    ({ top1, top2, gap }) =>
      `${top1} тримає корону, але ${top2} відстає на жалюгідні ${gap} балів!`,
    ({ top1, gap }) =>
      `Тривога для ${top1}! Відрив скоротився до ${gap} балів — зараз почнеться заруба!`,
    ({ top1, top2 }) =>
      `Дуель ефіру: ${top1} проти ${top2}! Хто перший дотягнеться до наступної літери?`,
    ({ top1, gap }) =>
      `Справжній трилер: ${top1} попереду на ${gap} балів. Один Рейд Боса — і на троні новий король!`,
    ({ top2, gap }) =>
      `${top2}, не спати! Забирай це слово цілком — тобі треба всього ${gap} балів до ТОП-1!`,
  ],
  finisher: [
    ({ hidden, category }) =>
      `Лишилось усього ${hidden} закритих літери в темі «${category}»! Хто забере слово першим?!`,
    ({ hidden, wordLen }) =>
      `Слово з ${wordLen} літер майже відкрите — залишилось ${hidden}! Пишіть повну відповідь у чат!`,
    ({ hidden, top1 }) =>
      `Фінальний ривок: ${hidden} літери до кінця! ${top1} напружується, бо зараз хтось вирве +250 балів!`,
    ({ hidden }) =>
      `Один крок до перемоги! Закрито лише ${hidden} плитки — хто найшвидший у чаті?`,
    ({ hidden, clue }) =>
      `Підказую ритм: ${hidden} літери лишилось! Перечитайте загадку ще раз і добийте її!`,
    ({ hidden }) =>
      `Саспенс на максимумі — усього ${hidden} букви до розгадки! Не підглядати в Ґуґл!`,
    ({ hidden }) =>
      `Всього ${hidden} закритих плитки! Хто зараз напише правильне слово цілком — забирає овації студії!`,
    ({ hidden }) =>
      `Ну вже ж очевидно! ${hidden} літери лишилось — тисніть газ у коментарях!`,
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
    ({ actor, victim }) =>
      `${victim} не встиг моргнути, як ${actor} зробив гоп-стоп прямо на очах у всього чату!`,
    ({ actor }) =>
      `Барабан любить наглих! ${actor} вибиває Гоп-Стоп — тепер у рейтингу спекотно!`,
    ({ victim }) =>
      `Оце підстава для ${victim}! Помста через Рейд 199 буде солодкою!`,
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
      `Той самий момент, коли страховка окупилась на сто відсотків — ${actor} уцілів проти Банкрота!`,
    ({ actor }) =>
      `Мінус щит, зате весь кеш цілий! ${actor} посміхається Банкроту прямо в очі!`,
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
    ({ actor }) =>
      `Кривавий Банкрот збиває корону з ${actor}! Хто наступний ризикне крутанути?`,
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
    ({ actor }) =>
      `Навіть ведучий не знав, що в Чорній скриньці для ${actor} — але шоу того варте!`,
    ({ actor, effectTitle }) =>
      `Та-даам! ${actor} забирає зі скриньки: ${effectTitle}!`,
  ],
  wheel_challenge: [
    ({ actor }) =>
      `Турбо-челендж на 20 секунд від ${actor}! Наступна правильна літера дає +500 балів!`,
    ({ actor }) =>
      `Запущено Челендж від ${actor}! Хто перший вгадає літеру за 20 секунд — забере жирні +500!`,
    ({ actor }) =>
      `Гонка почалась! У вас 20 секунд і +500 балів на кону! Дякуємо ${actor} за драйв!`,
    ({ actor }) =>
      `Час пішов! ${actor} активував 20-секундний спринт за +500 бонусних балів!`,
    ({ actor }) =>
      `Не гальмуйте! Двадцять секунд на літеру і +500 у кишеню — крутий сектор від ${actor}!`,
  ],
  dj_order: [
    ({ nick, trackTitle }) =>
      `Опа, замовлення на пульт! DJ ${nick} ставить трек: ${trackTitle}!`,
    ({ nick }) =>
      `Кепка 99+ прилетіла! DJ ${nick}, пиши назву своєї пісні прямо в чат — пульт готовий!`,
    ({ nick, trackTitle }) =>
      `Увага студії: у нас діджей-сет! ${nick} замовив у ефір «${trackTitle}»!`,
    ({ nick }) =>
      `Мінус літера на табло і плюс вайб: ${nick} бере керування музикою в студії!`,
    ({ nick, trackTitle }) =>
      `Розкачуємо TikTok! Скоро в ефірі заграє «${trackTitle}» від DJ ${nick}!`,
  ],
  boss_raid: [
    ({ nick, victim, points }) =>
      `Увага, РЕЙД БОСА! ${nick} забирає +${points} балів, відкриває дві літери і грабує ${victim} на 30%!`,
    ({ nick }) =>
      `Тримайтесь за екрани! ${nick} залетів із 199+ монетами — полетів Супер-Спін x2!`,
    ({ nick, victim }) =>
      `${victim}, вибачай, це РЕЙД! ${nick} забрав 30% твоїх балів і забирає дві літери на табло!`,
    ({ nick }) =>
      `Щит + x2 на весь раунд! ${nick} робить нещадний Рейд Боса!`,
    ({ nick }) =>
      `Окуляри донатера заряджені! ${nick} рве таблицю лідерів і крутить колесо з множником два!`,
  ],
  king_tier4: [
    ({ nick, victim }) =>
      `УСІМ ВСТАТИ! Король ${nick} входить у залу, зносить 50% у ${victim} і вмикає Супер-Бліц x3!`,
    ({ nick }) =>
      `КОРОЛЬ ЕФІРУ! ${nick} засипав студію золотом, забрав +5000 балів і може замовити своє слово!`,
    ({ nick }) =>
      `Найдорожчий подарунок шоу! ${nick} отримує секретний PIN-код для власного слова!`,
    ({ nick }) =>
      `Золота епоха в ефірі! ${nick} став Королем і ввімкнув потрійні бали на 45 секунд!`,
    ({ nick, victim }) =>
      `${victim} втрачає половину очок — корону примусово перехоплює новий монарх ${nick}!`,
  ],
  quiet: [
    ({ category, hidden, likeRemaining }) =>
      `Тема «${category}», лишилось ${hidden} літер! А до безкоштовного спіну ще ${likeRemaining} лайків!`,
    ({ likeRemaining }) =>
      `Чат не мовчить! Добивайте ${likeRemaining} тапів серцем і запустимо Народний спін для всіх!`,
    ({ category }) =>
      `Хто розкусить цю загадку з категорії «${category}»? Навіть одна літера приносить бали в рейтинг!`,
    ({ hidden }) =>
      `На табло ще ${hidden} закритих букв — вмикайте інтуїцію і залітайте в ТОП-3!`,
    ({ top1 }) =>
      `Поки всі мовчать, ${top1} спокійно забирає корону! Невже ніхто не переб’є?!`,
    ({ category }) =>
      `Нагадую: за правильну літеру +40 балів, за ціле слово +250, а за Пончик 30+ крутиться барабан!`,
    ({ clue }) =>
      `Слухайте уважно загадку ще раз: «${String(clue || '').slice(0, 72)}» — які будуть версії?`,
    ({ hidden }) =>
      `Відкрито вже майже половину? Ні, ще ${hidden} літер чекають свого героя! Пишіть у чат!`,
    ({ category }) =>
      `Коли чат тупить — ведучий підколює! Тема «${category}» простіша, ніж здається!`,
    ({ likeRemaining }) =>
      `Поки думаєте над літерою — затисніть екран тапами! Залишилось ${likeRemaining} лайків до заряду!`,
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
  const leaderboard = gameState?.leaderboard || [];
  const round = gameState?.round || {};
  const likeMeter = gameState?.likeMeter || {};
  const revealed = round.revealedLetters || [];
  const hidden = revealed.filter((x) => x === null).length;

  const top1Row = leaderboard[0];
  const top2Row = leaderboard[1];
  const top1 = top1Row?.nickname || 'Лідер';
  const top2 = top2Row?.nickname || 'Претендент';
  const gap =
    top1Row && top2Row ? Math.max(1, Number(top1Row.score || 0) - Number(top2Row.score || 0)) : 50;

  let chosenKey = eventType;
  if (eventType === 'quiet' && top1Row && top2Row && gap <= 450 && Math.random() < 0.45) {
    chosenKey = 'leader_gap';
  } else if (eventType === 'quiet' && hidden > 0 && hidden <= 2 && Math.random() < 0.55) {
    chosenKey = 'finisher';
  }

  const pool =
    CONTEXTUAL_BANK[chosenKey] || CONTEXTUAL_BANK[eventType] || CONTEXTUAL_BANK.quiet;

  const ctx = {
    top1,
    top2,
    gap,
    hidden,
    wordLen: revealed.length || round.wordLength || 6,
    category: round.category || 'УКР ЖИЗА',
    clue: round.clue || '',
    likeRemaining: Math.max(10, Number(likeMeter.target || 10000) - Number(likeMeter.current || 0)),
    actor: extra.actor || top1,
    victim: extra.victim || top2,
    target: extra.target || top2,
    stolen: extra.stolen || 0,
    burned: extra.burned || 0,
    nick: extra.nick || top1,
    points: extra.points || 0,
    effectTitle: extra.effectTitle || 'Сюрприз',
    trackTitle: extra.trackTitle || 'секретний трек',
  };

  const recentSet = new Set((recentHistory || []).slice(-15));
  const candidates = pool
    .map((fn) => renderContextualPhrase(fn, ctx))
    .filter((txt) => txt && !recentSet.has(txt));

  const fallbackAll = pool.map((fn) => renderContextualPhrase(fn, ctx)).filter(Boolean);
  const pickList = candidates.length ? candidates : fallbackAll;
  const picked = pickList[Math.floor(Math.random() * pickList.length)] || '';

  if (picked && Array.isArray(recentHistory)) {
    recentHistory.push(picked);
    if (recentHistory.length > 15) {
      recentHistory.splice(0, recentHistory.length - 15);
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
} = {}) {
  const cleanKey = String(apiKey || '').trim();
  const fallback = buildContextualBotLine({ eventType, gameState, extra, recentHistory });
  if (!cleanKey) return fallback;

  try {
    const round = gameState?.round || {};
    const lb = gameState?.leaderboard || [];
    const top1 = lb[0] ? `${lb[0].nickname} (${lb[0].score})` : 'немає';
    const top2 = lb[1] ? `${lb[1].nickname} (${lb[1].score})` : 'немає';
    const hidden = (round.revealedLetters || []).filter((x) => x === null).length;

    const systemInstruction = `Ти — харизматичний український ШІ-ведучий вірусного TikTok-телешоу «БАНКРОТ ЧИ КОРОЛЬ 3D».
Говори живою українською, БЕЗ матів і росіянізмів, СТРОГО ОДНЕ коротке речення (до 14 слів), з гумором і азартом. Не розкривай загадане слово!`;

    const prompt = `Подія: ${eventType}. Категорія: ${round.category || 'шоу'}. Загадка: «${round.clue || ''}». Закрито літер: ${hidden}. ТОП-1: ${top1}. ТОП-2: ${top2}. Деталі: ${JSON.stringify(extra)}.`;

    const raw = await callGeminiStructured({
      apiKey: cleanKey,
      systemInstruction,
      prompt,
      schema: null,
    });
    const clean = String(raw || '').replace(/["«»*]/g, '').trim();
    if (clean.length >= 6 && clean.length <= 160) {
      if (Array.isArray(recentHistory)) {
        recentHistory.push(clean);
        if (recentHistory.length > 15) recentHistory.splice(0, recentHistory.length - 15);
      }
      return clean;
    }
  } catch {
    // Smooth local fallback
  }
  return fallback;
}
