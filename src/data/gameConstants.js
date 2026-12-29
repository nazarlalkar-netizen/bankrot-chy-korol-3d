export const WHEEL_SECTORS = [
  {
    id: 'plus300',
    label: '+300 БАЛІВ',
    shortLabel: '+300',
    icon: '💎',
    color: '#0D152B',
    accent: '#00F5A0',
    textColor: '#F1F5F9',
    type: 'points',
    value: 300,
  },
  {
    id: 'bankrupt',
    label: 'БАНКРОТ 💀',
    shortLabel: 'БАНКРОТ',
    icon: '💀',
    color: '#610722',
    accent: '#FF2A54',
    textColor: '#FFE4E6',
    type: 'bankrupt',
  },
  {
    id: 'plus500',
    label: '+500 БАЛІВ',
    shortLabel: '+500',
    icon: '⚡',
    color: '#18213D',
    accent: '#FFB800',
    textColor: '#FEF3C7',
    type: 'points',
    value: 500,
  },
  {
    id: 'openLetter',
    label: 'ВІДКРИТИ ЛІТЕРУ 🔓',
    shortLabel: 'ЛІТЕРА',
    icon: '🔓',
    color: '#054434',
    accent: '#00F5A0',
    textColor: '#DCFCE7',
    type: 'open_letter',
  },
  {
    id: 'jackpot',
    label: 'ДЖЕКПОТ +1500 👑',
    shortLabel: 'ДЖЕКПОТ',
    icon: '👑',
    color: '#784A00',
    accent: '#FFE07D',
    textColor: '#FEF9C3',
    type: 'jackpot',
    value: 1500,
  },
  {
    id: 'gopStop',
    label: 'ГОП-СТОП 🦝',
    shortLabel: 'ГОП-СТОП',
    icon: '🦝',
    color: '#34115C',
    accent: '#C084FC',
    textColor: '#F3E8FF',
    type: 'gop_stop',
  },
  {
    id: 'x2',
    label: 'x2 БАЛІВ ⚡',
    shortLabel: 'x2 БАЛІВ',
    icon: '✖️',
    color: '#161F36',
    accent: '#FFB800',
    textColor: '#FEF08A',
    type: 'double',
  },
  {
    id: 'blackBox',
    label: 'ЧОРНА СКРИНЬКА 📦',
    shortLabel: 'СКРИНЬКА',
    icon: '📦',
    color: '#0B1124',
    accent: '#FFE07D',
    textColor: '#E2E8F0',
    type: 'black_box',
  },
  {
    id: 'hint',
    label: 'ПІДКАЗКА 🎤',
    shortLabel: 'ПІДКАЗКА',
    icon: '🎤',
    color: '#522C00',
    accent: '#FFB800',
    textColor: '#FFEDD5',
    type: 'hint',
  },
  {
    id: 'castling',
    label: 'РОКІРОВКА 🔄',
    shortLabel: 'РОКІРОВКА',
    icon: '🔄',
    color: '#09403A',
    accent: '#00F5A0',
    textColor: '#CCFBF1',
    type: 'castling',
  },
  {
    id: 'lucky777',
    label: 'ЩАСЛИВЧИК +777 🍀',
    shortLabel: '+777',
    icon: '🍀',
    color: '#0C432B',
    accent: '#00F5A0',
    textColor: '#DCFCE7',
    type: 'points',
    value: 777,
  },
  {
    id: 'challenge',
    label: 'ЧЕЛЕНДЖ ВЕДУЧОМУ 🔥',
    shortLabel: 'ЧЕЛЕНДЖ',
    icon: '🔥',
    color: '#5C1B05',
    accent: '#FF6B2B',
    textColor: '#FFE4D6',
    type: 'challenge',
  },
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
  { label: 'Тапайте екран!', text: 'Друзі, тапайте екран! Заряджайте барабан на безкоштовний спін!' },
  { label: 'Троянда = колесо!', text: 'Хто кине троянду — запускає три-де Колесо Хаосу зі своєю аватаркою!' },
  { label: 'Лишилось дві!', text: 'Увага, на табло майже все відкрито! Хто перший напише слово цілком?' },
  { label: 'Чат, не спимо!', text: 'Чат, ви там заснули? Пишіть бодай одну літеру, навіть один голос відкриває плитку!' },
];

export const BOT_PROVOKE_LINES = [
  'Так, чат притих... Загадка настільки складна, чи всі пішли робити бутерброди? Пишіть літери!',
  'Нагадую: за одну правильну літеру вже можна піднятися в ТОП-3 ефіру!',
  'Хто занесе першу букву в чат прямо зараз — забирає повагу студії й бали!',
  'Не бійтесь помилятись — смішні неправильні версії тут тільки прискорюють шоу!',
  'Тапайте по екрану, заряджайте шкалу лайків на 100 відсотків — барабан чекає!',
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
  'Залітай у чат! Пиши ОДНУ українську літеру — першому +150 балів за кожну відкриту плитку!',
  'Знаєш усе слово? Пиши його цілком у чат і забирай одразу +1000 балів і 3D-салют!',
  'Тапай по екрану, заряджай Шкалу Лайків на 100% — відкриємо літеру або крутимо барабан для всіх!',
  'Троянда або Серце запускає 3D-Колесо Хаосу з твоєю аватаркою прямо в центрі студії!',
  'Обережно: на барабані є кривавий БАНКРОТ — спалює половину балів, або 30% у лідера, якщо ти на нулі!',
  'Хто виб’є ГОП-СТОП — забирає 35% балів прямо з кишені ТОП-1 ефіру!',
  'Галактика вмикає золотий режим «КОРОЛЬ ЕФІРУ»: +5000 балів і замовлення наступного слова!',
  'Кожен 5-й раунд — БЛІЦ-РАУНД 45 секунд із подвійними балами x2 за кожну дію!',
  'Вгадай два слова підряд — запалюй вогняний вінстрік біля своєї аватарки в ТОП-3!',
  'Найсмішніші версії з чату ми виводимо прямо на великий 3D-екран зі штампом!',
  'У кого вже є Щит Анти-Банкрот із Чорної скриньки? Сьогодні він може врятувати корону!',
  'РОКІРОВКА міняє місцями перше та друге місце! Ніхто в ТОП-3 не може розслаблятись!',
];

export const DEFAULT_GAME_RULES = {
  letterScoringMode: 'auto', // 'instant' | 'wave' | 'auto' (instant when CPM < 15, wave when CPM >= 15)
  wordAttemptsLimit: 0, // 0 = Unlimited, 1 | 2 | 3 | 5
  letterAttemptsLimit: 0, // 0 = Unlimited, 3 | 5 | 10
  letterCooldownSec: 2, // 0 | 2 | 5 | 10
  waveDurationSec: 12, // 5..25
  autoNextRound: true,
  autoNextDelaySec: 5, // 3 | 5 | 8
};

export const DEFAULT_SCORING = {
  pointsPerLetter: 50,
  pointsPerWord: 300,
  pointsPerDiamond: 25,
  giftBaseBonus: 50,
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
