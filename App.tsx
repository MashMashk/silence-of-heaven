import { useCallback, useEffect, useRef, useState } from 'react';
// @ts-ignore — игровой движок написан на JavaScript
import { Game, DEFAULT_SETTINGS } from './game/Game.js';

type Phase = 'loading' | 'menu' | 'transition' | 'playing' | 'paused' | 'error';
type Settings = {
  sensitivity: number; fov: number; volume: number; muted: boolean;
  headBob: boolean; shadows: boolean; bloom: boolean; snow: number;
};

function Slider({ label, value, min, max, step, onChange, fmt }: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; fmt?: (v: number) => string;
}) {
  return (
    <label className="block">
      <div className="flex justify-between text-[0.95rem] tracking-[0.12em] text-[#c6d1ec]">
        <span>{label}</span>
        <span className="text-[#ffe2b0]/80">{fmt ? fmt(value) : value}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} />
    </label>
  );
}

function Toggle({ label, value, onChange, note }: { label: string; value: boolean; onChange: (v: boolean) => void; note?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <div>
        <div className="text-[0.95rem] tracking-[0.12em] text-[#c6d1ec]">{label}</div>
        {note && <div className="text-xs tracking-wider text-[#8c9bc4]/80">{note}</div>}
      </div>
      <button type="button" role="switch" aria-checked={value} className="toggle" onClick={() => onChange(!value)} />
    </div>
  );
}

