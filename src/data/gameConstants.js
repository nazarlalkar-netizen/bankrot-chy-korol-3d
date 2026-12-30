export const WHEEL_SECTORS = [
  {
    id: 'bankrupt',
    label: 'БАНКРОТ 💀',
    shortLabel: 'БАНКРОТ',
    icon: '💀',
    color: '#680C22',
    accent: '#E11D48',
    textColor: '#F8FAFC',
    type: 'bankrupt',
  },
  {
    id: 'jackpot',
    label: 'ДЖЕКПОТ +1000 👑',
    shortLabel: 'ДЖЕКПОТ',
    icon: '👑',
    color: '#6E4409',
    accent: '#D8B46A',
    textColor: '#F8FAFC',
    type: 'jackpot',
    value: 1000,
  },
  {
    id: 'gopStop',
    label: 'ГОП-СТОП 🔫',
    shortLabel: 'ГОП-СТОП',
    icon: '🔫',
    color: '#3F1568',
    accent: '#A855F7',
    textColor: '#F8FAFC',
    type: 'gop_stop',
  },
  {
    id: 'blackBox',
    label: 'СКРИНЬКА 📦',
    shortLabel: 'СКРИНЬКА',
    icon: '📦',
    color: '#11182D',
    accent: '#D8B46A',
    textColor: '#F8FAFC',
    type: 'black_box',
  },
  {
    id: 'x2',
    label: 'x2 БАЛІВ ⚡',
    shortLabel: 'x2 БАЛІВ',
    icon: '⚡',
    color: '#142A54',
    accent: '#D8B46A',
    textColor: '#F8FAFC',
    type: 'double',
  },
  {
    id: 'castling',
    label: 'РОКІРОВКА 🔄',
    shortLabel: 'РОКІРОВКА',
    icon: '🔄',
    color: '#0A403A',
    accent: '#10B981',
    textColor: '#F8FAFC',
    type: 'castling',
  },
  {
    id: 'openLetter',
    label: 'ЛІТЕРА+ 🔓',
    shortLabel: 'ЛІТЕРА+',
    icon: '🔓',
    color: '#094A35',
    accent: '#10B981',
    textColor: '#F8FAFC',
    type: 'open_letter',
    value: 300,
  },
  {
    id: 'plus500',
    label: 'БОНУС +500 🎯',
    shortLabel: '+500',
    icon: '🎯',
    color: '#0E305C',
    accent: '#38BDF8',
    textColor: '#F8FAFC',
    type: 'points',
    value: 500,
  },
  {
    id: 'lucky777',
    label: 'СЛОТ +777 🎰',
    shortLabel: '+777',
    icon: '🎰',
    color: '#10492C',
    accent: '#10B981',
    textColor: '#F8FAFC',
    type: 'points',
    value: 777,
  },
  {
    id: 'hint',
    label: 'ПІДКАЗКА 💡',
    shortLabel: 'ПІДКАЗКА',
    icon: '💡',
    color: '#5D3507',
    accent: '#D8B46A',
    textColor: '#F8FAFC',
    type: 'hint',
    value: 250,
  },
  {
    id: 'challenge',
    label: 'ЧЕЛЕНДЖ 🔥',
    shortLabel: 'ЧЕЛЕНДЖ',
    icon: '🔥',
    color: '#64210B',
    accent: '#EA580C',
    textColor: '#F8FAFC',
    type: 'challenge',
    value: 500,
  },
  {
    id: 'shield',
    label: 'ЩИТ +300 🛡️',
    shortLabel: 'ЩИТ +300',
    icon: '🛡️',
    color: '#0D3856',
    accent: '#38BDF8',
    textColor: '#F8FAFC',
    type: 'shield',
    value: 300,
  },
];

