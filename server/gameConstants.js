export const WHEEL_SECTORS = [
  {
    id: 'bankrupt',
    label: 'БАНКРОТ 💀',
    shortLabel: 'БАНКРОТ',
    icon: '💀',
    color: '#640B20',
    accent: '#F43F5E',
    textColor: '#F8FAFC',
    type: 'bankrupt',
  },
  {
    id: 'jackpot',
    label: 'ДЖЕКПОТ +1000 👑',
    shortLabel: 'ДЖЕКПОТ',
    icon: '👑',
    color: '#12182D',
    accent: '#F5DCA0',
    textColor: '#F8FAFC',
    type: 'jackpot',
    value: 1000,
  },
  {
    id: 'gopStop',
    label: 'ГОП-СТОП 🔫',
    shortLabel: 'ГОП-СТОП',
    icon: '🔫',
    color: '#3E136B',
    accent: '#A855F7',
    textColor: '#F8FAFC',
    type: 'gop_stop',
  },
  {
    id: 'blackBox',
    label: 'СКРИНЬКА 📦',
    shortLabel: 'СКРИНЬКА',
    icon: '📦',
    color: '#093647',
    accent: '#38BDF8',
    textColor: '#F8FAFC',
    type: 'black_box',
  },
  {
    id: 'x2',
    label: 'x2 БАЛІВ ⚡',
    shortLabel: 'x2 БАЛІВ',
    icon: '⚡',
    color: '#112B63',
    accent: '#F5DCA0',
    textColor: '#F8FAFC',
    type: 'double',
  },
  {
    id: 'castling',
    label: 'РОКІРОВКА 🔄',
    shortLabel: 'РОКІРОВКА',
    icon: '🔄',
    color: '#084735',
    accent: '#10B981',
    textColor: '#F8FAFC',
    type: 'castling',
  },
  {
    id: 'openLetter',
    label: 'ЛІТЕРА+ 🔓',
    shortLabel: 'ЛІТЕРА+',
    icon: '🔓',
    color: '#151B33',
    accent: '#F5DCA0',
    textColor: '#F8FAFC',
    type: 'open_letter',
    value: 300,
  },
  {
    id: 'plus500',
    label: 'БОНУС +500 🎯',
    shortLabel: '+500',
    icon: '🎯',
    color: '#0B3969',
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
    color: '#0A4D38',
    accent: '#34D399',
    textColor: '#F8FAFC',
    type: 'points',
    value: 777,
  },
  {
    id: 'hint',
    label: 'ПІДКАЗКА 💡',
    shortLabel: 'ПІДКАЗКА',
    icon: '💡',
    color: '#4B146B',
    accent: '#F5DCA0',
    textColor: '#F8FAFC',
    type: 'hint',
    value: 250,
  },
  {
    id: 'challenge',
    label: 'ЧЕЛЕНДЖ 🔥',
    shortLabel: 'ЧЕЛЕНДЖ',
    icon: '🔥',
    color: '#6E0F2D',
    accent: '#FB7185',
    textColor: '#F8FAFC',
    type: 'challenge',
    value: 500,
  },
  {
    id: 'shield',
    label: 'ЩИТ +300 🛡️',
    shortLabel: 'ЩИТ +300',
    icon: '🛡️',
    color: '#0B4354',
    accent: '#38BDF8',
    textColor: '#F8FAFC',
    type: 'shield',
    value: 300,
  },
];

export const TIKTOK_GIFT_PRESETS = [
  { coins: 1, giftName: 'Троянда', emoji: '🌹' },
  { coins: 5, giftName: 'Сердечко', emoji: '🫰' },
  { coins: 10, giftName: 'Лапка', emoji: '🐾' },
  { coins: 15, giftName: 'Браво', emoji: '👏' },
  { coins: 20, giftName: 'Суші', emoji: '🍣' },
  { coins: 30, giftName: 'Пончик', emoji: '🍩' },
  { coins: 88, giftName: 'Метелик', emoji: '🦋' },
  { coins: 99, giftName: 'Капелюх', emoji: '🎩' },
  { coins: 100, giftName: 'Конфетті', emoji: '🎉' },
  { coins: 149, giftName: 'Окуляри', emoji: '🕶️' },
  { coins: 199, giftName: 'Сердечки', emoji: '💖' },
  { coins: 299, giftName: 'Рукавиці', emoji: '🥊' },
  { coins: 399, giftName: 'Рок-зірка', emoji: '🎸' },
  { coins: 500, giftName: 'Пістолет', emoji: '💸' },
  { coins: 1000, giftName: 'Галактика', emoji: '🌌' },
];

