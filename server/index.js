import http from 'node:http';
import dns from 'node:dns/promises';
import net from 'node:net';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { TikTokLiveConnection, WebcastEvent, ControlEvent } from 'tiktok-live-connector';
import { WORDS } from './words.js';
import { GameEngineCore } from './gameEngine.js';
import {
  SIM_BOTS,
  FUNNY_WRONG_GUESSES,
  MEME_SLOTS,
  getDiceBearAvatar,
} from './gameConstants.js';
import {
  generateMemeWord,
  generateAiRoast,
  verifyGeminiApiKey,
  generateContextualGeminiLine,
} from './aiDirector.js';

const PORT = Number(process.env.PORT || 3001);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';
const MAX_RECONNECT_ATTEMPTS = 10;
const GIFT_STREAK_FALLBACK_MS = 2200;

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN === '*' ? true : ALLOWED_ORIGIN.split(',') }));
app.use(express.json());

function isPrivateIp(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const p = ip.split('.').map(Number);
    if (p[0] === 10 || p[0] === 127 || p[0] === 0) return true;
    if (p[0] === 169 && p[1] === 254) return true;
    if (p[0] === 192 && p[1] === 168) return true;
    if (p[0] === 172 && p[1] >= 16 && p[1] <= 31) return true;
    return false;
  }
  const low = ip.toLowerCase();
  return low === '::1' || low === '::' || low.startsWith('fc') || low.startsWith('fd') || low.startsWith('fe80:');
}

async function assertSafeExternalUrl(rawUrl) {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unsupported protocol');
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new Error('Local host blocked');
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host)) throw new Error('Private IP blocked');
    return parsed;
  }
  const records = await dns.lookup(host, { all: true });
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('Private IP blocked');
  }
  return parsed;
}

const FALLBACK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" rx="64" fill="#0b122e"/><circle cx="64" cy="48" r="22" fill="#00f0ff"/><path d="M26 112c4-22 20-34 38-34s34 12 38 34" fill="#fbbf24"/></svg>`;

app.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'bankrot-chy-korol-3d-server',
    uptime: Math.round(process.uptime()),
    words: WORDS.length,
    tiktok: engine.tiktokStatus,
    round: engine.roundNumber,
    cpm: engine.cpm,
    trafficMode: engine.trafficMode,
    aiMode: engine.settings.aiMode,
    letterMode: engine.settings.gameRules?.letterScoringMode || 'auto',
  });
});

app.get('/avatar', async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

  const rawUrl = req.query?.url;
  if (!rawUrl || typeof rawUrl !== 'string') {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    return res.status(200).send(FALLBACK_SVG);
  }

  try {
    const safeUrl = await assertSafeExternalUrl(rawUrl);
    const upstream = await fetch(safeUrl.toString(), {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36',
        Accept: 'image/avif,image/webp,image/png,image/jpeg,*/*',
        Referer: 'https://www.tiktok.com/',
      },
      signal: AbortSignal.timeout(7000),
    });

    if (!upstream.ok) throw new Error(`HTTP ${upstream.status}`);
    const ct = upstream.headers.get('content-type') || '';
    if (ct.includes('text/html')) throw new Error('HTML error page');

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.setHeader('Content-Type', ct.startsWith('image/') ? ct : 'image/jpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(buf);
  } catch {
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res.status(200).send(FALLBACK_SVG);
  }
});

app.post('/api/vip/verify', (req, res) => {
  const result = engine.verifyVipPin(req.body?.pin);
  return res.status(200).json(result);
});

app.post('/api/vip/submit', (req, res) => {
  const result = engine.submitVipWord(req.body || {});
  return res.status(200).json(result);
});

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  maxHttpBufferSize: 8 * 1024 * 1024, // Supports custom MP3 meme, letter-alphabet, and bg music sync
  pingInterval: 20000,
  pingTimeout: 25000,
  cors: {
    origin: ALLOWED_ORIGIN === '*' ? true : ALLOWED_ORIGIN.split(','),
    methods: ['GET', 'POST'],
  },
});

const customMemesMap = new Map(); // slot -> { slot, name, dataUrl, size, updatedAt }
const customLetterMemesMap = new Map(); // letter -> { letter, name, dataUrl, size, updatedAt }
let customBgMusic = null; // { id: 'bg_custom', name, dataUrl, size, updatedAt } | null
let serverGeminiKey = String(process.env.GEMINI_API_KEY || '').trim();
let botSpeakSeq = 0;