export const GIFT_TIERS_DISPLAY = [
  {
    tier: 1,
    emoji: '🍩',
    title: 'Пончик · 30🪙',
    rangeHint: '30+',
    actionText: '🎡 Крутиш барабан · +500',
    minKey: 'tier1MinCoins',
    fallbackCoins: 30,
    accent: 'amber',
  },
  {
    tier: 2,
    emoji: '🎉',
    title: 'Конфетті · 100🪙',
    rangeHint: '🎩 99+',
    actionText: '🎵 Твоя пісня + буква · +1К',
    minKey: 'tier2MinCoins',
    fallbackCoins: 99,
    accent: 'cyan',
  },
  {
    tier: 3,
    emoji: '🥊',
    title: 'Рукавиці · 299🪙',
    rangeHint: '💖 199+',
    actionText: '🔫 Рейд -30% ТОП-1 + x2 · +2К',
    minKey: 'tier3MinCoins',
    fallbackCoins: 199,
    accent: 'purple',
  },
  {
    tier: 4,
    emoji: '💸',
    title: 'Пістолет · 500🪙',
    rangeHint: '500+',
    actionText: '👑 Своє слово + Бліц x3 · +5К',
    minKey: 'tier4MinCoins',
    fallbackCoins: 500,
    accent: 'gold',
  },
];

export const HUD_ROTATING_TIPS = [
  '🍩 Кинь Пончик (30🪙) — твоя аватарка на 3D-барабані + 500 балів!',
  '🎉 Кинь Капелюх (99🪙) або Конфетті (100🪙) — став свою пісню на ефір!',
  '🥊 Кинь Сердечки (199🪙) або Рукавиці (299🪙) — вкради 30% балів у ТОП-1!',
  '💸 Кинь Грошовий пістолет (500🪙) — загадай СВОЄ слово і вруби Бліц x3!',
  '❤️ Набийте 10 000 лайків разом — барабан крутиться БЕЗКОШТОВНО!',
];

export const MEME_SLOTS = [
  {
    slot: 1,
    id: 'meme_1',
    emoji: '💀',
    title: 'РОЗЙОБ / БАНКРОТ',
    shortTitle: 'РОЗЙОБ',
    stamp: '💀 ТОТАЛЬНИЙ РОЗЙОБ',
    accent: '#FF2A54',
    effect: 'boom',
  },
  {
    slot: 2,
    id: 'meme_2',
    emoji: '🤡',
    title: 'ТОТАЛЬНИЙ КРІНЖ',
    shortTitle: 'КРІНЖ',
    stamp: '🤡 ТОТАЛЬНИЙ КРІНЖ',
    accent: '#FFB800',
    effect: 'none',
  },
  {
    slot: 3,
    id: 'meme_3',
    emoji: '😂',
    title: 'ІСТЕРИКА',
    shortTitle: 'ІСТЕРИКА',
    stamp: '😂 ІСТЕРИКА В ЧАТІ',
    accent: '#00F5A0',
    effect: 'none',
  },
  {
    slot: 4,
    id: 'meme_4',
    emoji: '🗿',
    title: 'БРУХ / ПАУЗА',
    shortTitle: 'БРУХ',
    stamp: '🗿 БРУХ МОМЕНТ',
    accent: '#CBD5E1',
    effect: 'boom',
  },
  {
    slot: 5,
    id: 'meme_5',
    emoji: '🚨',
    title: 'ПОЛІЦІЯ МЕМІВ',
    shortTitle: 'ПОЛІЦІЯ',
    stamp: '🚨 ПОЛІЦІЯ МЕМІВ!',
    accent: '#3B82F6',
    effect: 'siren_lights',
  },
  {
    slot: 6,
    id: 'meme_6',
    emoji: '🔥',
    title: 'ШОК / ДРАМА',
    shortTitle: 'ДРАМА',
    stamp: '🔥 ШОК КОНТЕНТ!',
    accent: '#FF6B2B',
    effect: 'boom',
  },
  {
    slot: 7,
    id: 'meme_7',
    emoji: '🥁',
    title: 'БА-ДУМ-ТСС',
    shortTitle: 'БА-ДУМ',
    stamp: '🥁 БА-ДУМ-ТСС!',
    accent: '#FFE07D',
    effect: 'none',
  },
  {
    slot: 8,
    id: 'meme_8',
    emoji: '💸',
    title: 'КАСА ПІШЛА',
    shortTitle: 'КАСА',
    stamp: '💸 КАСА ПІШЛА!',
    accent: '#00F5A0',
    effect: 'gold_flash',
  },
  {
    slot: 9,
    id: 'meme_9',
    emoji: '🎺',
    title: 'ЕПІЧНИЙ ФЕЙЛ',
    shortTitle: 'ФЕЙЛ',
    stamp: '🎺 ЕПІЧНИЙ ФЕЙЛ',
    accent: '#FF2A54',
    effect: 'none',
  },
  {
    slot: 10,
    id: 'meme_10',
    emoji: '👑',
    title: 'КОРОЛЬ У ХАТІ',
    shortTitle: 'КОРОЛЬ',
    stamp: '👑 КОРОЛЬ У ХАТІ',
    accent: '#FFB800',
    effect: 'gold_flash',
  },
  {
    slot: 11,
    id: 'meme_11',
    emoji: '⚡',
    title: 'ХАЙП-ГОРН',
    shortTitle: 'ХАЙП',
    stamp: '⚡ МАКСИМАЛЬНИЙ ХАЙП',
    accent: '#A855F7',
    effect: 'boom',
  },
  {
    slot: 12,
    id: 'meme_12',
    emoji: '👏',
    title: 'ОПЛЕСКИ СТУДІЇ',
    shortTitle: 'ОПЛЕСКИ',
    stamp: '👏 БРАВО СТУДІЯ!',
    accent: '#00F5A0',
    effect: 'gold_flash',
  },
];