export function resolveGiftPresetForCoins(minCoins = 30) {
  const c = Math.max(1, Number(minCoins) || 1);
  const exact = TIKTOK_GIFT_PRESETS.find((p) => p.coins === c);
  if (exact) return exact;
  let picked = TIKTOK_GIFT_PRESETS[0];
  for (const item of TIKTOK_GIFT_PRESETS) {
    if (item.coins <= c) {
      picked = item;
    } else {
      break;
    }
  }
  return picked;
}

export const DEFAULT_GIFT_TIERS = [
  {
    tier: 1,
    minCoins: 30,
    giftName: 'Пончик',
    giftEmoji: '🍩',
    points: 500,
    shortAction: '🎡 Спін барабана',
    accent: 'amber',
    enabled: true,
  },
  {
    tier: 2,
    minCoins: 99,
    giftName: 'Капелюх',
    giftEmoji: '🎩',
    points: 1000,
    shortAction: '🎵 Пісня + літера',
    accent: 'cyan',
    enabled: true,
  },
  {
    tier: 3,
    minCoins: 199,
    giftName: 'Сердечки',
    giftEmoji: '💖',
    points: 2000,
    shortAction: '⚔️ Рейд -30% + x2',
    accent: 'purple',
    enabled: true,
  },
  {
    tier: 4,
    minCoins: 500,
    giftName: 'Пістолет',
    giftEmoji: '💸',
    points: 5000,
    shortAction: '👑 Король + Слово',
    accent: 'gold',
    enabled: true,
  },
];

export function normalizeGiftTiers(rawTiers = null, scoringFallback = null) {
  const base = DEFAULT_GIFT_TIERS;
  const list = Array.isArray(rawTiers) && rawTiers.length === 4 ? rawTiers : null;
  const sc = scoringFallback && typeof scoringFallback === 'object' ? scoringFallback : null;

  let prevCoins = 0;
  return base.map((def, idx) => {
    const tNum = def.tier;
    const rawItem = list ? list[idx] || {} : {};
    const scCoins = sc ? sc[`tier${tNum}MinCoins`] : undefined;
    const scPts = sc ? sc[`tier${tNum}BasePoints`] : undefined;

    let minCoins = Number(rawItem.minCoins ?? scCoins ?? def.minCoins);
    if (!Number.isFinite(minCoins)) minCoins = def.minCoins;
    minCoins = Math.max(prevCoins + 1, Math.min(50000, Math.round(minCoins)));
    prevCoins = minCoins;

    let points = Number(rawItem.points ?? scPts ?? def.points);
    if (!Number.isFinite(points)) points = def.points;
    points = Math.max(0, Math.min(100000, Math.round(points)));

    const preset = resolveGiftPresetForCoins(minCoins);
    const giftName =
      typeof rawItem.giftName === 'string' && rawItem.giftName.trim()
        ? rawItem.giftName.trim().slice(0, 28)
        : preset.giftName;
    const giftEmoji =
      typeof rawItem.giftEmoji === 'string' && rawItem.giftEmoji.trim()
        ? rawItem.giftEmoji.trim().slice(0, 6)
        : preset.emoji;
    const shortAction =
      typeof rawItem.shortAction === 'string' && rawItem.shortAction.trim()
        ? rawItem.shortAction.trim().slice(0, 32)
        : def.shortAction;

    return {
      tier: tNum,
      minCoins,
      giftName,
      giftEmoji,
      points,
      shortAction,
      accent: def.accent,
      enabled: typeof rawItem.enabled === 'boolean' ? rawItem.enabled : def.enabled,
    };
  });
}