export const engine = new GameEngineCore(WORDS, {
  onChange: (adminSnapshot, instance) => {
    io.to('admins').emit('state:sync', adminSnapshot);
    io.to('viewers').emit('state:sync', instance.getSnapshot(false));
  },
  onSfx: (sfxId) => {
    io.to('viewers').emit('sfx:play', { sfxId });
  },
  onLetterMeme: (letter) => {
    io.to('viewers').emit('letter:meme-play', { letter, ts: Date.now() });
  },
  onMemeAuto: (slot) => {
    const meme = MEME_SLOTS.find((m) => m.slot === Number(slot));
    if (meme) {
      io.to('viewers').emit('meme:trigger', { slot: meme.slot, meme, ts: Date.now() });
    }
  },
  onMemeOverlay: (payload) => {
    io.to('viewers').emit('meme-overlay:trigger', payload);
  },
  onBotSpeak: (payload) => {
    const seq = ++botSpeakSeq;
    const key = serverGeminiKey || String(process.env.GEMINI_API_KEY || '').trim();
    if (!key || !payload?.eventType || payload.eventType === 'manual') {
      io.to('viewers').emit('bot:speak', payload);
      return;
    }
    const snapshot = engine.getSnapshot(false);
    const extraWithGuard = {
      ...(payload.extra || {}),
      _secretWord: engine.currentWord?.word || '',
    };
    generateContextualGeminiLine({
      apiKey: key,
      eventType: payload.eventType,
      gameState: snapshot,
      extra: extraWithGuard,
      recentHistory: engine.recentBotHistory,
      timeoutMs: 1200,
    })
      .then((line) => {
        if (seq !== botSpeakSeq) return;
        const cleanText = String(line || payload.text || '').trim();
        const estimatedMs = Math.max(2200, Math.min(8200, 950 + cleanText.length * 75));
        io.to('viewers').emit('bot:speak', {
          ...payload,
          text: cleanText,
          estimatedMs,
          aiGenerated: cleanText !== payload.text,
        });
      })
      .catch(() => {
        if (seq !== botSpeakSeq) return;
        io.to('viewers').emit('bot:speak', payload);
      });
  },
  onBotStop: () => {
    botSpeakSeq += 1;
    io.to('viewers').emit('bot:stop');
  },
  onRoast: (payload) => {
    io.to('viewers').emit('roast:trigger', payload);
  },
  onGiftAlert: (payload) => {
    io.to('viewers').emit('gift:alert', payload);
  },
  onLikeExplosion: () => {
    io.to('viewers').emit('like:explosion', { ts: Date.now() });
  },
});

const tickInterval = setInterval(() => {
  engine.tickSecond();
}, 1000);

let lastQuietWatchdogReconnectAt = 0;

// Watchdog every 3s: clears stuck SPIN > 12s, stuck overlays, stalled wave timers & 90s quiet TikTok stream soft-reconnect
const watchdogInterval = setInterval(() => {
  engine.runWatchdog();
  const now = Date.now();
  if (
    desiredTikTokUsername &&
    engine.tiktokStatus.state === 'connected' &&
    (engine.tiktokStatus.viewerCount || 0) > 2 &&
    engine.tiktokStatus.lastTikTokEventAt > 0 &&
    now - engine.tiktokStatus.lastTikTokEventAt > 90000 &&
    now - lastQuietWatchdogReconnectAt > 95000 &&
    !reconnectTimer
  ) {
    lastQuietWatchdogReconnectAt = now;
    console.warn(`[TikTok Watchdog] 90s with 0 events for @${desiredTikTokUsername} (${engine.tiktokStatus.viewerCount} viewers) -> soft reconnect`);
    scheduleAutoReconnect(connectionEpoch, desiredTikTokUsername, '90с без подій у живому чаті');
  }
}, 3000);

// Keep-alive ping every 20s so Render & WebSocket connections stay warm
const keepAliveInterval = setInterval(() => {
  io.emit('server:heartbeat', {
    ts: Date.now(),
    tiktokState: engine.tiktokStatus.state,
  });
}, 20000);

// Optional Rehearsal Simulator on Server (Quiet / Normal / Crowd 500+ CPM)
let simTimer = null;
const UKR_FREQ_LETTERS = [
  'А', 'О', 'Е', 'И', 'І', 'Н', 'Т', 'Р', 'С', 'К', 'Л', 'М', 'П', 'В', 'Д', 'Я', 'У', 'З', 'Б',
];

function emitOneSimPacket(profile) {
  const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
  const user = {
    uniqueId: bot.uniqueId,
    nickname: bot.nickname,
    avatar: getDiceBearAvatar(bot.uniqueId),
  };
  const roll = Math.random();
  if (roll < 0.08) {
    engine.handleMemberJoin(user);
    return;
  }
  if (roll < 0.56) {
    const chars = Array.from(engine.currentWord?.word || '');
    const hidden = chars.filter((c, i) => !engine.revealedMask[i]);
    const ch =
      hidden.length && Math.random() < 0.5
        ? hidden[Math.floor(Math.random() * hidden.length)]
        : UKR_FREQ_LETTERS[Math.floor(Math.random() * UKR_FREQ_LETTERS.length)];
    engine.handleChatMessage(user, ch);
  } else if (roll < 0.77) {
    engine.handleChatMessage(
      user,
      FUNNY_WRONG_GUESSES[Math.floor(Math.random() * FUNNY_WRONG_GUESSES.length)]
    );
  } else if (roll < 0.91) {
    engine.handleLike(user, profile === 'crowd' ? 35 : 15);
  } else if (roll < 0.97) {
    const t1 = engine.settings?.giftTiers?.[0];
    const isTier1 = Math.random() < 0.42;
    const coins = isTier1 ? Number(t1?.minCoins || 30) : 1;
    engine.handleGift(user, {
      giftName: isTier1 ? `${t1?.giftName || 'Пончик'} ${t1?.giftEmoji || '🍩'}` : 'Троянда 🌹',
      unitDiamonds: coins,
      repeatCount: profile === 'crowd' && !isTier1 ? 3 : 1,
      diamondCount: isTier1 ? coins : profile === 'crowd' ? 3 : 1,
    });
  } else {
    const openCount = engine.revealedMask.filter(Boolean).length;
    if (openCount >= Math.ceil(engine.revealedMask.length * 0.45)) {
      engine.handleChatMessage(user, engine.currentWord.word);
    } else {
      engine.handleChatMessage(
        user,
        FUNNY_WRONG_GUESSES[Math.floor(Math.random() * FUNNY_WRONG_GUESSES.length)]
      );
    }
  }
}

