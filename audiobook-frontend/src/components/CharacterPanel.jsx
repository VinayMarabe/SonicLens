import React, { useState, useEffect } from 'react';
import { UserCircle2, Play, Settings2, Sparkles, ChevronDown, Loader, Square } from 'lucide-react';
import { useAudiobook } from '../context/AudiobookContext';

const API = 'http://localhost:8000/api/v1';

// Fallback static voice list if API is unreachable
const FALLBACK_VOICES = [
  { voice_id: 'kokoro:af_bella',   name: 'Bella (Kokoro)' },
  { voice_id: 'kokoro:am_michael', name: 'Michael (Kokoro)' },
  { voice_id: 'kokoro:af_sarah',   name: 'Sarah (Kokoro)' },
  { voice_id: 'bark:v2/en_speaker_1', name: 'Bark Speaker 1' },
  { voice_id: 'bark:v2/en_speaker_9', name: 'Bark Speaker 9 [laugh]' },
  { voice_id: 'chatterbox:default',   name: 'Chatterbox Default' },
  { voice_id: 'chatterbox:excited',   name: 'Chatterbox Excited' },
  { voice_id: 'xtts:default',         name: 'XTTS-v2 Default' },
  { voice_id: 'fish:default',         name: 'Fish Speech (API)' },
];

// Group voices by engine for the dropdown
function groupByEngine(voices) {
  return voices.reduce((acc, v) => {
    const engine = v.engine_name || v.voice_id.split(':')[0];
    (acc[engine] = acc[engine] || []).push(v);
    return acc;
  }, {});
}

const CharacterPanel = () => {
  const { characters, updateCharacterVoice, playPreview } = useAudiobook();
  const [apiVoices, setApiVoices] = useState([]);
  const [loadingVoices, setLoadingVoices] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`${API}/voices`);
        if (res.ok) setApiVoices(await res.json());
      } catch { /* use fallback */ }
      finally { setLoadingVoices(false); }
    })();
  }, []);

  const voiceOptions = apiVoices.length > 0 ? apiVoices : FALLBACK_VOICES;

  return (
    <div className="h-full flex flex-col pt-8 lg:pt-12 px-6">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-display-md text-xl font-bold tracking-tight text-on-surface">Cast &amp; Voices</h2>
          <p className="text-sm text-on-surface-variant mt-1">
            {characters.length > 0
              ? `${characters.length} speaker${characters.length !== 1 ? 's' : ''} detected`
              : 'Detecting speakers...'}
          </p>
        </div>
        <button className="p-2 rounded-full hover:bg-surface-bright/50 text-on-surface-variant transition-colors">
          <Settings2 size={20} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pb-12 pr-2 custom-scrollbar">
        {characters.length === 0 ? (
          <div className="text-center py-10 opacity-50">
            <UserCircle2 size={40} className="mx-auto mb-3" />
            <p className="text-sm">Upload text and click <strong>Detect Cast</strong> first.</p>
          </div>
        ) : (
          characters.map((char) => (
            <CharacterCard
              key={char.name}
              character={char}
              updateVoice={updateCharacterVoice}
              playPreview={playPreview}
              voiceOptions={voiceOptions}
              loadingVoices={loadingVoices}
            />
          ))
        )}

        {characters.length > 0 && (
          <button className="w-full py-4 rounded-2xl border border-dashed border-outline-variant/30 text-on-surface-variant hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-all flex items-center justify-center gap-2 font-medium">
            <Sparkles size={16} />
            Add Custom Speaker
          </button>
        )}
      </div>
    </div>
  );
};

const CharacterCard = ({ character, updateVoice, playPreview, voiceOptions, loadingVoices }) => {
  const [previewing, setPreviewing] = useState(false);
  const grouped = groupByEngine(voiceOptions);

  const handlePreview = async () => {
    setPreviewing(true);
    try {
      playPreview(character.voice, `Hi, I am ${character.name}. This is my voice for this audiobook.`);
    } finally {
      setTimeout(() => setPreviewing(false), 2000);
    }
  };

  return (
    <div className="glass-panel p-4 rounded-2xl group relative overflow-hidden">
      <div className={`absolute -right-4 -top-4 w-16 h-16 rounded-full opacity-10 blur-xl ${character.id % 2 === 0 ? 'bg-secondary' : 'bg-primary'}`} />

      <div className="flex items-center gap-4 mb-4 relative z-10">
        <div className="w-12 h-12 flex-shrink-0 rounded-full bg-surface-container-highest flex items-center justify-center border border-outline-variant/20">
          <span className="text-lg font-bold text-on-surface-variant group-hover:text-primary transition-colors">
            {character.name[0]?.toUpperCase()}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-bold text-on-surface truncate">{character.name}</h3>
          <span className="text-xs font-medium text-secondary/80 uppercase tracking-wider mt-0.5 block">
            {character.emotion || 'Neutral'}
          </span>
        </div>
      </div>

      <div className="space-y-2 relative z-10 w-full">
        {/* Voice dropdown with grouped options */}
        <div className="relative">
          <select
            className="w-full appearance-none bg-surface-dim rounded-xl p-2 px-3 border border-outline-variant/10 text-sm font-medium text-on-surface cursor-pointer hover:border-outline-variant/30 transition-colors focus:outline-none focus:ring-1 focus:ring-secondary/50"
            value={character.voice}
            onChange={(e) => updateVoice(character.name, e.target.value)}
            disabled={loadingVoices}
          >
            {loadingVoices ? (
              <option>Loading voices…</option>
            ) : (
              Object.entries(grouped).map(([engine, voices]) => (
                <optgroup key={engine} label={engine.toUpperCase()}>
                  {voices.map(v => (
                    <option key={v.voice_id} value={v.voice_id}>
                      {v.name}
                    </option>
                  ))}
                </optgroup>
              ))
            )}
          </select>
          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant pointer-events-none" />
        </div>

        {/* Engine badge */}
        <div className="text-xs text-on-surface-variant px-1">
          Engine: <span className="text-secondary font-semibold">{character.voice.split(':')[0]}</span>
        </div>

        {/* Preview button */}
        <button
          onClick={handlePreview}
          disabled={previewing}
          className="w-full flex items-center justify-center gap-2 py-2 rounded-xl bg-surface-container hover:bg-surface-bright text-on-surface text-sm font-medium transition-colors border border-transparent hover:border-outline-variant/20 disabled:opacity-60"
        >
          {previewing
            ? <><Loader size={13} className="animate-spin text-secondary" /> Playing…</>
            : <><Play size={14} className="text-secondary" /> Preview</>
          }
        </button>
      </div>
    </div>
  );
};

export default CharacterPanel;
