import React, { useRef } from 'react';
import { Wand2, PlayCircle, SplitSquareVertical, Upload, FileText } from 'lucide-react';
import { useAudiobook } from '../context/AudiobookContext';

const StoryEditor = () => {
  const { text, setText, uploadFile, fileId, detectSpeakers, generateAudio, title, setTitle } = useAudiobook();
  const fileInputRef = useRef(null);

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      uploadFile(file);
      setText(`[Uploaded File: ${file.name}] Processing in backend...`);
    }
  };

  return (
    <div className="w-full max-w-4xl flex flex-col gap-6">
      
      {/* Title Input */}
      <div className="glass-panel p-4 rounded-2xl flex items-center gap-4 focus-within:ring-1 focus-within:ring-primary/50 transition-all">
        <label htmlFor="title-input" className="text-sm font-semibold text-primary uppercase tracking-widest px-2 shrink-0">
          Book Title
        </label>
        <input 
          id="title-input"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Enter a title for your audiobook (optional)"
          className="w-full bg-transparent border-none outline-none text-on-surface text-lg placeholder:text-on-surface-variant/40"
        />
      </div>

      <div className="glass-panel p-4 lg:p-6 rounded-2xl relative group focus-within:ring-1 focus-within:ring-secondary/50 focus-within:glow-cyan transition-all duration-300">
        
        <div className="absolute top-4 right-4 lg:top-6 lg:right-6 flex gap-2 opacity-100 lg:opacity-50 lg:group-hover:opacity-100 transition-opacity z-10">
          <input type="file" ref={fileInputRef} className="hidden" accept=".txt,.pdf" onChange={handleFileUpload} />
          <button onClick={() => fileInputRef.current?.click()} className="p-2 rounded-lg bg-surface-bright/50 hover:bg-primary/20 hover:text-primary text-on-surface-variant transition-colors" title="Upload Document">
            <Upload size={18} />
          </button>
          <button className="p-2 rounded-lg bg-surface-bright/50 hover:bg-primary/20 hover:text-primary text-on-surface-variant transition-colors" title="Format Text">
            <SplitSquareVertical size={18} />
          </button>
        </div>
        
        <label htmlFor="story-input" className="block text-xs lg:text-sm font-semibold text-primary uppercase tracking-widest mb-4">
          Story Manuscript
        </label>
        
        <textarea
          id="story-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Paste your story or upload a PDF/TXT. The AI will analyze characters automatically."
          className="w-full h-[300px] lg:h-[400px] bg-transparent border-none outline-none resize-none text-on-surface text-base lg:text-lg leading-relaxed placeholder:text-on-surface-variant/40"
          disabled={!!fileId}
        ></textarea>
        {fileId && (
          <div className="absolute bottom-4 left-4 flex items-center gap-2 p-2 bg-primary/10 rounded-lg text-primary text-sm font-medium border border-primary/20">
            <FileText size={16} /> Attached Document ID: {fileId.slice(0, 8)}...
            <button onClick={() => {setText(''); window.location.reload();}} className="ml-2 underline text-xs">Clear</button>
          </div>
        )}
      </div>

      <div className="flex flex-wrap gap-4 items-center justify-end">
        <span className="text-sm font-medium text-on-surface-variant bg-surface-container px-4 py-2 rounded-full border border-outline-variant/15 hidden lg:block">
          {text.length} characters
        </span>
        <button onClick={detectSpeakers} className="btn-glass flex items-center gap-2 group text-sm lg:text-base flex-1 lg:flex-none justify-center">
          <Wand2 size={18} className="text-secondary group-hover:text-primary transition-colors" />
          Detect Cast
        </button>
        <button onClick={generateAudio} disabled={!text && !fileId} className="btn-primary flex items-center gap-2 text-sm lg:text-base flex-1 lg:flex-none justify-center disabled:opacity-50">
          <PlayCircle size={20} />
          Render Book
        </button>
      </div>
    </div>
  );
}

export default StoryEditor;