function setServerSimulator(running, intensity = 5, profile = null) {
  const nextProfile = profile || engine.simStatus.profile || 'normal';
  engine.simStatus = {
    running: Boolean(running),
    intensity: Number(intensity) || 5,
    profile: nextProfile,
  };
  if (simTimer) {
    clearInterval(simTimer);
    simTimer = null;
  }
  if (running) {
    const ms =
      nextProfile === 'crowd'
        ? 220
        : nextProfile === 'quiet'
          ? 5200
          : Math.max(420, 2200 - engine.simStatus.intensity * 175);

    simTimer = setInterval(() => {
      if (nextProfile === 'crowd') {
        emitOneSimPacket('crowd');
        emitOneSimPacket('crowd');
      } else {
        emitOneSimPacket(nextProfile);
      }
    }, ms);
  }
  engine.emitChange(true);
}

// =========================================================
// TIKTOK LIVE CONNECTOR (AUTO-RECONNECT + 2.2s GIFT FALLBACK)
// =========================================================
let tiktokConn = null;
let desiredTikTokUsername = '';
let reconnectTimer = null;
let reconnectAttempt = 0;
let connectionEpoch = 0;

const pendingStreakGifts = new Map(); // `${uniqueId}_${giftId}` -> pending streak object
const settledStreaks = new Map(); // `${uniqueId}_${giftId}_${groupId}` -> { count, ts }
const processedGiftMsgIds = new Set(); // deduplicates exact same WebcastGiftMessage msgId

export function extractUser(data) {
  const u = data?.user || data || {};
  const uniqueId = u.uniqueId || u.displayId || data?.uniqueId || u.userId || data?.userId || u.id || 'guest';
  const nickname = u.nickname || data?.nickname || uniqueId;
  const avatar =
    u.profilePictureUrl ||
    data?.profilePictureUrl ||
    u.avatarThumb?.urlList?.[0] ||
    u.avatarMedium?.urlList?.[0] ||
    u.avatarLarge?.urlList?.[0] ||
    u.profilePicture?.url?.[0] ||
    u.avatarThumb?.url?.[0] ||
    '';
  return {
    uniqueId: String(uniqueId),
    nickname: String(nickname),
    avatar: String(avatar),
  };
}

function clearPendingGifts() {
  for (const entry of pendingStreakGifts.values()) {
    if (entry.timer) clearTimeout(entry.timer);
  }
  pendingStreakGifts.clear();
}

function clearReconnectTimer() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
}

function commitGiftSettlement(entry) {
  const now = Date.now();
  const prev = settledStreaks.get(entry.settledKey);
  let deltaCount = entry.repeatCount;

  if (prev && now - prev.ts < 15000) {
    if (entry.repeatCount <= prev.count) {
      console.log(
        `[TikTok GIFT skip dup] @${entry.user.uniqueId} | ${entry.giftName} repeat=${entry.repeatCount} (already settled ${prev.count})`
      );
      return;
    }
    deltaCount = entry.repeatCount - prev.count;
    prev.count = entry.repeatCount;
    prev.ts = now;
  } else {
    settledStreaks.set(entry.settledKey, { count: entry.repeatCount, ts: now });
    if (settledStreaks.size > 300) {
      const oldestKey = settledStreaks.keys().next().value;
      if (oldestKey) settledStreaks.delete(oldestKey);
    }
  }

  const totalCoins = entry.unitDiamonds * deltaCount;
  engine.tiktokStatus.lastTikTokEventAt = now;
  engine.tiktokStatus.giftsCount = (engine.tiktokStatus.giftsCount || 0) + 1;

  console.log(
    `[TikTok GIFT SETTLED] @${entry.user.uniqueId} -> ${entry.giftName} x${deltaCount} (${totalCoins}💎)`
  );

  engine.handleGift(entry.user, {
    giftName: entry.giftName,
    unitDiamonds: entry.unitDiamonds,
    repeatCount: deltaCount,
    diamondCount: totalCoins,
    instant: true,
  });
}

