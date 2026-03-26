import React, { useState, useEffect, useRef } from 'react';
import { Mic2, Star, ShieldCheck, Play, Square, Loader, RefreshCw, AlertCircle, Check } from 'lucide-react';

const API = 'http://localhost:8000/api/v1';

const ENGINE_COLORS = {
  kokoro:     'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  chatterbox: 'text-violet-400 bg-violet-400/10 border-violet-400/20',
  xtts:       'text-amber-400  bg-amber-400/10  border-amber-400/20',
  bark:       'text-sky-400    bg-sky-400/10    border-sky-400/20',
  fish:       'text-pink-400   bg-pink-400/10   border-pink-400/20',
  pyttsx3:    'text-slate-400  bg-slate-400/10  border-slate-400/20',
};

const LICENSE_BADGES = {
  'Apache 2.0': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  'MIT':        'bg-sky-500/10     text-sky-400     border-sky-500/20',
  'Coqui CPML (non-commercial)': 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  'Proprietary (API)': 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  'LGPL':       'bg-slate-500/10   text-slate-400   border-slate-500/20',
};

export default function Voices() {
  const [engines, setEngines]           = useState([]);
  const [voices, setVoices]             = useState([]);
  const [loadingEngines, setLoadingEngines] = useState(true);
  const [loadingVoices, setLoadingVoices]   = useState(true);
  const [error, setError]               = useState(null);
  const [playingVoice, setPlayingVoice] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(null);
  const audioRef = useRef(null);

  const fetchAll = async () => {
    setLoadingEngines(true);
    setLoadingVoices(true);
    setError(null);
    try {
      const [eRes, vRes] = await Promise.all([
        fetch(`${API}/engines`),
        fetch(`${API}/voices`),
      ]);
      if (!eRes.ok) throw new Error('Failed to load engines');
      if (!vRes.ok) throw new Error('Failed to load voices');
      setEngines(await eRes.json());
      setVoices(await vRes.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingEngines(false);
      setLoadingVoices(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);

  const playPreview = async (voiceId) => {
    if (playingVoice === voiceId) {
      audioRef.current?.pause();
      setPlayingVoice(null);
      return;
    }
    setLoadingPreview(voiceId);
    try {
      const url = `${API}/preview?voice=${encodeURIComponent(voiceId)}`;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = url;
        audioRef.current.onended = () => setPlayingVoice(null);
        await audioRef.current.play();
        setPlayingVoice(voiceId);
      }
    } catch (e) {
      console.error('Preview error:', e);
    } finally {
      setLoadingPreview(null);
    }
  };

  // Group voices by engine
  const voicesByEngine = voices.reduce((acc, v) => {
    (acc[v.engine_name] = acc[v.engine_name] || []).push(v);
    return acc;
  }, {});

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col gap-8 pb-32">
      <audio ref={audioRef} />

      <header className="mb-4">
        <h1 className="text-display-lg text-4xl lg:text-5xl font-extrabold tracking-tight mb-2">
          Voice <span className="text-gradient-primary">Arsenal</span>
        </h1>
        <p className="text-on-surface-variant font-medium text-lg">
          All 5 TTS engines with live status &amp; audio demos.
        </p>
      </header>

      {/* Error banner */}
      {error && (
        <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400">
          <AlertCircle size={18} />
          <span className="text-sm font-medium">{error} — is the backend running?</span>
          <button onClick={fetchAll} className="ml-auto flex items-center gap-1 text-xs underline hover:no-underline">
            <RefreshCw size={12} /> Retry
          </button>
        </div>
      )}

      {/* Engines Grid */}
      <section>
        <h2 className="text-xl font-bold text-on-surface mb-4 flex items-center gap-2">
          <ShieldCheck className="text-secondary" /> Connected TTS Engines
          <button onClick={fetchAll} className="ml-auto text-on-surface-variant hover:text-primary transition-colors">
            <RefreshCw size={16} />
          </button>
        </h2>
        {loadingEngines ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="glass-panel p-5 rounded-2xl animate-pulse">
                <div className="h-5 w-32 bg-surface-container-highest rounded mb-2" />
                <div className="h-4 w-48 bg-surface-container-highest rounded" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {engines.map(engine => (
              <div key={engine.name} className="glass-panel p-5 rounded-2xl">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <h3 className="font-bold text-lg text-on-surface flex items-center gap-2">
                      {engine.display_name}
                      {engine.engine_type === 'api' && <Star size={13} className="text-tertiary" fill="currentColor" />}
                    </h3>
                    <p className="text-xs text-on-surface-variant mt-0.5">{engine.engine_type.toUpperCase()}</p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${ENGINE_COLORS[engine.name] || 'text-secondary bg-secondary/10 border-secondary/20'}`}>
                      {engine.status}
                    </span>
                    <span className={`px-2 py-0.5 rounded text-xs font-semibold border ${LICENSE_BADGES[engine.license] || 'bg-surface-container text-on-surface-variant border-outline-variant/20'}`}>
                      {engine.license}
                    </span>
                  </div>
                </div>
                <p className="text-sm text-on-surface-variant leading-relaxed">{engine.description}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Voices by Engine */}
      <section className="mt-4">
        <h2 className="text-xl font-bold text-on-surface mb-4 flex items-center gap-2">
          <Mic2 className="text-primary" /> Installed Voices
          {loadingVoices && <Loader size={16} className="animate-spin text-on-surface-variant ml-1" />}
        </h2>

        {loadingVoices ? (
          <div className="glass-panel rounded-2xl p-4 animate-pulse space-y-3">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-12 bg-surface-container-highest rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-6">
            {Object.entries(voicesByEngine).map(([engineName, engineVoices]) => (
              <div key={engineName}>
                <h3 className={`text-sm font-bold uppercase tracking-widest mb-3 ${ENGINE_COLORS[engineName]?.split(' ')[0] || 'text-on-surface-variant'}`}>
                  {engineName}
                </h3>
                <div className="glass-panel rounded-2xl overflow-hidden divide-y divide-outline-variant/10">
                  {engineVoices.map(voice => (
                    <div key={voice.voice_id}
                      className="p-4 hover:bg-surface-bright/30 transition-colors flex items-center gap-4">
                      {/* Avatar */}
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center border text-xs font-bold ${ENGINE_COLORS[engineName] || 'bg-surface-container-highest border-outline-variant/20 text-on-surface-variant'}`}>
                        {voice.name[0]}
                      </div>
                      {/* Info */}
                      <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-3 items-center">
                        <div className="font-bold text-on-surface">{voice.name}</div>
                        <div className="text-sm text-on-surface-variant hidden md:block">{voice.gender}</div>
                        <div className="text-sm text-on-surface-variant truncate">{voice.tone}</div>
                        <div className="text-xs font-semibold uppercase tracking-wider px-2 py-1 rounded bg-surface-container text-secondary text-center w-max justify-self-end">
                          {voice.language.toUpperCase()}
                        </div>
                      </div>
                      {/* Play button */}
                      <button
                        onClick={() => playPreview(voice.voice_id)}
                        title={`Preview ${voice.name}`}
                        className="w-9 h-9 rounded-full flex items-center justify-center border border-outline-variant/20 hover:border-primary/40 hover:bg-primary/10 transition-all group flex-shrink-0"
                      >
                        {loadingPreview === voice.voice_id
                          ? <Loader size={15} className="animate-spin text-primary" />
                          : playingVoice === voice.voice_id
                            ? <Square size={13} className="text-primary fill-primary" />
                            : <Play size={13} className="text-on-surface-variant group-hover:text-primary transition-colors ml-0.5" />
                        }
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            {voices.length === 0 && !error && (
              <div className="glass-panel rounded-2xl p-10 text-center">
                <Mic2 size={32} className="text-on-surface-variant mx-auto mb-3" />
                <p className="text-on-surface-variant">No voices found. Run <code className="text-primary">python init_db.py</code> to seed the database.</p>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
