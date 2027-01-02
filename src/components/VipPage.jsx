import { useMemo, useState } from 'react';
import { Lock, CheckCircle2, ArrowLeft, Send, ShieldCheck } from 'lucide-react';
import { AiSparkIcon, BrandCrownIcon, TierRoyalIcon } from './Icons.jsx';

const SETTINGS_KEY = 'bankrot_korol_3d_conn_v1';
const CHANNEL_NAME = 'bankrot_korol_3d_sync_v3';
const DEFAULT_VIP_BACKEND_URL = 'https://bankrot-chy-korol-3d-server.onrender.com';

function getBackendInfo() {
  const envUrl = import.meta.env?.VITE_BACKEND_URL || '';
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('demo') === '1') {
      return { mode: 'demo', backendUrl: '' };
    }
    const serverParam = params.get('server');
    if (serverParam) {
      return { mode: 'live', backendUrl: serverParam.trim().replace(/\/+$/, '') };
    }
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.mode === 'live' && parsed?.backendUrl) {
        return { mode: 'live', backendUrl: String(parsed.backendUrl).trim().replace(/\/+$/, '') };
      }
    }
  } catch {
    // ignore storage read error
  }
  const resolved = envUrl ? String(envUrl).trim().replace(/\/+$/, '') : DEFAULT_VIP_BACKEND_URL;
  return {
    mode: 'live',
    backendUrl: resolved,
  };
}