export function handleIncomingGiftPacket(data, targetEngine = engine) {
  const user = extractUser(data);
  const giftId = String(data?.giftId ?? data?.gift?.id ?? data?.giftDetails?.giftId ?? 'unknown');
  const giftType = Number(
    data?.gift?.type ??
      data?.giftDetails?.giftType ??
      data?.giftType ??
      (data?.gift?.combo ? 1 : 0)
  );
  const repeatEnd = data?.repeatEnd === true || Number(data?.repeatEnd) === 1;
  const msgId = String(data?.common?.msgId ?? data?.msgId ?? '');
  const groupId = String(data?.groupId ?? '');
  const repeatCount = Math.max(1, Number(data?.repeatCount || data?.comboCount || 1));
  const unitDiamonds = Math.max(
    0,
    Number(
      data?.diamondCount ??
        data?.gift?.diamondCount ??
        data?.giftDetails?.diamondCount ??
        data?.extendedGiftInfo?.diamond_count ??
        0
    )
  );
  const giftName =
    data?.gift?.name ||
    data?.giftDetails?.giftName ||
    data?.giftName ||
    data?.extendedGiftInfo?.name ||
    'Подарунок';

  if (msgId) {
    if (processedGiftMsgIds.has(msgId)) return;
    processedGiftMsgIds.add(msgId);
    if (processedGiftMsgIds.size > 500) {
      const oldest = processedGiftMsgIds.values().next().value;
      if (oldest) processedGiftMsgIds.delete(oldest);
    }
  }

  targetEngine.tiktokStatus.lastTikTokEventAt = Date.now();
  const streakKey = `${user.uniqueId.toLowerCase()}_${giftId}`;
  const settledKey = groupId ? `${streakKey}_${groupId}` : streakKey;

  console.log(
    `[TikTok GIFT raw] @${user.uniqueId} | ${giftName} (${unitDiamonds}💎) x${repeatCount} | giftType=${giftType} repeatEnd=${repeatEnd} key=${streakKey}`
  );

  // Streak gift (giftType === 1, e.g. Rose) without repeatEnd: arm/refresh 2.2s guaranteed fallback timer
  if (giftType === 1 && !repeatEnd) {
    const existing = pendingStreakGifts.get(streakKey);
    if (existing?.timer) {
      clearTimeout(existing.timer);
    }
    const entry = {
      user,
      giftId,
      giftName,
      unitDiamonds,
      repeatCount,
      groupId,
      settledKey,
      streakKey,
      timer: null,
    };
    entry.timer = setTimeout(() => {
      if (pendingStreakGifts.get(streakKey) === entry) {
        pendingStreakGifts.delete(streakKey);
        commitGiftSettlement(entry);
      }
    }, GIFT_STREAK_FALLBACK_MS);
    pendingStreakGifts.set(streakKey, entry);
    targetEngine.emitChange(false);
    return;
  }

  // Non-streak gift OR repeatEnd === true: clear any fallback timer and commit immediately without duplicates
  const pending = pendingStreakGifts.get(streakKey);
  if (pending) {
    if (pending.timer) clearTimeout(pending.timer);
    pendingStreakGifts.delete(streakKey);
  }

  commitGiftSettlement({
    user,
    giftId,
    giftName,
    unitDiamonds,
    repeatCount,
    groupId,
    settledKey,
    streakKey,
  });
}

async function teardownTikTokSocketOnly() {
  clearPendingGifts();
  const old = tiktokConn;
  tiktokConn = null;
  if (old) {
    try {
      old.removeAllListeners?.();
      await old.disconnect();
    } catch {
      // ignore disconnect noise
    }
  }
}

function scheduleAutoReconnect(epoch, username, reason) {
  if (epoch !== connectionEpoch || !desiredTikTokUsername || desiredTikTokUsername !== username) {
    return;
  }
  if (reconnectAttempt >= MAX_RECONNECT_ATTEMPTS) {
    engine.tiktokStatus = {
      ...engine.tiktokStatus,
      state: 'error',
      username,
      viewerCount: 0,
      reconnectAttempt,
      error: `З’єднання розірвано (${reason}). Вичерпано ${MAX_RECONNECT_ATTEMPTS} спроб авто-реконекту.`,
    };
    engine._addFeed({
      type: 'system',
      nickname: 'TikTok LIVE',
      text: `❌ Авто-реконект зупинено після ${MAX_RECONNECT_ATTEMPTS} спроб (${reason}). Натисни «Перепідключити TikTok».`,
    });
    engine.emitChange(true);
    return;
  }

  reconnectAttempt += 1;
  const delayMs = Math.min(60000, 3000 * 2 ** (reconnectAttempt - 1));
  engine.tiktokStatus = {
    ...engine.tiktokStatus,
    state: 'reconnecting',
    username,
    reconnectAttempt,
    error: `${reason} • реконект #${reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS} за ${Math.round(delayMs / 1000)}с`,
  };
  engine._addFeed({
    type: 'system',
    nickname: 'TikTok LIVE',
    text: `🔄 Втрачено зв’язок (${reason}). Реконект #${reconnectAttempt}/${MAX_RECONNECT_ATTEMPTS} через ${Math.round(delayMs / 1000)}с…`,
  });
  engine.emitChange(true);

  clearReconnectTimer();
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (epoch !== connectionEpoch || desiredTikTokUsername !== username) return;
    startTikTokAttempt(username, epoch);
  }, delayMs);
}