// Чистий 33-літерний мемний алфавіт для кожної відкритої літери
export const LETTER_MEMES_33 = [
  { letter: 'А', memeTitle: 'Крик бабака', idx: 1 },
  { letter: 'Б', memeTitle: 'Bruh', idx: 2 },
  { letter: 'В', memeTitle: 'Vine Boom', idx: 3 },
  { letter: 'Г', memeTitle: 'Галя, у нас отмєна', idx: 4 },
  { letter: 'Ґ', memeTitle: 'Хор Gangsta', idx: 5 },
  { letter: 'Д', memeTitle: 'Добрий день Everybody', idx: 6 },
  { letter: 'Е', memeTitle: 'Emotional Damage', idx: 7 },
  { letter: 'Є', memeTitle: 'Ачівка Xbox', idx: 8 },
  { letter: 'Ж', memeTitle: 'Сумна скрипка', idx: 9 },
  { letter: 'З', memeTitle: 'Каса Ka-Ching', idx: 10 },
  { letter: 'И', memeTitle: 'Хммм Minecraft', idx: 11 },
  { letter: 'І', memeTitle: 'І шо?!', idx: 12 },
  { letter: 'Ї', memeTitle: 'Yeehaw', idx: 13 },
  { letter: 'Й', memeTitle: 'Йой!', idx: 14 },
  { letter: 'К', memeTitle: 'Кря!', idx: 15 },
  { letter: 'Л', memeTitle: 'Ля який розумний', idx: 16 },
  { letter: 'М', memeTitle: 'Mamma Mia', idx: 17 },
  { letter: 'Н', memeTitle: 'No God Please No', idx: 18 },
  { letter: 'О', memeTitle: 'Опана', idx: 19 },
  { letter: 'П', memeTitle: 'Потужно', idx: 20 },
  { letter: 'Р', memeTitle: 'Respect+ GTA', idx: 21 },
  { letter: 'С', memeTitle: 'SIUUU', idx: 22 },
  { letter: 'Т', memeTitle: 'Тікай з села', idx: 23 },
  { letter: 'У', memeTitle: 'Упс', idx: 24 },
  { letter: 'Ф', memeTitle: 'FBI Open Up', idx: 25 },
  { letter: 'Х', memeTitle: 'Сміх Рісітаса', idx: 26 },
  { letter: 'Ц', memeTitle: 'Це база', idx: 27 },
  { letter: 'Ч', memeTitle: 'Чіназес', idx: 28 },
  { letter: 'Ш', memeTitle: 'Шо ти, голова', idx: 29 },
  { letter: 'Щ', memeTitle: 'Джекпот', idx: 30 },
  { letter: 'Ь', memeTitle: 'Reverb Fart', idx: 31 },
  { letter: 'Ю', memeTitle: 'Ювелірно', idx: 32 },
  { letter: 'Я', memeTitle: 'Дан-дан-даан!', idx: 33 },
];

