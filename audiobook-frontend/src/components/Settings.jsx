import React, { useState, useEffect } from 'react';
import { Settings2, Key, Bell, Palette, Database, HardDrive, Check, X, Loader, RefreshCw } from 'lucide-react';

const API = 'http://localhost:8000/api/v1';

const ENGINE_META = {
  kokoro:     { label: 'Kokoro-82M', color: 'emerald', desc: 'Apache 2.0 · Local · CPU-friendly' },
  chatterbox: { label: 'Chatterbox', color: 'violet',  desc: 'MIT · Local · Emotion control' },
  xtts:       { label: 'XTTS-v2',   color: 'amber',   desc: 'Coqui CPML · Local · Voice cloning' },
  bark:       { label: 'Bark',       color: 'sky',     desc: 'MIT · Local · [laugh], [sigh] tags' },
  fish:       { label: 'Fish Speech',color: 'pink',    desc: 'Proprietary · Cloud API · Ultra HD' },
};

function StatusDot({ ok }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${ok ? 'text-emerald-400' : 'text-red-400'}`}>
      <span className={`w-2 h-2 rounded-full ${ok ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-red-400 shadow-[0_0_6px_#f87171]'}`} />
      {ok ? 'Ready' : 'Unavailable'}
    </span>
  );
}

export default function Settings() {
  const [health, setHealth]     = useState(null);
  const [engines, setEngines]   = useState([]);
  const [checking, setChecking] = useState(false);

  const checkHealth = async () => {
    setChecking(true);
    try {
      const [hRes, eRes] = await Promise.all([
        fetch(`${API}/health`),
        fetch(`${API}/engines`),
      ]);
      if (hRes.ok)  setHealth(await hRes.json());
      if (eRes.ok)  setEngines(await eRes.json());
    } catch (e) {
      setHealth({ status: 'error', tts_engine: 'unavailable', ffmpeg: 'unavailable', database: 'unavailable' });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => { checkHealth(); }, []);

  return (
    <div className="w-full max-w-4xl flex flex-col gap-8 pb-32 mx-auto lg:mx-0">
      <header className="mb-4 text-center lg:text-left">
        <h1 className="text-display-lg text-4xl lg:text-5xl font-extrabold tracking-tight mb-2">
          Platform <span className="text-gradient-primary">Settings</span>
        </h1>
        <p className="text-on-surface-variant font-medium text-lg">
          Configure TTS engines, API keys, and database connections.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6">

        {/* System Status */}
        <section className="glass-panel p-6 rounded-2xl">
          <h2 className="text-xl font-bold text-on-surface mb-6 flex items-center gap-2 border-b border-outline-variant/10 pb-4">
            <Database className="text-primary" /> System Status
            <button onClick={checkHealth} className="ml-auto text-on-surface-variant hover:text-primary transition-colors" title="Refresh">
              <RefreshCw size={15} className={checking ? 'animate-spin' : ''} />
            </button>
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              { label: 'PostgreSQL DB', key: 'database' },
              { label: 'TTS Engine',    key: 'tts_engine' },
              { label: 'FFmpeg',        key: 'ffmpeg' },
            ].map(({ label, key }) => (
              <div key={key} className="flex items-center justify-between p-4 bg-surface-container-high rounded-xl">
                <span className="text-sm font-semibold text-on-surface">{label}</span>
                {checking
                  ? <Loader size={14} className="animate-spin text-on-surface-variant" />
                  : health
                    ? <StatusDot ok={health[key] === 'ready'} />
                    : <span className="text-xs text-on-surface-variant">—</span>
                }
              </div>
            ))}
          </div>
        </section>

        {/* TTS Engine Statuses */}
        <section className="glass-panel p-6 rounded-2xl">
          <h2 className="text-xl font-bold text-on-surface mb-6 flex items-center gap-2 border-b border-outline-variant/10 pb-4">
            <Settings2 className="text-secondary" /> TTS Engine Registry
          </h2>
          <div className="space-y-3">
            {engines.length === 0 && (
              <div className="text-sm text-on-surface-variant text-center py-4">
                {checking ? 'Loading engines…' : 'Backend offline — start the API server to see engine status.'}
              </div>
            )}
            {engines.map(engine => {
              const meta = ENGINE_META[engine.name] || {};
              const colorMap = {
                emerald: 'text-emerald-400', violet: 'text-violet-400', amber: 'text-amber-400',
                sky: 'text-sky-400', pink: 'text-pink-400',
              };
              const textColor = colorMap[meta.color] || 'text-on-surface-variant';
              return (
                <div key={engine.name}
                  className="flex items-center justify-between p-4 bg-surface-container-high rounded-xl gap-4">
                  <div className="flex-1 min-w-0">
                    <h4 className={`font-bold text-sm ${textColor}`}>{engine.display_name}</h4>
                    <p className="text-xs text-on-surface-variant mt-0.5 truncate">{meta.desc || engine.description}</p>
                  </div>
                  <div className="flex-shrink-0">
                    <StatusDot ok={engine.status === 'ready'} />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* API Keys */}
        <section className="glass-panel p-6 rounded-2xl">
          <h2 className="text-xl font-bold text-on-surface mb-6 flex items-center gap-2 border-b border-outline-variant/10 pb-4">
            <Key className="text-primary" /> API Connections
          </h2>
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-semibold text-on-surface mb-2">
                Fish Speech API Key
                <span className="ml-2 text-xs text-on-surface-variant font-normal">Required for cloud voice generation</span>
              </label>
              <input
                type="password"
                placeholder="fs-xxxxxxxxxxxxxxxxxxxx"
                className="w-full bg-surface-lowest border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
              />
              <p className="text-xs text-on-surface-variant mt-2">
                Get your key at <a href="https://fish.audio" target="_blank" rel="noreferrer" className="text-primary hover:underline">fish.audio</a>. Set as <code className="bg-surface-container px-1 rounded">FISH_SPEECH_API_KEY</code> in <code className="bg-surface-container px-1 rounded">backend/.env</code>
              </p>
            </div>
            <div>
              <label className="block text-sm font-semibold text-on-surface mb-2">
                Gemini API Key
                <span className="ml-2 text-xs text-on-surface-variant font-normal">For LLM speaker detection</span>
              </label>
              <input
                type="password"
                placeholder="AIza…"
                className="w-full bg-surface-lowest border border-outline-variant/20 rounded-xl px-4 py-3 text-on-surface focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-all"
              />
              <p className="text-xs text-on-surface-variant mt-2">
                Set as <code className="bg-surface-container px-1 rounded">GEMINI_API_KEY</code> in <code className="bg-surface-container px-1 rounded">backend/.env</code>
              </p>
            </div>
            <button className="btn-glass px-6 py-2 border-primary/20 hover:bg-primary/10 text-primary" onClick={checkHealth}>
              Verify Connections
            </button>
          </div>
        </section>

        {/* Database */}
        <section className="glass-panel p-6 rounded-2xl">
          <h2 className="text-xl font-bold text-on-surface mb-6 flex items-center gap-2 border-b border-outline-variant/10 pb-4">
            <HardDrive className="text-tertiary" /> Database &amp; Storage
          </h2>
          <div className="space-y-4">
            <div className="p-4 bg-surface-container-high rounded-xl text-sm">
              <p className="font-semibold text-on-surface mb-1">Connection String</p>
              <code className="text-xs text-on-surface-variant break-all">
                postgresql://postgres:****@localhost:5433/audiobook_db
              </code>
            </div>
            <div className="p-4 bg-surface-container-high rounded-xl text-sm flex items-center justify-between">
              <div>
                <p className="font-semibold text-on-surface mb-1">Initialize Database</p>
                <p className="text-xs text-on-surface-variant">Creates tables and seeds all TTS engines &amp; voices.</p>
              </div>
              <code className="text-xs text-primary bg-surface-container px-2 py-1 rounded border border-primary/20">
                python init_db.py
              </code>
            </div>
          </div>
        </section>

        {/* Appearance */}
        <section className="glass-panel p-6 rounded-2xl">
          <h2 className="text-xl font-bold text-on-surface mb-6 flex items-center gap-2 border-b border-outline-variant/10 pb-4">
            <Palette className="text-secondary" /> Appearance &amp; UX
          </h2>
          <div className="space-y-4">
            {[
              { label: 'Neon Nocturne Theme', desc: 'High-contrast dark mode with glow effects.', enabled: true },
              { label: 'Auto-Preview Voices', desc: 'Play a sample when selecting a voice.', enabled: false },
            ].map(item => (
              <div key={item.label} className="flex items-center justify-between p-4 bg-surface-container-high rounded-xl">
                <div>
                  <h4 className="font-bold text-on-surface">{item.label}</h4>
                  <p className="text-sm text-on-surface-variant">{item.desc}</p>
                </div>
                <div className={`w-12 h-6 rounded-full relative cursor-pointer transition-colors ${item.enabled ? 'bg-primary' : 'bg-surface-container-highest border border-outline-variant/20'}`}>
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-surface-dim shadow-sm transition-all ${item.enabled ? 'right-1' : 'left-1'}`} />
                </div>
              </div>
            ))}
          </div>
        </section>

      </div>
    </div>
  );
}
