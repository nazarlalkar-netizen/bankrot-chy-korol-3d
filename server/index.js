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
} from './aiDirector.js';

const PORT = Number(process.env.PORT || 3001);
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || '*';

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

const server = http.createServer(app);
const io = new SocketIOServer(server, {
  maxHttpBufferSize: 8 * 1024 * 1024, // Supports custom MP3 meme, letter-alphabet, and bg music sync
  cors: {
    origin: ALLOWED_ORIGIN === '*' ? true : ALLOWED_ORIGIN.split(','),
    methods: ['GET', 'POST'],
  },
});

const customMemesMap = new Map(); // slot -> { slot, name, dataUrl, size, updatedAt }
const customLetterMemesMap = new Map(); // letter -> { letter, name, dataUrl, size, updatedAt }
let customBgMusic = null; // { id: 'bg_custom', name, dataUrl, size, updatedAt } | null

const engine = new GameEngineCore(WORDS, {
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
  onBotSpeak: (payload) => {
    io.to('viewers').emit('bot:speak', payload);
  },
  onRoast: (payload) => {
    io.to('viewers').emit('roast:trigger', payload);
  },
  onLikeExplosion: () => {
    io.to('viewers').emit('like:explosion', { ts: Date.now() });
  },
});

setInterval(() => {
  engine.tickSecond();
}, 1000);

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
  if (roll < 0.54) {
    const chars = Array.from(engine.currentWord?.word || '');
    const hidden = chars.filter((c, i) => !engine.revealedMask[i]);
    const ch =
      hidden.length && Math.random() < 0.5
        ? hidden[Math.floor(Math.random() * hidden.length)]
        : UKR_FREQ_LETTERS[Math.floor(Math.random() * UKR_FREQ_LETTERS.length)];
    engine.handleChatMessage(user, ch);
  } else if (roll < 0.76) {
    engine.handleChatMessage(
      user,
      FUNNY_WRONG_GUESSES[Math.floor(Math.random() * FUNNY_WRONG_GUESSES.length)]
    );
  } else if (roll < 0.91) {
    engine.handleLike(user, profile === 'crowd' ? 35 : 15);
  } else if (roll < 0.97) {
    const tier2 = Math.random() < 0.25;
    engine.handleGift(user, {
      giftName: tier2 ? 'Капелюх 🎩' : 'Троянда 🌹',
      diamondCount: tier2 ? 29 : 1,
      comboCount: profile === 'crowd' ? 3 : 1,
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
// TIKTOK LIVE CONNECTOR
// =========================================================
let tiktokConn = null;

function extractUser(data) {
  const u = data?.user || data || {};
  const uniqueId = u.uniqueId || u.displayId || data?.uniqueId || u.id || u.userId || 'guest';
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

async function disconnectTikTok() {
  if (tiktokConn) {
    try {
      await tiktokConn.disconnect();
    } catch {
      // ignore
    }
    tiktokConn = null;
  }
  engine.tiktokStatus = {
    state: 'disconnected',
    username: '',
    viewerCount: 0,
    error: null,
  };
  engine.emitChange(true);
}

async function connectTikTok(rawUsername) {
  const cleanUser = String(rawUsername || '').trim().replace(/^@+/, '');
  if (!cleanUser) return;

  await disconnectTikTok();
  engine.tiktokStatus = {
    state: 'connecting',
    username: cleanUser,
    viewerCount: 0,
    error: null,
  };
  engine.emitChange(true);

  const conn = new TikTokLiveConnection(cleanUser, {
    processInitialData: false,
    enableExtendedGiftInfo: true,
    fetchRoomInfoOnConnect: true,
  });
  tiktokConn = conn;

  conn.on(ControlEvent.CONNECTED, (state) => {
    engine.tiktokStatus = {
      state: 'connected',
      username: cleanUser,
      viewerCount: state?.roomInfo?.data?.user_count || 0,
      error: null,
    };
    engine._addFeed({
      type: 'system',
      nickname: 'TikTok LIVE',
      text: `Підключено до @${cleanUser}!`,
    });
    engine.emitChange(true);
  });

  conn.on(ControlEvent.DISCONNECTED, () => {
    if (tiktokConn === conn) {
      engine.tiktokStatus = {
        state: 'disconnected',
        username: cleanUser,
        viewerCount: 0,
        error: null,
      };
      engine.emitChange(true);
    }
  });

  conn.on(ControlEvent.ERROR, (err) => {
    engine.tiktokStatus.error = err?.info || err?.message || 'Помилка стріму';
    engine.emitChange(true);
  });

  conn.on(WebcastEvent.STREAM_END, () => {
    engine.tiktokStatus.state = 'disconnected';
    engine._addFeed({ type: 'system', nickname: 'TikTok LIVE', text: 'Стрім завершено.' });
    engine.emitChange(true);
  });

  conn.on(WebcastEvent.ROOM_USER, (data) => {
    if (typeof data?.viewerCount === 'number') {
      engine.tiktokStatus.viewerCount = data.viewerCount;
      engine.emitChange(false);
    }
  });

  conn.on(WebcastEvent.CHAT, (data) => {
    const user = extractUser(data);
    const comment = data?.comment ?? data?.content ?? '';
    if (comment) {
      engine.handleChatMessage(user, comment);
    }
  });

  conn.on(WebcastEvent.LIKE, (data) => {
    const user = extractUser(data);
    const count = Number(data?.likeCount || 1);
    engine.handleLike(user, count);
  });

  conn.on(WebcastEvent.GIFT, (data) => {
    const giftType = data?.gift?.type ?? data?.giftDetails?.giftType ?? data?.giftType ?? 0;
    const repeatEnd = Boolean(data?.repeatEnd);
    if (giftType === 1 && !repeatEnd) {
      return;
    }
    const user = extractUser(data);
    const repeatCount = Math.max(1, Number(data?.repeatCount || data?.comboCount || 1));
    const unitDiamonds = Math.max(
      1,
      Number(
        data?.gift?.diamondCount ??
          data?.giftDetails?.diamondCount ??
          data?.diamondCount ??
          data?.extendedGiftInfo?.diamond_count ??
          1
      )
    );
    const giftName =
      data?.gift?.name ||
      data?.giftDetails?.giftName ||
      data?.giftName ||
      data?.extendedGiftInfo?.name ||
      'Подарунок';

    engine.handleGift(user, {
      giftName,
      diamondCount: unitDiamonds * repeatCount,
      comboCount: repeatCount,
    });
  });

  try {
    await conn.connect();
  } catch (err) {
    engine.tiktokStatus = {
      state: 'error',
      username: cleanUser,
      viewerCount: 0,
      error: err?.message || 'Не вдалося підключитись (можливо, канал не в ефірі)',
    };
    engine.emitChange(true);
  }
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
  socket.on('admin:set-ai-mode', ({ mode }) => engine.setAiMode(mode));
  socket.on('admin:set-ai-config', (patch) => engine.setAiConfig(patch));
  socket.on('admin:roast-comment', (payload) => engine.roastComment(payload));
  socket.on('admin:bot-speak', ({ text }) => engine.speakCustomBotText(text, true));

  socket.on('admin:ai-verify-key', async ({ apiKey }, ack) => {
    const key = String(apiKey || process.env.GEMINI_API_KEY || '').trim();
    const res = await verifyGeminiApiKey(key);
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

  // Simulator controls
  socket.on('admin:sim-toggle', ({ running, intensity, profile }) =>
    setServerSimulator(running, intensity, profile)
  );
  socket.on('admin:test-event', ({ kind }) => {
    const bot = SIM_BOTS[Math.floor(Math.random() * SIM_BOTS.length)];
    const user = {
      uniqueId: bot.uniqueId,
      nickname: bot.nickname,
      avatar: getDiceBearAvatar(bot.uniqueId),
    };
    if (kind === 'rose') {
      engine.handleGift(user, { giftName: 'Троянда 🌹', diamondCount: 1, instant: true });
    } else if (kind === 'combo') {
      engine.handleGift(user, { giftName: 'Комбо-Серце 💝', diamondCount: 15, comboCount: 15 });
    } else if (kind === 'box') {
      engine.handleGift(user, { giftName: 'Неонова Скринька 📦', diamondCount: 49, instant: true });
    } else if (kind === 'sniper') {
      engine.handleGift(user, { giftName: 'Снайпер-Промінь 🎯', diamondCount: 199 });
    } else if (kind === 'galaxy') {
      engine.handleGift(user, { giftName: 'Галактика 🌌', diamondCount: 1000 });
    } else if (kind === 'like100') {
      const need = Math.max(150, engine._getLikeTarget() - engine.likeMeter.current);
      engine.handleLike(user, need);
    } else if (kind === 'blitz') {
      engine.triggerBlitzRound();
    } else if (kind === 'win') {
      engine.handleChatMessage(user, engine.currentWord.word);
    }
  });

  socket.on('wheel:landed', ({ eventId }) => engine.resolveSpinEvent(eventId));

  // TikTok Live Controls
  socket.on('tiktok:connect', ({ username }) => connectTikTok(username));
  socket.on('tiktok:disconnect', () => disconnectTikTok());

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

server.listen(PORT, () => {
  console.log(`[БАНКРОТ ЧИ КОРОЛЬ 3D] Server listening on port ${PORT}`);
});