export const ROAST_STAMPS = [
  {
    id: 'baza',
    emoji: '🔥',
    label: '🔥 БАЗА',
    shortLabel: 'На екран',
    memeSlot: 8,
    accent: '#00F5A0',
  },
  {
    id: 'clown',
    emoji: '🤡',
    label: '🤡 ВІРЮ, Я ПОВІРИВ',
    shortLabel: 'Крінж',
    memeSlot: 2,
    accent: '#FFB800',
  },
  {
    id: 'megabrain',
    emoji: '💀',
    label: '💀 МЕГАМОЗОК',
    shortLabel: 'Мегамозок',
    memeSlot: 1,
    accent: '#FF2A54',
  },
  {
    id: 'wtf',
    emoji: '🗿',
    label: '🗿 ШО ТИ НЕСЕШ?',
    shortLabel: 'Шо це?',
    memeSlot: 4,
    accent: '#38BDF8',
  },
];

export function getPlayerTitle(score = 0) {
  const s = Number(score || 0);
  if (s >= 6000) return 'Кібер-Шейх Ефіру';
  if (s >= 3000) return 'Володар АТБ';
  if (s >= 1500) return 'Син маминої подруги';
  if (s >= 500) return 'Майже геній';
  return 'Зайшов подивитись';
}

export function getPlayerTitleBadge(score = 0) {
  const s = Number(score || 0);
  if (s >= 6000) return { emoji: '👑', label: 'Шейх' };
  if (s >= 3000) return { emoji: '🛒', label: 'АТБ' };
  if (s >= 1500) return { emoji: '🧠', label: 'Геній+' };
  if (s >= 500) return { emoji: '⚡', label: 'Про' };
  return { emoji: '👀', label: 'Гість' };
}

export const AI_MODES = [
  { id: 'off', icon: '✋', short: 'OFF', label: 'Вручну' },
  { id: 'copilot', icon: '🧠', short: 'ШІ-Копілот', label: 'Асистент (Co-Pilot)' },
  { id: 'autopilot', icon: '🤖', short: 'АВТОПІЛОТ', label: 'Автопілот (AI Ведучий)' },
];

export const FUNNY_ROAST_REPLIES = [
  'Ну все, після такого коментаря навіть 3D-барабан задумався про сенс життя!',
  'Ого, смілива версія! З таким рівнем інтуїції тобі точно треба в журі шоу!',
  'Чат оцінив, але на табло інша літера — тримай фокус, майстер підказок!',
  'Це було настільки впевнено, що я майже повірив, поки не глянув у шпаргалку!',
  'ШІ проаналізував твій комент: діагноз — 100% впевненості при 0% збігів!',
  'Геніальний хід думки! Але наступного разу спробуй спочатку відкрити очі!',
];

export const MUSIC_PRESETS = [
  { id: 'auto', label: 'Авто-режим (динамічний)' },
  { id: 'show', label: 'Нічне Телешоу' },
  { id: 'drive', label: 'Кібер-Драйв' },
  { id: 'tension', label: 'Напруга Фіналу' },
];

