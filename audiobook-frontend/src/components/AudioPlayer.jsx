import React, { useRef, useEffect, useState } from 'react';
import { Play, Pause, SkipBack, SkipForward, Volume2, Download, Minimize2, Maximize2, X } from 'lucide-react';
import { useAudiobook } from '../context/AudiobookContext';

const AudioPlayer = () => {
  const { jobStatus, progress, audioUrl, previewUrl, errorMessage, jobId, activeTitle, closePlayer, playNext, playPrevious } = useAudiobook();
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(1);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const audioRef = useRef(null);
  
  const isGenerating = jobStatus === 'processing' || jobStatus === 'queued';
  const isCompleted = jobStatus === 'completed' && audioUrl;
  const isPreviewing = !!previewUrl && !audioUrl;
  
  const currentSrc = previewUrl || audioUrl;

  const togglePlay = () => {
    if (audioRef.current) {
      if (isPlaying) audioRef.current.pause();
      else audioRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  const skipTime = (amount) => {
    if (audioRef.current) {
      audioRef.current.currentTime += amount;
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };



  const formatTime = (time) => {
    if (isNaN(time)) return '00:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (currentSrc && audioRef.current) {
      audioRef.current.src = currentSrc;
      audioRef.current.play().then(() => setIsPlaying(true)).catch(e => console.log('Autoplay prevented', e));
      audioRef.current.onended = () => setIsPlaying(false);
    }
  }, [currentSrc]);

  // Conditionally render only if active
  if (!currentSrc && !isGenerating && !errorMessage) return null;

  if (isMinimized) {
    return (
      <div className="absolute bottom-4 right-4 h-16 glass-floating z-50 rounded-2xl px-4 flex items-center gap-4 shadow-2xl transition-all duration-300 animate-in fade-in slide-in-from-bottom-4">
        <audio ref={audioRef} onTimeUpdate={handleTimeUpdate} onLoadedMetadata={handleLoadedMetadata} />
        <button onClick={togglePlay} disabled={!currentSrc} className="w-10 h-10 rounded-full bg-primary text-surface-dim flex items-center justify-center hover:scale-105 transition-transform">
          {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" className="ml-1" />}
        </button>
        <div className="flex-1 min-w-[120px] max-w-[200px]">
          <h4 className="font-bold text-on-surface text-sm line-clamp-1">{activeTitle || (jobId ? `Job: ${jobId.slice(0, 5)}...` : 'Audio')}</h4>
        </div>
        <button onClick={() => setIsMinimized(false)} className="text-on-surface-variant hover:text-on-surface p-2" title="Maximize">
          <Maximize2 size={18} />
        </button>
        <button onClick={closePlayer} className="text-on-surface-variant hover:text-error p-2" title="Close">
          <X size={18} />
        </button>
      </div>
    );
  }

  return (
    <div className="absolute bottom-0 left-0 right-0 h-28 lg:h-24 glass-floating z-50 border-t border-outline-variant/20 px-6 flex items-center justify-between shadow-2xl transition-all duration-300 transform translate-y-0">
      <audio 
        ref={audioRef} 
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleLoadedMetadata}
      />

      {/* Current Track Info */}
      <div className="flex items-center gap-4 w-[250px] lg:w-[300px]">
        <div className={`w-12 h-12 lg:w-14 lg:h-14 rounded-xl flex-shrink-0 flex items-center justify-center relative overflow-hidden group border transition-all ${isGenerating ? 'border-secondary/50 bg-secondary/10' : 'bg-gradient-to-br from-surface-container to-surface-container-lowest border-outline-variant/20'}`}>
           <div className={`w-3 h-3 rounded-full ${isPlaying || isGenerating ? 'bg-secondary glow-cyan animate-pulse' : 'bg-on-surface-variant'}`}></div>
        </div>
        <div className="overflow-hidden">
          <h4 className="font-bold text-on-surface line-clamp-1">
            {isPreviewing ? 'Voice Preview' : activeTitle || (jobId ? `Job: ${jobId.slice(0, 5)}...` : 'Rendering')}
          </h4>
          <p className={`text-sm flex items-center gap-2 ${errorMessage ? 'text-error' : 'text-on-surface-variant'}`}>
             <span className={`w-1.5 h-1.5 rounded-full inline-block ${errorMessage ? 'bg-error' : isGenerating ? 'bg-secondary glow-cyan' : (isPreviewing || isCompleted) ? 'bg-primary glow-purple' : 'bg-primary'}`}></span>
             {errorMessage ? 'Failed' : isGenerating ? 'Rendering AI Audio...' : isPreviewing ? 'Playing snippet' : 'Playback Ready'}
          </p>
        </div>
      </div>

      {/* Main Controls & Progress */}
      <div className="flex-1 max-w-2xl px-4 lg:px-8 flex flex-col items-center gap-2">
        <div className="flex items-center gap-4 lg:gap-6">
          <button onClick={playPrevious} className="text-on-surface-variant hover:text-on-surface transition-colors" title="Previous Audiobook">
            <SkipBack size={20} />
          </button>
          
          <button 
            onClick={togglePlay}
            disabled={!currentSrc}
            className="w-10 h-10 lg:w-12 lg:h-12 rounded-full bg-on-surface text-surface-dim flex items-center justify-center hover:scale-105 transition-transform shadow-lg shadow-white/5 disabled:opacity-50 disabled:scale-100 disabled:cursor-not-allowed"
          >
            {isPlaying ? <Pause size={24} fill="currentColor" /> : <Play size={24} fill="currentColor" className="ml-1" />}
          </button>
          
          <button onClick={playNext} className="text-on-surface-variant hover:text-on-surface transition-colors" title="Next Audiobook">
            <SkipForward size={20} />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full flex items-center gap-2 lg:gap-4 text-xs font-medium text-on-surface-variant">
          <span className="hidden lg:inline w-10 text-right">{isGenerating ? `${progress}%` : formatTime(currentTime)}</span>
          
          <div className="flex-1 flex items-center">
            {isGenerating ? (
              <div className="w-full h-1.5 rounded-full bg-surface-container-highest relative overflow-hidden">
                <div className="absolute top-0 left-0 bottom-0 bg-secondary/20 transition-all duration-300" style={{ width: `${progress}%` }}></div>
                <div className="absolute top-0 left-0 bottom-0 rounded-full bg-gradient-to-r from-primary to-secondary transition-all animate-pulse" style={{ width: `${progress}%` }}></div>
              </div>
            ) : (
              <input
                type="range"
                min="0"
                max={duration || 100}
                step="0.1"
                value={currentTime}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  setCurrentTime(val);
                  if (audioRef.current) audioRef.current.currentTime = val;
                }}
                className="w-full h-1.5 rounded-full appearance-none bg-surface-container-highest cursor-pointer accent-primary outline-none"
              />
            )}
          </div>
          
          <span className="hidden lg:inline w-10">{isGenerating ? 'Wait' : formatTime(duration)}</span>
        </div>
      </div>

      {/* Utility Controls */}
      <div className="flex items-center justify-end gap-4 lg:gap-6 w-[150px] lg:w-[300px]">
        <div className="hidden xl:flex items-center gap-2 group">
          <Volume2 size={20} className="text-on-surface-variant" />
          <input 
            type="range" 
            min="0" max="1" step="0.05" 
            value={volume} 
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-24 accent-secondary bg-surface-container-highest cursor-pointer h-1 rounded-full outline-none"
          />
        </div>
        
        <div className="h-8 w-px bg-outline-variant/20 mx-2 hidden lg:block"></div>
        
        {isCompleted && !isPreviewing && (
          <a href={audioUrl} download={`audiobook_${jobId}.wav`} className="flex items-center gap-2 btn-glass py-1.5 lg:py-2 px-3 lg:px-4 border-primary/30 text-primary hover:bg-primary/10">
            <Download size={16} />
            <span className="text-sm font-semibold hidden xl:block">Export</span>
          </a>
        )}
        
        <div className="flex items-center gap-1 ml-2">
          <button onClick={() => setIsMinimized(true)} className="p-2 text-on-surface-variant hover:text-on-surface transition-colors rounded-lg hover:bg-surface-container-highest" title="Minimize Player">
            <Minimize2 size={18} />
          </button>
          <button onClick={closePlayer} className="p-2 text-on-surface-variant hover:text-error transition-colors rounded-lg hover:bg-error/10" title="Close Player">
            <X size={18} />
          </button>
        </div>
      </div>
      
    </div>
  );
};

export default AudioPlayer;