export const MEME_OVERLAY_TYPES = [
  {
    id: 'thug_life',
    title: '😎 БАТЯ ЕФІРУ',
    subtitle: 'THUG LIFE РЕЖИМ',
    accent: '#F6E2B3',
    durationMs: 2200,
    sfxId: 'bell',
  },
  {
    id: 'raid_duel',
    title: '⚔️ РЕЙД-ПОМСТА',
    subtitle: 'VS-ДУЕЛЬ ЗА ТРОН',
    accent: '#A855F7',
    durationMs: 2800,
    sfxId: 'airhorn',
  },
  {
    id: 'wasted',
    title: '💀 ПОТРАЧЕНО',
    subtitle: 'БАНКРОТ СПАЛИВ БАЛИ',
    accent: '#FF2A54',
    durationMs: 2600,
    sfxId: 'bankrupt',
  },
  {
    id: 'brain_200iq',
    title: '🧠 200 IQ МОЗОК',
    subtitle: 'СНАЙПЕРСЬКА ВІДГАДКА',
    accent: '#00F5A0',
    durationMs: 2500,
    sfxId: 'fanfare',
  },
  {
    id: 'clown_eyes',
    title: '🤡 ОЧІ ВІДКРИЙ',
    subtitle: 'ЧАТ ЖОРСТКО КРІНЖИТЬ',
    accent: '#38BDF8',
    durationMs: 2000,
    sfxId: 'wrong',
  },
  {
    id: 'god_mode',
    title: '👑 КОРОНАЦІЯ GOD MODE',
    subtitle: 'НОВИЙ ІМПЕРАТОР СТУДІЇ',
    accent: '#FFB800',
    durationMs: 3200,
    sfxId: 'godmode',
  },
];

export const GIFT_TIERS_DISPLAY = DEFAULT_GIFT_TIERS.map((t) => ({
  tier: t.tier,
  emoji: t.giftEmoji,
  title: `${t.giftName} · ${t.minCoins}🪙`,
  rangeHint: `${t.minCoins}+`,
  actionText: `${t.shortAction} · +${t.points}`,
  minKey: `tier${t.tier}MinCoins`,
  fallbackCoins: t.minCoins,
  accent: t.accent,
}));

export function buildHudRotatingTips(giftTiers = DEFAULT_GIFT_TIERS, likesGoal = 10000) {
  const tiers = normalizeGiftTiers(giftTiers);
  const t1 = tiers[0];
  const t2 = tiers[1];
  const t3 = tiers[2];
  const t4 = tiers[3];
  const fmtLikes = Number(likesGoal || 10000).toLocaleString('uk-UA');

  const tips = [
    '💬 Чат блокує 1 букву? Пиши «буква А», «АА» або «А 1»!',
    `❤️ Набийте ${fmtLikes} лайків разом — БЕЗКОШТОВНИЙ спін чату!`,
  ];
  if (t1?.enabled !== false) {
    tips.push(`${t1.giftEmoji} ${t1.giftName} (${t1.minCoins}+🪙) — твоя ава на колесі + ${t1.points} б.!`);
  }
  if (t2?.enabled !== false) {
    tips.push(`${t2.giftEmoji} ${t2.giftName} (${t2.minCoins}+🪙) — твоя ПІСНЯ DJ + буква + ${t2.points} б.!`);
  }
  if (t3?.enabled !== false) {
    tips.push(`${t3.giftEmoji} ${t3.giftName} (${t3.minCoins}+🪙) — РЕЙД -30% у ТОП-1 + Спін x2!`);
  }
  if (t4?.enabled !== false) {
    tips.push(`${t4.giftEmoji} ${t4.giftName} (${t4.minCoins}+🪙) — загадай СЛОВО (/vip) + Бліц x3!`);
  }
  return tips;
}

export const HUD_ROTATING_TIPS = buildHudRotatingTips(DEFAULT_GIFT_TIERS, 10000);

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

export const BG_MASCOT_OPTIONS = [
  { id: 'custom_glb', label: '🎬 3D-Ведучий (GLB)' },
  { id: 'moai', label: '🗿 Сігма-Моаї' },
  { id: 'skull', label: '💀 Мем-Череп' },
  { id: 'cat', label: '👾 Неон-Кіт DJ' },
  { id: 'off', label: 'Вимкнено' },
];