export const BOT_VOICE_PRESETS = [
  { id: 'announcer', label: 'Пафосний Диктор', rate: 0.92, pitch: 0.78 },
  { id: 'sarcastic', label: 'Саркастичний Бот', rate: 1.12, pitch: 1.0 },
  { id: 'chipmunk', label: 'Турбо-Бурундук', rate: 1.26, pitch: 1.55 },
];

export const BOT_QUICK_PHRASES = [
  { label: 'Тапайте екран!', text: 'Друзі, тапайте екран! Добиваємо десять тисяч лайків і запускаємо Народний спін!' },
  { label: 'Пончик 30+ = Спін!', text: 'Донат від тридцяти монет дає плюс пʼятсот балів і запускає 3D-Колесо Хаосу!' },
  { label: 'Кепка 99+ = Пісня!', text: 'Подарунок від девʼяносто девʼяти монет відкриває літеру і замовляє твій трек в ефір!' },
  { label: 'Рейд 199+ / Король 500+!', text: 'Окуляри від 199 монет грабують лідера на 30%, а 500+ дає Короля і замовлення слова!' },
];

export const BOT_PROVOKE_LINES = [
  'Так, чат притих... Загадка настільки складна, чи всі пішли робити бутерброди? Пишіть літери!',
  'Нагадую: за одну правильну літеру вже можна піднятися в ТОП-3 ефіру!',
  'Хто занесе першу букву в чат прямо зараз — забирає повагу студії й бали!',
  'Не бійтесь помилятись — смішні неправильні версії тут тільки прискорюють шоу!',
  'Тапайте екран! Десять тисяч лайків запускають Народний спін для всього чату!',
];

export const HOST_CHALLENGES = [
  '20 сек коментуй ефір у стилі шаленого футбольного коментатора!',
  'Зачитай поточну загадку жорстким репом під біт чату!',
  'Говори 20 сек пошепки як секретний шпигун на завданні!',
  'Озвуч наступний спін колеса як голос з трейлера голлівудського бойовика!',
  '20 сек говори без жодної літери «Р» — інакше мінус комплімент!',
  'Зроби епічний пафосний комплімент випадковому ніку з чату!',
  'Коментуй раунд так, ніби ти водій маршрутки в годину пік!',
  'Оголошуй кожну відкриту літеру голосом оперного співака!',
  '20 сек розмовляй як робот із 2099 року без емоцій!',
  'Проведи аукціон: розіграй уявну корону серед трьох ніків у чаті!',
  'Заспівай одну фразу про слово-загадку на мотив народної пісні!',
  '20 сек коментуй усе так, ніби це фінал Олімпійських ігор!',
  'Привітайся з усіма глядачами як капітан космічного корабля!',
  'Зроби 10-секундну рекламу «Купуй повітря прямо з цієї студії»!',
  '20 сек пояснюй правила шоу, не називаючи слова «барабан» і «слово»!',
  'Влаштуй 15-секундну паузу напруги й дихай у мікрофон як Дарт Вейдер!',
];

export const HOST_CHEATSHEET_PHRASES = [
  'Залітай у чат! Пиши ОДНУ українську літеру — першому +40 балів за кожну відкриту плитку!',
  'Знаєш усе слово? Пиши його цілком у чат і забирай одразу +250 балів і 3D-салют!',
  'Тапай по екрану, набивайте 10 000 лайків — крутимо Народний спін барабана для всього чату!',
  'Пончик (30+🪙) дає +500 балів і 3D-Колесо Хаосу з твоєю аватаркою в центрі!',
  'Кепка (99+🪙) = +1000 балів, 1 літера на табло і замовлення твоєї пісні прямо в ефір!',
  'Окуляри (199+🪙) = +2000 балів, +2 літери, РЕЙД -30% у ТОП-1 і Супер-Спін x2!',
  'Король Ефіру (500+🪙) = +5000 балів, -50% лідеру, Супер-Бліц x3 і секретне слово по PIN (/vip)!',
  'Обережно: на барабані БАНКРОТ — спалює 50% балів, якщо в тебе немає Щита Анти-Банкроту!',
  'Хто виб’є ГОП-СТОП — краде 25% балів прямо з кишені ТОП-1 (або ТОП-2)!',
  'Кожен 5-й раунд — БЛІЦ-РАУНД 45 секунд із подвійними балами x2 за кожну дію!',
  'Мовчиш у чаті 5 хвилин — вилітаєш із ТОПу (AFK-система), тож тримай активність!',
  'РОКІРОВКА міняє тебе балами з випадковим гравцем із ТОП-3! Оце рулетка!',
];