async function startTikTokAttempt(cleanUser, epoch) {
  if (epoch !== connectionEpoch || desiredTikTokUsername !== cleanUser) return;

  await teardownTikTokSocketOnly();
  if (epoch !== connectionEpoch || desiredTikTokUsername !== cleanUser) return;

  engine.tiktokStatus = {
    ...engine.tiktokStatus,
    state: reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
    username: cleanUser,
    viewerCount: 0,
    error: null,
    reconnectAttempt,
  };
  engine.emitChange(true);

  const conn = new TikTokLiveConnection(cleanUser, {
    processInitialData: false,
    enableExtendedGiftInfo: true,
    fetchRoomInfoOnConnect: true,
  });
  tiktokConn = conn;

  conn.on(ControlEvent.CONNECTED, (state) => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    reconnectAttempt = 0;
    clearReconnectTimer();
    engine.tiktokStatus = {
      ...engine.tiktokStatus,
      state: 'connected',
      username: cleanUser,
      viewerCount: state?.roomInfo?.data?.user_count || 0,
      error: null,
      lastTikTokEventAt: Date.now(),
      reconnectAttempt: 0,
    };
    engine._addFeed({
      type: 'system',
      nickname: 'TikTok LIVE',
      text: `🟢 Підключено до @${cleanUser}!`,
    });
    engine.emitChange(true);
  });

  conn.on(ControlEvent.DISCONNECTED, (info) => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    const reason = info?.reason || 'відключено';
    console.warn(`[TikTok DISCONNECTED] @${cleanUser}:`, reason);
    scheduleAutoReconnect(epoch, cleanUser, reason);
  });

  conn.on(ControlEvent.ERROR, (err) => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    const reason = err?.info || err?.message || 'Помилка стріму';
    console.error(`[TikTok ERROR] @${cleanUser}:`, reason);
    engine.tiktokStatus.error = reason;
    engine.emitChange(true);
    if (!reconnectTimer && engine.tiktokStatus.state !== 'connected') {
      scheduleAutoReconnect(epoch, cleanUser, reason);
    }
  });

  conn.on(WebcastEvent.STREAM_END, () => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    console.warn(`[TikTok STREAM_END] @${cleanUser}`);
    scheduleAutoReconnect(epoch, cleanUser, 'подія завершення ефіру');
  });

  conn.on(WebcastEvent.ROOM_USER, (data) => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    const viewers = Number(data?.viewerCount ?? data?.total);
    if (Number.isFinite(viewers)) {
      engine.tiktokStatus.viewerCount = viewers;
      engine.emitChange(false);
    }
  });

  conn.on(WebcastEvent.CHAT, (data) => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    const user = extractUser(data);
    const comment = data?.comment ?? data?.text ?? data?.content ?? '';
    if (comment) {
      engine.tiktokStatus.lastTikTokEventAt = Date.now();
      engine.tiktokStatus.commentsCount = (engine.tiktokStatus.commentsCount || 0) + 1;
      engine.handleChatMessage(user, comment);
    }
  });

  if (WebcastEvent.MEMBER) {
    conn.on(WebcastEvent.MEMBER, (data) => {
      if (epoch !== connectionEpoch || tiktokConn !== conn) return;
      const user = extractUser(data);
      engine.tiktokStatus.lastTikTokEventAt = Date.now();
      engine.handleMemberJoin(user);
    });
  }

  conn.on(WebcastEvent.LIKE, (data) => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    const user = extractUser(data);
    const count = Math.max(1, Number(data?.likeCount ?? data?.count ?? 1));
    engine.tiktokStatus.lastTikTokEventAt = Date.now();
    engine.tiktokStatus.likesCount = (engine.tiktokStatus.likesCount || 0) + count;
    engine.handleLike(user, count);
  });

  conn.on(WebcastEvent.GIFT, (data) => {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    handleIncomingGiftPacket(data, engine);
  });

  try {
    await conn.connect();
  } catch (err) {
    if (epoch !== connectionEpoch || tiktokConn !== conn) return;
    const msg = err?.message || 'Не вдалося підключитись';
    console.error(`[TikTok connect fail] @${cleanUser}:`, msg);
    scheduleAutoReconnect(epoch, cleanUser, msg);
  }
}

async function disconnectTikTok() {
  connectionEpoch += 1;
  desiredTikTokUsername = '';
  reconnectAttempt = 0;
  clearReconnectTimer();
  await teardownTikTokSocketOnly();
  engine.tiktokStatus = {
    state: 'disconnected',
    username: '',
    viewerCount: 0,
    error: null,
    lastTikTokEventAt: engine.tiktokStatus.lastTikTokEventAt || 0,
    commentsCount: engine.tiktokStatus.commentsCount || 0,
    giftsCount: engine.tiktokStatus.giftsCount || 0,
    likesCount: engine.tiktokStatus.likesCount || 0,
    reconnectAttempt: 0,
  };
  engine.emitChange(true);
}