export const DEFAULT_GAME_RULES = {
  layoutVersion: 3,
  letterScoringMode: 'auto', // 'instant' | 'wave' | 'auto' (instant when CPM < 15, wave when CPM >= 15)
  wordAttemptsLimit: 0, // 0 = Unlimited, 1 | 2 | 3 | 5
  letterAttemptsLimit: 0, // 0 = Unlimited, 3 | 5 | 10
  letterCooldownSec: 2, // 0 | 2 | 5 | 10
  waveDurationSec: 12, // 5..25
  autoNextRound: true,
  autoNextDelaySec: 5, // 3 | 5 | 8
  topSafeZonePx: 38, // 12..140 px top TikTok Safe Zone offset (v7 default)
  bgMascotType: 'custom_glb', // 'custom_glb' | 'moai' | 'skull' | 'cat' | 'off'
  hostScale: 1.0, // 0.6 .. 1.8
  hostYawDeg: 0, // -60 .. +60 deg
  hostOffsetY: 0, // -0.5 .. +0.5 world units
  hostMicEnabled: true,
  screenBrightnessPct: 88, // 70..110 % screen brightness
  likeGoal: 10000, // 500..50000 likes for free People's Spin
  afkTimeoutMinutes: 5, // 0 (off) | 2 | 3 | 5 | 10
  autoMemesEnabled: true,
  bombSeconds: 75, // 0 = off, 45..120 sec Round Bomb timer
  autoFeverEnabled: true, // Donate Fever x2 every 3 rounds
  feverDurationSec: 45, // 30..60 sec
  antiSilenceSec: 18, // 12..35 sec inactivity auto action
  memeOverlaysEnabled: true,
  memberWelcomeEnabled: true,
  mascotBubbleEnabled: true,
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
const INVISIBLE_CHARS_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD\u034F]/g;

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

const CASUAL_CHATTER_SET = new Set([
  'ПРИВІТ',
  'КУ',
  'ХАЙ',
  'ЗДАРОВА',
  'ДОБРИЙВЕЧІР',
  'ДОБРОГОВЕЧОРА',
  'ДОБРОГОДНЯ',
  'ВСІМПРИВІТ',
  'ПРИВІТУСІМ',
  'ДА',
  'ТАК',
  'НІ',
  'НЄ',
  'НЕ',
  'ОК',
  'ОКЕЙ',
  'ОКАЙ',
  'ТЕБЕЧУТИ',
  'ЧУТИ',
  'ЧУТНО',
  'НЕЧУТИ',
  'НЕЧУТНО',
  'ЯКСПРАВИ',
  'ЯКТИ',
  'ШОТИ',
  'ЩОРОБИШ',
  'АХАХ',
  'АХАХА',
  'АХАХАХ',
  'ХАХА',
  'ХАХАХ',
  'ХЕХ',
  'ЛОЛ',
  'ОР',
  'НОРМ',
  'НОРМАЛЬНО',
  'СУПЕР',
  'КРУТО',
  'КЛАС',
  'КЛАСС',
  'ТОП',
  'СПС',
  'ДЯКУЮ',
  'МЕРСІ',
  'ГО',
  'ПОГНАЛИ',
  'ДАВАЙ',
  'БРАВО',
  'ОГО',
  'ВАУ',
  'КАЙФ',
  'ІЗІ',
  'ПЛЮС',
  'МІНУС',
  'ДОБРЕ',
  'ЗРОЗУМІВ',
  'ПОНЯВ',
  'ЧЕКАЮ',
  'ПІДКАЗКУ',
  'МУЗИКУ',
  'ОЙ',
  'УХ',
  'АЛО',
  'ПРИЙОМ',
  'ЛАЙК',
  'ЛАЙКИ',
  'ПІДПИСКА',
  'ГОЛОС',
  'ХЗ',
  'АГА',
]);