export const DEFAULT_GAME_RULES = {
  letterScoringMode: 'auto', // 'instant' | 'wave' | 'auto' (instant when CPM < 15, wave when CPM >= 15)
  wordAttemptsLimit: 0, // 0 = Unlimited, 1 | 2 | 3 | 5
  letterAttemptsLimit: 0, // 0 = Unlimited, 3 | 5 | 10
  letterCooldownSec: 2, // 0 | 2 | 5 | 10
  waveDurationSec: 12, // 5..25
  autoNextRound: true,
  autoNextDelaySec: 5, // 3 | 5 | 8
  topSafeZonePx: 114, // 80..180 px top TikTok Safe Zone offset
  screenBrightnessPct: 88, // 70..110 % screen brightness
  likeGoal: 10000, // 1000..50000 likes for free People's Spin
  afkTimeoutMinutes: 5, // 0 (off) | 2 | 3 | 5 | 10
  autoMemesEnabled: true,
};

export const DEFAULT_SCORING = {
  pointsPerLetter: 40,
  pointsPerWord: 250,
  pointsPerDiamond: 5,
  giftBaseBonus: 500,
  tier1MinCoins: 30,
  tier2MinCoins: 99,
  tier3MinCoins: 199,
  tier4MinCoins: 500,
  tier1BasePoints: 500,
  tier2BasePoints: 1000,
  tier3BasePoints: 2000,
  tier4BasePoints: 5000,
  giftActionMode: 'points_banner_spin', // 'points_banner_spin' | 'points_banner_only'
  giftAlertsEnabled: true,
};

export const UKRAINIAN_LETTER_REGEX = /^[А-ЩЬЮЯЄІЇҐ]$/;

const LATIN_TO_UKR_LOOKALIKES = {
  A: 'А',
  B: 'В',
  C: 'С',
  E: 'Е',
  H: 'Н',
  I: 'І',
  K: 'К',
  M: 'М',
  O: 'О',
  P: 'Р',
  T: 'Т',
  X: 'Х',
  Y: 'У',
};

export function mapLatinLookalikes(text) {
  if (!text) return '';
  return String(text)
    .trim()
    .toUpperCase()
    .replace(/[ABCEHIKMOPTXY]/g, (ch) => LATIN_TO_UKR_LOOKALIKES[ch] || ch);
}

export function normalizeWordGuess(text) {
  if (!text) return '';
  return mapLatinLookalikes(text)
    .replace(/[^А-ЩЬЮЯЄІЇҐA-Z0-9]/g, '')
    .replace(/Ґ/g, 'Г');
}

export function normalizeSingleLetter(text) {
  if (!text) return '';
  const mapped = mapLatinLookalikes(text);
  const edgeClean = mapped.replace(/^[^А-ЩЬЮЯЄІЇҐA-Z0-9]+|[^А-ЩЬЮЯЄІЇҐA-Z0-9]+$/g, '');
  if (!UKRAINIAN_LETTER_REGEX.test(edgeClean)) return '';
  return edgeClean;
}