function SettingsPanel({ s, set, onBack }: { s: Settings; set: (p: Partial<Settings>) => void; onBack: () => void }) {
  return (
    <div className="panel fade-in w-[min(92vw,560px)] max-h-[88vh] overflow-y-auto rounded-sm px-8 py-7">
      <h2 className="serif-thin mb-6 text-center text-2xl tracking-[0.4em] text-[#eef2ff]">НАСТРОЙКИ</h2>
      <div className="space-y-4">
        <Slider label="Чувствительность мыши" value={s.sensitivity} min={0.3} max={2.5} step={0.05} onChange={(v) => set({ sensitivity: v })} fmt={(v) => v.toFixed(2) + '×'} />
        <Slider label="Поле зрения" value={s.fov} min={55} max={95} step={1} onChange={(v) => set({ fov: v })} fmt={(v) => Math.round(v) + '°'} />
        <Slider label="Громкость" value={s.volume} min={0} max={1} step={0.01} onChange={(v) => set({ volume: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <Toggle label="Без звука" value={s.muted} onChange={(v) => set({ muted: v })} />
        <Toggle label="Покачивание камеры при ходьбе" value={s.headBob} onChange={(v) => set({ headBob: v })} />
        <div className="my-2 h-px bg-[#aabbe8]/15" />
        <Toggle label="Тени" value={s.shadows} onChange={(v) => set({ shadows: v })} note="лунные тени от зданий и деревьев" />
        <Toggle label="Мягкое свечение" value={s.bloom} onChange={(v) => set({ bloom: v })} note="ореолы вокруг огней" />
        <Slider label="Плотность снегопада" value={s.snow} min={0.2} max={1} step={0.05} onChange={(v) => set({ snow: v })} fmt={(v) => Math.round(v * 100) + '%'} />
        <div className="my-2 h-px bg-[#aabbe8]/15" />
        <div className="text-sm leading-7 tracking-[0.1em] text-[#9fb0d8]">
          <div className="mb-1 tracking-[0.3em] text-[#c6d1ec]">УПРАВЛЕНИЕ</div>
          <div>WASD — движение · Shift — бег · мышь — осмотр</div>
          <div>E — действие · F — фонарь · H — скрыть интерфейс · Esc — пауза</div>
          <div className="text-[#7f8fb8]">Если курсор не захватывается — зажмите левую кнопку мыши и двигайте её. Стрелки тоже поворачивают камеру.</div>
        </div>
      </div>
      <div className="mt-6 flex justify-center">
        <button className="menu-btn" onClick={onBack}>Назад</button>
      </div>
    </div>
  );
}

export default function App() {
  const hostRef = useRef<HTMLDivElement>(null);
  const gameRef = useRef<any>(null);
  const msgTimer = useRef<number>(0);
  const pausedAt = useRef(0);
  const [phase, setPhase] = useState<Phase>('loading');
  const [screen, setScreen] = useState<'main' | 'settings'>('main');
  const [settings, setSettings] = useState<Settings>({ ...DEFAULT_SETTINGS });
  const [prompt, setPrompt] = useState<string | null>(null);
  const [message, setMessage] = useState<{ text: string; id: number } | null>(null);
  const [hidden, setHidden] = useState(false);
  const [locked, setLocked] = useState(false);
  const [lockHint, setLockHint] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [exited, setExited] = useState(false);
  const [err, setErr] = useState('');
  const seenControls = useRef(false);

  useEffect(() => {
    let game: any = null;
    const timer = window.setTimeout(() => {
      if (!hostRef.current) return;
      try {
        game = new Game(hostRef.current, {
          onState: (s: Phase) => {
            if (s === 'paused') pausedAt.current = performance.now();
            setPhase(s);
            if (s === 'paused' || s === 'menu') setScreen('main');
            if (s === 'playing' && !seenControls.current) {
              seenControls.current = true;
              setShowControls(true);
              window.setTimeout(() => setShowControls(false), 13000);
            }
            if (s === 'menu') {
              setPrompt(null);
              setMessage(null);
            }
          },
          onPrompt: (t: string | null) => setPrompt(t),
          onMessage: (text: string) => {
            setMessage({ text, id: Date.now() });
            window.clearTimeout(msgTimer.current);
            msgTimer.current = window.setTimeout(() => setMessage(null), 7500);
          },
          onUiHidden: (h: boolean) => setHidden(h),
          onLock: (l: boolean) => { setLocked(l); if (l) setLockHint(false); },
          onLockFail: () => setLockHint(true),
        });
        gameRef.current = game;
        setSettings({ ...game.settings });
        setPhase('menu');
      } catch (e: any) {
        console.error(e);
        setErr(String(e && e.message ? e.message : e));
        setPhase('error');
      }
    }, 120);
    return () => {
      window.clearTimeout(timer);
      window.clearTimeout(msgTimer.current);
      if (game) game.dispose();
      gameRef.current = null;
    };
  }, []);

  // Esc в меню паузы / настроек
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== 'Escape') return;
      if (screen === 'settings' && (phase === 'paused' || phase === 'menu')) {
        setScreen('main');
      } else if (phase === 'paused' && performance.now() - pausedAt.current > 450) {
        gameRef.current && gameRef.current.resume();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, screen]);

  const updateSettings = useCallback((p: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...p }));
    gameRef.current && gameRef.current.setSettings(p);
  }, []);

  const unlock = () => gameRef.current && gameRef.current.unlockAudio();
  const start = (mode: string) => { unlock(); gameRef.current && gameRef.current.start(mode); };
  const quit = () => {
    try { window.close(); } catch { /* вкладку закрыть нельзя */ }
    setExited(true);
  };

  const inMenu = phase === 'menu' || phase === 'transition';
  const playing = phase === 'playing';

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050816]" onPointerDown={unlock}>
      <div ref={hostRef} className="absolute inset-0" />

      {/* Загрузка */}
      {phase === 'loading' && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#050816]">
          <div className="serif-thin title-silver text-3xl tracking-[0.45em] sm:text-5xl">БЕЗМОЛВИЕ НЕБЕС</div>
          <div className="mt-8 text-sm tracking-[0.5em] text-[#8c9bc4]" style={{ animation: 'pulse 2s infinite' }}>СТРОИМ ГОРОД ИЗ СНЕГА…</div>
        </div>
      )}

      {phase === 'error' && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#050816] px-8 text-center">
          <div className="serif-thin text-2xl tracking-[0.3em] text-[#eef2ff]">НЕ УДАЛОСЬ ЗАПУСТИТЬ МИР</div>
          <div className="mt-4 max-w-xl text-base tracking-wider text-[#9fb0d8]">
            Для игры нужен браузер с поддержкой WebGL 2. Попробуйте включить аппаратное ускорение.
          </div>
          <div className="mt-4 max-w-xl break-words text-xs text-[#6f7fa8]">{err}</div>
        </div>
      )}

      {/* Главное меню */}
      {inMenu && (
        <div
          className="absolute inset-0 z-30 flex flex-col items-center justify-between py-[7vh]"
          style={{
            opacity: phase === 'transition' ? 0 : 1,
            transition: 'opacity 1.3s ease',
            pointerEvents: phase === 'transition' ? 'none' : 'auto',
            background:
              'radial-gradient(ellipse at 50% 42%, rgba(3,6,22,0.1) 0%, rgba(3,6,22,0.45) 60%, rgba(2,4,14,0.8) 100%), linear-gradient(180deg, rgba(3,6,22,0.55) 0%, rgba(3,6,22,0) 30%, rgba(3,6,22,0) 62%, rgba(2,4,14,0.65) 100%)',
          }}
        >
          <div className="fade-up text-center" style={{ animationDelay: '0.3s' }}>
            <h1 className="serif-thin title-silver px-4 text-[clamp(1.9rem,5.6vw,5rem)] leading-tight tracking-[0.36em]">
              <span className="pl-[0.36em]">БЕЗМОЛВИЕ</span>
              <br />
              <span className="pl-[0.36em]">НЕБЕС</span>
            </h1>
            <div className="serif-thin mt-5 text-[clamp(0.7rem,1.1vw,0.95rem)] tracking-[0.6em] text-[#b9a8d8]/75">
              <span className="pl-[0.6em]">ЗИМНИЙ ВЕЧЕР</span>
            </div>
          </div>

          {screen === 'main' ? (
            <nav className="fade-up flex flex-col items-center gap-1" style={{ animationDelay: '1s' }}>
              <button className="menu-btn" onClick={() => start('new')}>Новая игра</button>
              <button className="menu-btn" disabled title="Система сохранений пока не реализована">Продолжить</button>
              <div className="-mt-1 mb-1 text-[0.7rem] tracking-[0.3em] text-[#8c9bc4]/70">СОХРАНЕНИЙ НЕТ</div>
              <button className="menu-btn" onClick={() => start('free')}>Свободная прогулка</button>
              <button className="menu-btn" onClick={() => setScreen('settings')}>Настройки</button>
              <button className="menu-btn" onClick={quit}>Выход</button>
            </nav>
          ) : (
            <SettingsPanel s={settings} set={updateSettings} onBack={() => setScreen('main')} />
          )}
          <div className="text-[0.72rem] tracking-[0.35em] text-[#8c9bc4]/55">ПЕРВАЯ ЛОКАЦИЯ · ЗИМНЯЯ ПЛОЩАДЬ</div>
        </div>
      )}

      {/* HUD */}
      {playing && !hidden && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <div className="absolute left-1/2 top-1/2 h-[3px] w-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/50" />
          {prompt && (
            <div className="absolute bottom-[24%] left-1/2 -translate-x-1/2 fade-in" style={{ animationDuration: '0.35s' }}>
              <div className="serif-thin rounded-sm bg-[#060a1c]/45 px-5 py-2 text-lg tracking-[0.2em] text-[#f3ecdc] backdrop-blur-[2px]" style={{ textShadow: '0 0 10px rgba(0,0,20,0.9)' }}>
                <span className="keycap">{prompt.slice(1, 2)}</span>
                {prompt.slice(4)}
              </div>
            </div>
          )}
          {message && (
            <div key={message.id} className="absolute bottom-[11%] left-1/2 w-[min(86vw,720px)] -translate-x-1/2 text-center" style={{ animation: 'msgIn 7.5s ease both' }}>
              <div className="serif-thin text-[clamp(1rem,1.6vw,1.35rem)] italic leading-relaxed tracking-[0.08em] text-[#e8eeff]" style={{ textShadow: '0 0 14px rgba(0,0,20,0.95), 0 0 3px rgba(0,0,20,0.9)' }}>
                {message.text}
              </div>
            </div>
          )}
          {!locked && lockHint && (
            <div className="absolute left-1/2 top-6 -translate-x-1/2 text-sm tracking-[0.2em] text-[#aebbe0]/80" style={{ textShadow: '0 0 8px #000' }}>
              Зажмите левую кнопку мыши и двигайте ею, чтобы осмотреться
            </div>
          )}
          {showControls && (
            <div className="absolute bottom-5 left-6 text-[0.8rem] tracking-[0.18em] text-[#a9b8de]/85" style={{ animation: 'hintOut 13s ease both', textShadow: '0 0 8px #000' }}>
              WASD — идти · Shift — бежать · E — действие · F — фонарь · H — скрыть интерфейс · Esc — пауза
            </div>
          )}
        </div>
      )}

      {/* Пауза */}
      {phase === 'paused' && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#030616]/60 backdrop-blur-[3px]">
          {screen === 'main' ? (
            <div className="fade-in flex flex-col items-center">
              <h2 className="serif-thin title-silver mb-8 text-3xl tracking-[0.5em]"><span className="pl-[0.5em]">ПАУЗА</span></h2>
              <button className="menu-btn" onClick={() => gameRef.current && gameRef.current.resume()}>Продолжить</button>
              <button className="menu-btn" onClick={() => setScreen('settings')}>Настройки</button>
              <button className="menu-btn" onClick={() => gameRef.current && gameRef.current.toMenu()}>Главное меню</button>
            </div>
          ) : (
            <SettingsPanel s={settings} set={updateSettings} onBack={() => setScreen('main')} />
          )}
        </div>
      )}

      {exited && (
        <div className="fade-in absolute inset-0 z-[60] flex flex-col items-center justify-center bg-black text-center">
          <div className="serif-thin text-2xl italic tracking-[0.2em] text-[#cfd8ee]">Снег продолжает идти…</div>
          <div className="mt-4 text-sm tracking-[0.25em] text-[#8c9bc4]">Браузер не позволяет закрыть вкладку из игры — закройте её сами.</div>
          <button className="menu-btn mt-8" onClick={() => setExited(false)}>Вернуться</button>
        </div>
      )}
    </div>
  );
}