export function mapLatinLookalikes(text) {
  if (!text) return '';
  return String(text)
    .replace(INVISIBLE_CHARS_RE, '')
    .trim()
    .toUpperCase()
    .replace(/Ё/g, 'Е')
    .replace(/Ъ/g, 'Ь')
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
  if (!edgeClean) return '';
  if (UKRAINIAN_LETTER_REGEX.test(edgeClean)) return edgeClean;

  // TikTok anti-spam bypass patterns: "буква А", "літера О", "б а", "л к", "давай р", "може с", "ставлю т", "хай м", "це а"
  const letterPrefixMatch = edgeClean.match(
    /^(?:БУКВА|ЛІТЕРА|БУКВУ|ЛІТЕРУ|Б|Л|ДАВАЙ|МОЖЕ|СТАВЛЮ|ХАЙ|ЦЕ|БУДЕ)[\s:.\-,!]+([А-ЩЬЮЯЄІЇҐ])(?:\1{0,11})?(?:[\s:.\-,!]*\d{1,3})?$/
  );
  if (letterPrefixMatch) return letterPrefixMatch[1];

  // Suffix pattern: "а буква", "о літера", "а1 буква"
  const letterSuffixMatch = edgeClean.match(
    /^([А-ЩЬЮЯЄІЇҐ])(?:\1{0,11})?(?:[\s:.\-,!]*\d{1,3})?[\s:.\-,!]+(?:БУКВА|ЛІТЕРА|БУКВУ|ЛІТЕРУ)$/
  );
  if (letterSuffixMatch) return letterSuffixMatch[1];

  // Bail out if unmapped Latin or non-Ukrainian Cyrillic letters remain
  if (/[A-ZЫЭ]/.test(edgeClean)) return '';

  const ukrOnly = edgeClean.replace(/[^А-ЩЬЮЯЄІЇҐ]/g, '');
  if (!ukrOnly) return '';
  if (ukrOnly.length === 1) {
    // Handles "а 1", "1 о", "а1", "к!", "б..."
    return ukrOnly;
  }
  if (ukrOnly.length <= 12 && new Set(ukrOnly).size === 1) {
    // Handles repeated identical letters: "ааа", "ооо", "а а 1"
    return ukrOnly[0];
  }
  return '';
}

export function parseChatAttempt(rawText, currentWord = '') {
  const cleanedRaw = String(rawText || '').replace(INVISIBLE_CHARS_RE, '').trim();
  if (!cleanedRaw) {
    return { type: 'other', letter: '', wordNorm: '', tokenCount: 0, isChatter: false };
  }

  const targetHasSpaces = /[\s-]/.test(String(currentWord || '').trim());
  const targetNorm = normalizeWordGuess(currentWord);

  let guessSurface = mapLatinLookalikes(cleanedRaw).replace(
    /^[^А-ЩЬЮЯЄІЇҐA-Z0-9]+|[^А-ЩЬЮЯЄІЇҐA-Z0-9]+$/g,
    ''
  );

  // Check exact full-word match BEFORE letter/chatter heuristics
  const rawWordNorm = normalizeWordGuess(guessSurface);
  if (targetNorm && targetNorm.length >= 2 && rawWordNorm === targetNorm) {
    return {
      type: 'word',
      letter: '',
      wordNorm: rawWordNorm,
      tokenCount: guessSurface.split(/\s+/).filter(Boolean).length,
      isChatter: false,
    };
  }

  const letter = normalizeSingleLetter(cleanedRaw);
  if (letter) {
    return { type: 'letter', letter, wordNorm: '', tokenCount: 1, isChatter: false };
  }

  guessSurface = guessSurface.replace(
    /^(?:СЛОВО|ЦЕ|ВІДПОВІДЬ|ВІДГАДКА|МОЖЕ|ДАВАЙ)[\s:.\-,!]+/,
    ''
  );
  const tokens = guessSurface ? guessSurface.split(/\s+/).filter(Boolean) : [];
  const tokenCount = tokens.length;
  const wordNorm = normalizeWordGuess(guessSurface);

  if (targetNorm && targetNorm.length >= 2 && wordNorm === targetNorm) {
    return { type: 'word', letter: '', wordNorm, tokenCount, isChatter: false };
  }

  if (wordNorm.length >= 2 && /[А-ЩЬЮЯЄІЇҐ]/.test(wordNorm)) {
    const isCasualGreeting =
      CASUAL_CHATTER_SET.has(wordNorm) ||
      /^(?:ПРИВІТ|ЗДАРОВА|ВСІМ ПРИВІТ|ЯК СПРАВИ|ТЕБЕ ЧУТИ|ДЯКУЮ)\b/.test(guessSurface);
    const minLen = targetNorm ? Math.min(4, targetNorm.length) : 4;
    if (isCasualGreeting || wordNorm.length < minLen || (tokenCount >= 2 && !targetHasSpaces)) {
      return { type: 'other', letter: '', wordNorm, tokenCount, isChatter: true };
    }
    return { type: 'word', letter: '', wordNorm, tokenCount, isChatter: false };
  }

  return { type: 'other', letter: '', wordNorm: '', tokenCount, isChatter: false };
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