export function parseChatAttempt(text) {
  const letter = normalizeSingleLetter(text);
  if (letter) {
    return { type: 'letter', letter, wordNorm: '', tokenCount: 1 };
  }
  const cleanEdge = mapLatinLookalikes(text).replace(/^[^А-ЩЬЮЯЄІЇҐA-Z0-9]+|[^А-ЩЬЮЯЄІЇҐA-Z0-9]+$/g, '');
  const tokenCount = cleanEdge ? cleanEdge.split(/\s+/).filter(Boolean).length : 0;
  const wordNorm = normalizeWordGuess(cleanEdge);
  if (wordNorm.length >= 2 && /[А-ЩЬЮЯЄІЇҐ]/.test(wordNorm)) {
    return { type: 'word', letter: '', wordNorm, tokenCount };
  }
  return { type: 'other', letter: '', wordNorm: '', tokenCount };
}

export const SIM_BOTS = [
  { uniqueId: 'kozak_lviv', nickname: 'Тарас Львів' },
  { uniqueId: 'kava_bez_tsukru', nickname: 'Кава Без Цукру' },
  { uniqueId: 'marichka_ua', nickname: 'Марічка 🌸' },
  { uniqueId: 'oleh_shashlyk', nickname: 'Олег Шашлик' },
  { uniqueId: 'solomiya_sky', nickname: 'Соломія' },
  { uniqueId: 'vovchyk_kyiv', nickname: 'Вовчик Київ' },
  { uniqueId: 'katrusia_boom', nickname: 'Катруся Boom' },
  { uniqueId: 'bogdan_gamer', nickname: 'Богдан GG' },
  { uniqueId: 'nastia_star', nickname: 'Настя ✨' },
  { uniqueId: 'sashko_turbo', nickname: 'Сашко Турбо' },
  { uniqueId: 'olena_sun', nickname: 'Олена Сонце' },
  { uniqueId: 'dmytro_bro', nickname: 'Дмитро Бро' },
  { uniqueId: 'ira_coffee', nickname: 'Іра Еспресо' },
  { uniqueId: 'mykola_pro', nickname: 'Микола Pro' },
  { uniqueId: 'alina_vibe', nickname: 'Аліна Вайб' },
  { uniqueId: 'pavlusha_777', nickname: 'Павлуша 777' },
  { uniqueId: 'yulia_smile', nickname: 'Юля Усмішка' },
  { uniqueId: 'maks_drift', nickname: 'Макс Дріфт' },
  { uniqueId: 'daryna_moon', nickname: 'Дарина 🌙' },
  { uniqueId: 'rostyk_fun', nickname: 'Ростик Фан' },
];

export const FUNNY_WRONG_GUESSES = [
  'Пакетик',
  'Скуф',
  'Капібара',
  'Кіт тигидик',
  'Зарплата',
  'Понеділок',
  'Перекуп',
  'Поштомат',
  'Маршрутка',
  'Шаурма',
  'Тапки',
  'Голосове',
  'Перфоратор',
  'Мій колишній',
  'Холодильник',
  'Крінж',
  'Борщ',
  'Душніла',
  'Супермаркет',
  'Олівєшка',
  'Редфлег',
  'Сирники',
  'Колобок',
];

export function getDiceBearAvatar(seed) {
  return `https://api.dicebear.com/9.x/adventurer/png?seed=${encodeURIComponent(
    seed || 'player'
  )}&size=128&backgroundColor=0d1224,18142e,241807`;
}

export function resolveAvatarUrl(rawUrl, backendUrl = '') {
  if (!rawUrl) return getDiceBearAvatar('guest');
  if (rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) return rawUrl;
  if (rawUrl.includes('api.dicebear.com')) return rawUrl;
  if (backendUrl) {
    const base = backendUrl.replace(/\/+$/, '');
    return `${base}/avatar?url=${encodeURIComponent(rawUrl)}`;
  }
  return `/api/avatar?url=${encodeURIComponent(rawUrl)}`;
}