function callBroadcastRpc(type, payload) {
  return new Promise((resolve) => {
    if (typeof BroadcastChannel === 'undefined') {
      resolve({ ok: false, error: 'Браузер не підтримує локальний канал синхронізації.' });
      return;
    }
    const ch = new BroadcastChannel(CHANNEL_NAME);
    const requestId = `vip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const expectedType = `${type}-res`;

    const timer = setTimeout(() => {
      ch.close();
      resolve({
        ok: false,
        error:
          'Пульт /admin не знайдено в сусідній вкладці! Відкрий /admin для Demo-перевірки або підключи Live-сервер.',
      });
    }, 3200);

    ch.onmessage = (e) => {
      if (e.data?.type === expectedType && e.data?.requestId === requestId) {
        clearTimeout(timer);
        ch.close();
        resolve(e.data.result || { ok: false, error: 'Порожня відповідь' });
      }
    };

    ch.postMessage({ type, requestId, ...payload });
  });
}

export default function VipPage() {
  const conn = useMemo(() => getBackendInfo(), []);
  const initialPin = useMemo(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('pin');
      return p ? p.replace(/\D/g, '').slice(0, 4) : '';
    } catch {
      return '';
    }
  }, []);

  const [pin, setPin] = useState(initialPin);
  const [pinFocused, setPinFocused] = useState(false);
  const [invite, setInvite] = useState(null);
  const [mode, setMode] = useState('word'); // 'word' | 'topic'
  const [word, setWord] = useState('');
  const [clue, setClue] = useState('');
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(null);

  const cleanUkrPreview = word
    .toUpperCase()
    .replace(/[^А-ЩЬЮЯЄІЇҐ]/g, '');

  const handleVerifyPin = async (e) => {
    e.preventDefault();
    setError('');
    const trimmed = pin.replace(/\D/g, '').slice(0, 4);
    if (trimmed.length !== 4) {
      setError('Введи 4-значний PIN-код, який видав ведучий.');
      return;
    }

    setLoading(true);
    try {
      let res;
      if (conn.mode === 'live' && conn.backendUrl) {
        const httpRes = await fetch(`${conn.backendUrl}/api/vip/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pin: trimmed }),
        });
        res = await httpRes.json();
      } else {
        res = await callBroadcastRpc('vip:verify', { pin: trimmed });
      }

      if (res?.ok && res?.invite) {
        setInvite(res.invite);
      } else {
        setError(res?.error || 'Невірний або прострочений PIN-код.');
      }
    } catch (err) {
      setError(err?.message || 'Помилка зʼєднання із сервером.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'word') {
      if (cleanUkrPreview.length < 4 || cleanUkrPreview.length > 14) {
        setError('Слово має містити від 4 до 14 українських літер!');
        return;
      }
    } else if (topic.trim().length < 2) {
      setError('Напиши тему раунду (мінімум 2 символи).');
      return;
    }

    setLoading(true);
    try {
      const bodyPayload = {
        pin: invite.pin,
        mode,
        word: cleanUkrPreview,
        clue: clue.trim(),
        topic: topic.trim(),
      };

      let res;
      if (conn.mode === 'live' && conn.backendUrl) {
        const httpRes = await fetch(`${conn.backendUrl}/api/vip/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        });
        res = await httpRes.json();
      } else {
        res = await callBroadcastRpc('vip:submit', { payload: bodyPayload });
      }

      if (res?.ok) {
        setSubmitted(res.request || { mode });
      } else {
        setError(res?.error || 'Не вдалося надіслати замовлення.');
      }
    } catch (err) {
      setError(err?.message || 'Помилка відправки.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="admin-root relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-x-hidden px-4 py-6 text-[#F8FAFC]"
      style={{
        paddingTop: 'max(24px, env(safe-area-inset-top))',
        paddingBottom: 'max(24px, env(safe-area-inset-bottom))',
      }}
    >
      {/* Subtle Ambient Obsidian Studio Highlights */}
      <div className="pointer-events-none absolute -top-28 left-1/2 h-[360px] w-[360px] -translate-x-1/2 rounded-full bg-[#D4A64A]/10 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-28 left-1/2 h-[320px] w-[320px] -translate-x-1/2 rounded-full bg-[#A855F7]/10 blur-[110px]" />

      {/* Prestige VIP Pass Card */}
      <div className="luxury-gold-card specular-sheen relative z-10 w-full max-w-[420px] rounded-3xl p-5 sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-2 border-b border-[#D4A64A]/20 pb-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="tier-4-shimmer grid h-11 w-11 shrink-0 place-items-center rounded-2xl">
              <TierRoyalIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="font-display gold-satin-text truncate text-sm font-bold tracking-wide leading-tight">
                VIP КОРОЛЬ ЕФІРУ
              </div>
              <div className="font-body mt-0.5 text-[11px] font-semibold tracking-wider text-slate-400">
                БАНКРОТ ЧИ КОРОЛЬ 3D • PASS
              </div>
            </div>
          </div>

          <a
            href="/"
            className="font-body flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-white/12 bg-[#050712]/70 px-3 text-xs font-semibold text-slate-200 transition hover:border-[#D4A64A]/50 hover:text-[#F5DCA0]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Ефір</span>
          </a>
        </div>

        {submitted ? (
          <div className="space-y-4 py-4 text-center">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full border border-[#10B981]/50 bg-[#061D17]">
              <CheckCircle2 className="h-9 w-9 text-[#10B981]" />
            </div>
            <div>
              <h1 className="font-display gold-satin-text text-lg font-bold">
                ПРИЙНЯТО В ЕФІР!
              </h1>
              <p className="font-body mt-1.5 text-xs leading-relaxed text-slate-300 sm:text-sm">
                {submitted.mode === 'word'
                  ? 'Твоє таємне слово приховано від чату та вже чекає у ведучого. Дивись, як глядачі будуть його відгадувати!'
                  : 'Твоя тема вже у ведучого! Зараз ШІ або ведучий запустить вогняне слово для тебе!'}
              </p>
            </div>
            <a
              href="/"
              className="font-display flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-[#F5DCA0]/60 bg-gradient-to-r from-[#F5DCA0] via-[#D4A64A] to-[#B68A3E] text-xs font-bold tracking-wider text-[#050712] shadow-lg transition hover:brightness-110"
            >
              <BrandCrownIcon className="h-4 w-4" />
              <span>ДИВИТИСЬ ШОУ НАЖИВО</span>
            </a>
          </div>
        ) : !invite ? (
          <form onSubmit={handleVerifyPin} className="space-y-4">
            <div className="rounded-2xl border border-[#D4A64A]/30 bg-[#050712]/65 p-3.5">
              <div className="mb-1 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F5DCA0]">
                <BrandCrownIcon className="h-3.5 w-3.5" />
                <span>Ексклюзивний доступ</span>
              </div>
              <p className="font-body text-xs leading-relaxed text-slate-300">
                Донатери від 500🪙 отримують одноразовий 4-значний код для замовлення власного
                слова або теми наступного раунду!
              </p>
            </div>

            <div>
              <label
                htmlFor="vip-pin-input"
                className="font-editorial mb-1 block text-xs font-extrabold uppercase tracking-wider text-[#F5DCA0]"
              >
                4-значний VIP PIN-код
              </label>
              <p id="vip-pin-hint" className="font-body mb-2.5 text-[11px] text-slate-400">
                Введи або встав цифри з повідомлення на екрані шоу.
              </p>

              {/* Single semantic numeric OTP input styled visually as 4 golden cells */}
              <div className="relative mx-auto max-w-[290px]">
                <div
                  aria-hidden="true"
                  className="grid grid-cols-4 gap-2.5"
                >
                  {[0, 1, 2, 3].map((slotIdx) => {
                    const char = pin[slotIdx] || '';
                    const isActive = pinFocused && pin.length === slotIdx;
                    return (
                      <div
                        key={slotIdx}
                        className={`font-display tabular-nums flex h-14 items-center justify-center rounded-2xl border text-2xl font-bold transition ${
                          isActive
                            ? 'border-[#F5DCA0] bg-[#121936] text-[#F5DCA0] shadow-[0_0_16px_rgba(212,166,74,0.28)]'
                            : char
                              ? 'border-[#D4A64A]/65 bg-[#0C1229] text-[#F5DCA0]'
                              : 'border-white/15 bg-[#050712]/80 text-slate-600'
                        }`}
                      >
                        {char || '•'}
                      </div>
                    );
                  })}
                </div>

                <input
                  id="vip-pin-input"
                  name="vipPin"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-describedby="vip-pin-hint"
                  pattern="\d{4}"
                  maxLength={4}
                  value={pin}
                  onFocus={() => setPinFocused(true)}
                  onBlur={() => setPinFocused(false)}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="absolute inset-0 h-full w-full cursor-text opacity-0"
                  required
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="font-body rounded-xl border border-[#F43F5E]/45 bg-[#2A0B18]/80 px-3 py-2 text-xs font-semibold text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || pin.length < 4}
              className="font-display flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#F5DCA0]/60 bg-gradient-to-r from-[#F5DCA0] via-[#D4A64A] to-[#B68A3E] text-sm font-bold tracking-wide text-[#050712] shadow-lg transition hover:brightness-110 active:scale-[0.99] disabled:opacity-40"
            >
              <Lock className="h-4 w-4" />
              <span>{loading ? 'ПЕРЕВІРКА...' : 'ПІДТВЕРДИТИ PIN'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#10B981]/45 bg-[#061D17]/85 px-3.5 py-2.5">
              <div className="min-w-0">
                <div className="font-score flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>КОД ПІДТВЕРДЖЕНО</span>
                </div>
                <div className="font-editorial mt-0.5 flex items-center gap-1 truncate text-sm font-extrabold text-[#F8FAFC]">
                  <BrandCrownIcon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{invite.nickname}</span>
                </div>
              </div>
              <span className="font-score tabular-nums shrink-0 rounded-lg border border-[#10B981]/40 bg-[#050712]/70 px-2 py-1 text-[11px] text-emerald-200">
                PIN {invite.pin}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/10 bg-[#050712]/80 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode('word');
                  setError('');
                }}
                className={`font-editorial min-h-[42px] rounded-xl text-xs font-extrabold transition ${
                  mode === 'word'
                    ? 'bg-gradient-to-r from-[#F5DCA0] to-[#D4A64A] text-[#050712] shadow'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                ✍️ Своє слово
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('topic');
                  setError('');
                }}
                className={`font-editorial flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl text-xs font-extrabold transition ${
                  mode === 'topic'
                    ? 'bg-gradient-to-r from-[#A855F7] to-[#7E22CE] text-white shadow'
                    : 'text-slate-300 hover:bg-white/5'
                }`}
              >
                <AiSparkIcon className="h-3.5 w-3.5" />
                <span>Просто тема</span>
              </button>
            </div>

            {mode === 'word' ? (
              <div className="space-y-3">
                <div>
                  <div className="font-body mb-1.5 flex items-center justify-between text-xs font-bold text-slate-300">
                    <label htmlFor="vip-secret-word">Секретне слово (українською)</label>
                    <span
                      className={`tabular-nums font-score text-[11px] ${
                        cleanUkrPreview.length >= 4 && cleanUkrPreview.length <= 14
                          ? 'text-emerald-300'
                          : 'text-[#F5DCA0]'
                      }`}
                    >
                      {cleanUkrPreview.length}/14 літ.
                    </span>
                  </div>
                  <input
                    id="vip-secret-word"
                    type="text"
                    value={word}
                    onChange={(e) => setWord(e.target.value)}
                    placeholder="Наприклад: ПЕРФОРАТОР"
                    maxLength={20}
                    className="aaa-input font-display min-h-[48px] w-full rounded-xl px-3.5 text-base tracking-wider uppercase text-[#F5DCA0]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="vip-secret-clue"
                    className="font-body mb-1.5 block text-xs font-bold text-slate-300"
                  >
                    Мемна загадка або підказка (необовʼязково)
                  </label>
                  <textarea
                    id="vip-secret-clue"
                    rows={2}
                    maxLength={140}
                    value={clue}
                    onChange={(e) => setClue(e.target.value)}
                    placeholder="Що за прилад прокидається о 8 ранку в суботу?"
                    className="aaa-input font-body w-full resize-none rounded-xl px-3.5 py-2.5 text-sm font-medium"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label
                  htmlFor="vip-topic-input"
                  className="font-body mb-1.5 block text-xs font-bold text-slate-300"
                >
                  Тема для слова (ШІ згенерує мем-загадку!)
                </label>
                <input
                  id="vip-topic-input"
                  type="text"
                  maxLength={80}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Наприклад: Львівські трамваї або Brawl Stars"
                  className="aaa-input font-body min-h-[48px] w-full rounded-xl px-3.5 text-sm font-semibold"
                />
              </div>
            )}

            <div className="font-body flex items-center gap-2 rounded-xl border border-[#D4A64A]/20 bg-[#050712]/70 px-3 py-2 text-[11px] font-medium text-slate-300">
              <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span>Слово бачить лише ведучий — на головному екрані воно приховане!</span>
            </div>

            {error && (
              <div
                role="alert"
                className="font-body rounded-xl border border-[#F43F5E]/45 bg-[#2A0B18]/80 px-3 py-2 text-xs font-semibold text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="font-display flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#F5DCA0]/60 bg-gradient-to-r from-[#F5DCA0] via-[#D4A64A] to-[#B68A3E] text-sm font-bold tracking-wide text-[#050712] shadow-lg transition hover:brightness-110 disabled:opacity-45"
            >
              <Send className="h-4 w-4" />
              <span>{loading ? 'НАДСИЛАННЯ...' : 'ВІДПРАВИТИ ВЕДУЧОМУ'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
