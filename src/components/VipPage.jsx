import { useMemo, useState } from 'react';
import { Crown, KeyRound, Lock, Sparkles, CheckCircle2, ArrowLeft, Send } from 'lucide-react';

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
        error: 'Пульт /admin не знайдено в сусідній вкладці! Відкрий /admin для Demo-перевірки або підключи Live-сервер.',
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
      className="min-h-[100dvh] w-full bg-[#04060d] text-slate-100 flex flex-col items-center justify-center px-4 py-6 relative overflow-hidden"
      style={{
        paddingTop: 'max(24px, env(safe-area-inset-top))',
        paddingBottom: 'max(24px, env(safe-area-inset-bottom))',
      }}
    >
      <div className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[380px] h-[380px] rounded-full bg-[#d8b46a]/8 blur-[110px]" />
      <div className="pointer-events-none absolute -bottom-28 left-1/2 -translate-x-1/2 w-[340px] h-[340px] rounded-full bg-purple-700/10 blur-[100px]" />

      <div className="relative z-10 w-full max-w-[420px] rounded-3xl border border-[#d8b46a]/30 bg-[#0a0d18]/90 backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.88)] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#d8b46a] to-[#b68a3e] flex items-center justify-center shadow-md">
              <Crown className="w-5 h-5 text-[#04060d]" />
            </div>
            <div>
              <div className="font-display text-sm font-bold tracking-wide show-title-gold leading-tight">
                VIP КОРОЛЬ ЕФІРУ
              </div>
              <div className="font-editorial text-[11px] font-bold text-slate-400">
                БАНКРОТ ЧИ КОРОЛЬ 3D
              </div>
            </div>
          </div>

          <a
            href="/"
            className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/12 flex items-center gap-1.5 text-xs font-semibold text-slate-300 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Ефір
          </a>
        </div>

        {submitted ? (
          <div className="py-5 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center">
              <CheckCircle2 className="w-9 h-9 text-emerald-400" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-emerald-300">
                ПРИЙНЯТО В ЕФІР!
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 font-medium mt-1.5 leading-relaxed">
                {submitted.mode === 'word'
                  ? 'Твоє таємне слово приховано від чату та вже чекає у ведучого. Дивись, як глядачі будуть його відгадувати!'
                  : 'Твоя тема вже у ведучого! Зараз ШІ або ведучий запустить вогняне слово для тебе!'}
              </p>
            </div>
            <a
              href="/"
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-[#d8b46a] to-[#b68a3e] text-[#04060d] font-display text-sm font-bold flex items-center justify-center gap-2 shadow-lg"
            >
              ДИВИТИСЬ ШОУ НАЖИВО
            </a>
          </div>
        ) : !invite ? (
          <form onSubmit={handleVerifyPin} className="space-y-4">
            <div className="rounded-2xl bg-[#d8b46a]/10 border border-[#d8b46a]/25 p-3.5">
              <p className="text-xs text-slate-200 font-medium leading-relaxed">
                Донатери від 500🪙 отримують одноразовий 4-значний код для замовлення власного
                слова або теми наступного раунду!
              </p>
            </div>

            <div>
              <label className="font-editorial block text-xs font-bold uppercase tracking-wider text-slate-300 mb-2">
                4-значний VIP PIN-код
              </label>
              <div className="relative">
                <KeyRound className="w-5 h-5 text-[#d8b46a] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={4}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="• • • •"
                  className="tabular-nums w-full min-h-[54px] pl-11 pr-4 rounded-2xl bg-black/50 border border-[#d8b46a]/35 focus:border-[#d8b46a] outline-none text-center font-display text-2xl tracking-[0.45em] text-[#e8cfa0] placeholder:text-slate-600"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs font-semibold text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || pin.length < 4}
              className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-[#d8b46a] to-[#b68a3e] disabled:opacity-45 text-[#04060d] font-display text-sm font-bold tracking-wide shadow-lg active:scale-[0.99] transition flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              {loading ? 'ПЕРЕВІРКА...' : 'ПІДТВЕРДИТИ PIN'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-2xl bg-emerald-500/15 border border-emerald-400/35 px-3.5 py-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[11px] font-black uppercase text-emerald-300">
                  КОД ПІДТВЕРДЖЕНО
                </div>
                <div className="text-sm font-extrabold text-white truncate">
                  👑 {invite.nickname}
                </div>
              </div>
              <span className="text-[11px] font-black px-2 py-1 rounded-lg bg-black/40 border border-emerald-400/30 text-emerald-200">
                PIN {invite.pin}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMode('word');
                  setError('');
                }}
                className={`min-h-[44px] rounded-xl font-extrabold text-xs border transition ${
                  mode === 'word'
                    ? 'bg-amber-400 text-black border-amber-300 shadow-[0_0_16px_rgba(255,184,0,0.3)]'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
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
                className={`min-h-[44px] rounded-xl font-extrabold text-xs border transition flex items-center justify-center gap-1 ${
                  mode === 'topic'
                    ? 'bg-purple-500 text-white border-purple-300 shadow-[0_0_16px_rgba(168,85,247,0.35)]'
                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Просто тема
              </button>
            </div>

            {mode === 'word' ? (
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-xs font-extrabold text-slate-300 mb-1.5">
                    <span>Секретне слово (українською)</span>
                    <span
                      className={
                        cleanUkrPreview.length >= 4 && cleanUkrPreview.length <= 14
                          ? 'text-emerald-400'
                          : 'text-amber-400'
                      }
                    >
                      {cleanUkrPreview.length}/14 літ.
                    </span>
                  </div>
                  <input
                    type="text"
                    value={word}
                    onChange={(e) => setWord(e.target.value)}
                    placeholder="Наприклад: ПЕРФОРАТОР"
                    maxLength={20}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-black/50 border border-white/15 focus:border-amber-400 outline-none text-base font-display tracking-wider text-white uppercase"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-300 mb-1.5">
                    Мемна загадка або підказка (необовʼязково)
                  </label>
                  <textarea
                    rows={2}
                    maxLength={140}
                    value={clue}
                    onChange={(e) => setClue(e.target.value)}
                    placeholder="Що за прилад прокидається о 8 ранку в суботу?"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 focus:border-amber-400 outline-none text-sm font-semibold text-white resize-none"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-extrabold text-slate-300 mb-1.5">
                  Тема для слова (ШІ згенерує мем-загадку!)
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Наприклад: Львівські трамваї або Brawl Stars"
                  className="w-full min-h-[48px] px-3.5 rounded-xl bg-black/50 border border-white/15 focus:border-purple-400 outline-none text-sm font-bold text-white"
                />
              </div>
            )}

            <div className="rounded-xl bg-white/5 border border-white/10 px-3 py-2 text-[11px] font-semibold text-slate-400 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Слово бачить лише ведучий — на головному екрані воно приховане!</span>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-400/40 px-3 py-2 text-xs font-bold text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[50px] rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 disabled:opacity-45 text-black font-display text-sm font-black tracking-wide shadow-[0_8px_28px_rgba(0,245,160,0.3)] flex items-center justify-center gap-2"
            >
              <Send className="w-4 h-4" />
              {loading ? 'НАДСИЛАННЯ...' : 'ВІДПРАВИТИ ВЕДУЧОМУ'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