async function connectTikTok(rawUsername) {
  const cleanUser = String(rawUsername || '').trim().replace(/^@+/, '');
  if (!cleanUser) return;

  // Automatically disable Demo Simulator & purge demo bots when starting real TikTok LIVE
  if (engine.simStatus.running) {
    setServerSimulator(false);
  }
  engine.clearDemoBotsIfOnlyBots();

  connectionEpoch += 1;
  const epoch = connectionEpoch;
  desiredTikTokUsername = cleanUser;
  reconnectAttempt = 0;
  clearReconnectTimer();

  engine.tiktokStatus = {
    state: 'connecting',
    username: cleanUser,
    viewerCount: 0,
    error: null,
    lastTikTokEventAt: 0,
    commentsCount: 0,
    giftsCount: 0,
    likesCount: 0,
    reconnectAttempt: 0,
  };
  engine.emitChange(true);

  await startTikTokAttempt(cleanUser, epoch);
}

async function reconnectTikTok(rawUsername = null) {
  const target = String(rawUsername || desiredTikTokUsername || engine.tiktokStatus?.username || '')
    .trim()
    .replace(/^@+/, '');
  if (!target) return;
  await connectTikTok(target);
}

// =========================================================
// SOCKET.IO & WEBRTC SIGNALING
// =========================================================
let hostMicActive = false;

io.on('connection', (socket) => {
  socket.on('client:register', ({ role }) => {
    const isAdmin = role === 'admin';
    socket.data.role = isAdmin ? 'admin' : 'viewer';
    socket.join(isAdmin ? 'admins' : 'viewers');
    socket.emit('state:sync', engine.getSnapshot(isAdmin));

    if (customMemesMap.size > 0) {
      socket.emit('meme:sync-all', { items: Object.fromEntries(customMemesMap.entries()) });
    }
    if (customLetterMemesMap.size > 0) {
      socket.emit('letter-meme:sync-all', {
        items: Object.fromEntries(customLetterMemesMap.entries()),
      });
    }
    if (customBgMusic) {
      socket.emit('music:sync', { track: customBgMusic });
    }
    if (!isAdmin && hostMicActive) {
      socket.emit('rtc:host-ready');
    }
  });

  // Host Controls
  socket.on('admin:next-round', () => engine.nextRound());
  socket.on('admin:reveal-letter', () => engine.revealRandomLetter(1));
  socket.on('admin:reveal-hint', ({ which }) => engine.revealHint(which));
  socket.on('admin:trigger-blitz', () => engine.triggerBlitzRound());
  socket.on('admin:manual-spin', () => {
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    engine.enqueueSpin({
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    });
  });
  socket.on('admin:black-box', () => {
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    engine.enqueueBlackBox({
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    });
  });
  socket.on('admin:toggle-pause', () => engine.togglePauseTimer());
  socket.on('admin:camera-slot', ({ enabled }) => engine.setCameraSlotEnabled(enabled));
  socket.on('admin:category-filter', ({ category }) => engine.setCategoryFilter(category));
  socket.on('admin:reset-leaderboard', () => engine.resetLeaderboard());
  socket.on('admin:custom-word', (payload) => engine.setCustomWord(payload));
  socket.on('admin:set-like-target', ({ target }) => engine.setLikeTarget(target));
  socket.on('admin:set-audio-settings', (patch) => engine.updateAudioSettings(patch));
  socket.on('admin:set-game-rules', (patch) => engine.updateGameRules(patch));
  socket.on('admin:set-scoring', (patch) => engine.updateScoringSettings(patch));
  socket.on('admin:set-gift-tiers', ({ tiers } = {}) => engine.updateGiftTiers(tiers));
  socket.on('admin:force-chat-guess', (payload, ack) => {
    const res = engine.forceChatGuess(
      {
        uniqueId: payload?.uniqueId,
        nickname: payload?.nickname,
        avatar: payload?.avatar,
      },
      payload?.text
    );
    ack?.(res);
  });
  socket.on('admin:trigger-fever', ({ durationSec } = {}) => engine.triggerDonateFever(durationSec));
  socket.on('admin:trigger-meme-overlay', (payload = {}) =>
    engine.triggerMemeOverlay(payload.memeId, {
      player: payload.player,
      targetPlayer: payload.targetPlayer,
      customText: payload.customText,
      force: true,
    })
  );
  socket.on('admin:unlock-round', () => engine.unlockRound());
  socket.on('admin:clear-demo-bots', () => engine.clearDemoBotsIfOnlyBots());
  socket.on('admin:set-ai-mode', ({ mode }) => engine.setAiMode(mode));
  socket.on('admin:set-ai-config', (patch) => engine.setAiConfig(patch));
  socket.on('admin:roast-comment', (payload) => engine.roastComment(payload));
  socket.on('admin:bot-speak', ({ text }) => engine.speakCustomBotText(text, true));

  // DJ Queue controls
  socket.on('admin:dj-play', ({ trackId }) => engine.playDjTrack(trackId));
  socket.on('admin:dj-stop', ({ trackId } = {}) => engine.stopDjTrack(trackId));
  socket.on('admin:dj-reject', ({ trackId }) => engine.rejectDjTrack(trackId));
  socket.on('admin:dj-edit', ({ trackId, title }) => engine.editDjTrack(trackId, title));
  socket.on('admin:dj-add', (payload) => engine.addDjTrackManual(payload || {}));

  // Player moderation
  socket.on('admin:kick-player', ({ uniqueId }) => engine.kickPlayer(uniqueId));

  // VIP Secret Word controls
  socket.on('admin:vip-create-pin', (payload, ack) => {
    const inv = engine.createVipPin(payload || {});
    ack?.({ ok: true, invite: inv });
  });
  socket.on('admin:vip-approve', async ({ requestId, apiKey } = {}, ack) => {
    try {
      const reqItem = (engine.pendingVipRequests || []).find((r) => r.id === requestId);
      if (!reqItem) {
        ack?.({ ok: false, error: 'Заявку не знайдено' });
        return;
      }
      if (reqItem.mode === 'topic') {
        const key = String(apiKey || process.env.GEMINI_API_KEY || '').trim();
        const generated = await generateMemeWord({
          apiKey: key,
          topic: reqItem.text,
          donorName: reqItem.nickname,
          allWords: WORDS,
          seenIds: Array.from(engine.seenWordIds || []),
        });
        const ok = engine.approveVipRequest(requestId, generated);
        ack?.({ ok, result: generated });
        return;
      }
      const ok = engine.approveVipRequest(requestId);
      ack?.({ ok });
    } catch (err) {
      ack?.({ ok: false, error: err?.message || 'VIP approve error' });
    }
  });
  socket.on('admin:vip-reject', ({ requestId }) => engine.rejectVipRequest(requestId));

  socket.on('vip:verify', ({ pin }, ack) => {
    ack?.(engine.verifyVipPin(pin));
  });
  socket.on('vip:submit', (payload, ack) => {
    ack?.(engine.submitVipWord(payload || {}));
  });

  socket.on('admin:ai-set-key', ({ apiKey } = {}) => {
    const clean = String(apiKey || '').trim();
    serverGeminiKey = clean || String(process.env.GEMINI_API_KEY || '').trim();
  });

  socket.on('admin:ai-verify-key', async ({ apiKey }, ack) => {
    const key = String(apiKey || serverGeminiKey || process.env.GEMINI_API_KEY || '').trim();
    const res = await verifyGeminiApiKey(key);
    if (res?.ok && apiKey) {
      serverGeminiKey = String(apiKey).trim();
    }
    ack?.(res);
  });

  socket.on('admin:ai-generate-word', async ({ topic, donorName, apiKey, launchImmediately = true } = {}, ack) => {
    try {
      const key = String(apiKey || process.env.GEMINI_API_KEY || '').trim();
      const generated = await generateMemeWord({
        apiKey: key,
        topic,
        donorName,
        allWords: WORDS,
        seenIds: Array.from(engine.seenWordIds || []),
      });
      if (launchImmediately && generated?.word) {
        engine.setCustomWord(generated);
      }
      ack?.({ ok: true, result: generated });
    } catch (err) {
      ack?.({ ok: false, error: err?.message || 'AI error' });
    }
  });

  socket.on('admin:ai-roast', async ({ nickname, avatar, text, apiKey, speak = true } = {}, ack) => {
    try {
      const key = String(apiKey || process.env.GEMINI_API_KEY || '').trim();
      const roast = await generateAiRoast({
        apiKey: key,
        nickname,
        comment: text,
        currentWord: engine.currentWord?.word || '',
      });
      engine.roastComment({
        nickname,
        avatar,
        text: roast.roastText,
        stampId: roast.stampId,
        aiGenerated: true,
      });
      if (speak) {
        engine.speakCustomBotText(roast.roastText, true);
      }
      ack?.({ ok: true, roast });
    } catch (err) {
      ack?.({ ok: false, error: err?.message || 'AI roast error' });
    }
  });

  socket.on('admin:play-sfx', ({ sfxId }) => io.to('viewers').emit('sfx:play', { sfxId }));
  socket.on('admin:play-meme', ({ slot, meme }) => {
    io.to('viewers').emit('meme:trigger', { slot: Number(slot), meme, ts: Date.now() });
  });
  socket.on('admin:play-letter-meme', ({ letter }) => {
    io.to('viewers').emit('letter:meme-play', { letter, ts: Date.now() });
  });

  // 12 Meme Slots MP3 sync
  socket.on('meme:upload', (item) => {
    const slot = Number(item?.slot);
    if (!slot || slot < 1 || slot > 12 || typeof item?.dataUrl !== 'string') return;
    if (item.dataUrl.length > 2.4 * 1024 * 1024) return;
    const saved = {
      slot,
      name: String(item.name || `slot-${slot}.mp3`).slice(0, 64),
      dataUrl: item.dataUrl,
      size: Number(item.size || item.dataUrl.length),
      updatedAt: Date.now(),
    };
    customMemesMap.set(slot, saved);
    socket.broadcast.emit('meme:sync-slot', { slot, item: saved });
  });
  socket.on('meme:delete', ({ slot }) => {
    const s = Number(slot);
    customMemesMap.delete(s);
    socket.broadcast.emit('meme:sync-slot', { slot: s, item: null });
  });

  // 33-Letter Meme Alphabet MP3 sync
  socket.on('letter-meme:upload', (item) => {
    const letter = String(item?.letter || '').toUpperCase();
    if (!letter || letter.length !== 1 || typeof item?.dataUrl !== 'string') return;
    if (item.dataUrl.length > 1.8 * 1024 * 1024) return;
    const saved = {
      letter,
      name: String(item.name || `${letter}.mp3`).slice(0, 64),
      dataUrl: item.dataUrl,
      size: Number(item.size || item.dataUrl.length),
      updatedAt: Date.now(),
    };
    customLetterMemesMap.set(letter, saved);
    socket.broadcast.emit('letter-meme:sync-slot', { letter, item: saved });
  });
  socket.on('letter-meme:delete', ({ letter }) => {
    const l = String(letter || '').toUpperCase();
    customLetterMemesMap.delete(l);
    socket.broadcast.emit('letter-meme:sync-slot', { letter: l, item: null });
  });

  // Custom Background Music track sync
  socket.on('music:upload', (item) => {
    if (typeof item?.dataUrl !== 'string' || item.dataUrl.length > 7.5 * 1024 * 1024) return;
    customBgMusic = {
      id: 'bg_custom',
      name: String(item.name || 'custom-bg.mp3').slice(0, 64),
      dataUrl: item.dataUrl,
      size: Number(item.size || item.dataUrl.length),
      updatedAt: Date.now(),
    };
    socket.broadcast.emit('music:sync', { track: customBgMusic });
  });
  socket.on('music:delete', () => {
    customBgMusic = null;
    socket.broadcast.emit('music:sync', { track: null });
  });

  // Simulator & Test controls
  socket.on('admin:sim-toggle', ({ running, intensity, profile }) =>
    setServerSimulator(running, intensity, profile)
  );
  socket.on('admin:test-sector', ({ sectorId }) => {
    engine.triggerTestSector(sectorId);
  });
  socket.on('admin:test-event', ({ kind }) => {
    if (['ignored1', 'rose', 'tier1', 'tier2', 'tier3', 'tier4', 'box', 'sniper', 'galaxy'].includes(kind)) {
      engine.tiktokStatus.lastTikTokEventAt = Date.now();
      engine.tiktokStatus.giftsCount = (engine.tiktokStatus.giftsCount || 0) + 1;
    }
    engine.triggerTestEvent(kind);
  });
  socket.on('admin:host-action', ({ action } = {}) => {
    if (typeof action === 'string' && ['talk', 'dance', 'king', 'shock', 'sceptic', 'walk'].includes(action)) {
      io.to('viewers').emit('host:action', { action, ts: Date.now() });
    }
  });

  socket.on('wheel:landed', ({ eventId }) => engine.resolveSpinEvent(eventId));

  // TikTok Live Controls
  socket.on('tiktok:connect', ({ username }) => connectTikTok(username));
  socket.on('tiktok:disconnect', () => disconnectTikTok());
  socket.on('tiktok:reconnect', ({ username } = {}) => reconnectTikTok(username));

  // WebRTC Signaling Relay (untouched)
  socket.on('rtc:host-ready', () => {
    hostMicActive = true;
    io.to('viewers').emit('rtc:host-ready');
  });
  socket.on('rtc:host-stop', () => {
    hostMicActive = false;
    io.to('viewers').emit('rtc:host-stop');
  });
  socket.on('rtc:viewer-join', (payload) => {
    io.to('admins').emit('rtc:viewer-join', payload);
  });
  socket.on('rtc:offer', (payload) => {
    io.to('viewers').emit('rtc:offer', payload);
  });
  socket.on('rtc:answer', (payload) => {
    io.to('admins').emit('rtc:answer', payload);
  });
  socket.on('rtc:ice-candidate', (payload) => {
    if (payload?.toRole === 'viewer') {
      io.to('viewers').emit('rtc:ice-candidate', payload);
    } else {
      io.to('admins').emit('rtc:ice-candidate', payload);
    }
  });
});

if (process.env.BANKROT_NO_LISTEN !== '1') {
  server.listen(PORT, () => {
    console.log(`[БАНКРОТ ЧИ КОРОЛЬ 3D] Server listening on port ${PORT}`);
  });
}

export function shutdownServerTimers() {
  clearInterval(tickInterval);
  clearInterval(watchdogInterval);
  clearInterval(keepAliveInterval);
  if (simTimer) clearInterval(simTimer);
  clearPendingGifts();
  clearReconnectTimer();
}
