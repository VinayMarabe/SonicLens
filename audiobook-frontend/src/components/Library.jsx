import React, { useState, useEffect, useCallback } from 'react';
import { PlayCircle, Download, Clock, Trash2, RefreshCw, BookOpen, Loader, AlertCircle, Edit } from 'lucide-react';

const API = 'http://localhost:8000/api/v1';

const COVER_GRADIENTS = [
  'from-violet-600 to-indigo-600',
  'from-sky-500 to-cyan-400',
  'from-fuchsia-600 to-pink-500',
  'from-emerald-600 to-teal-400',
  'from-amber-500 to-orange-500',
  'from-rose-600 to-pink-500',
];

const STATUS_STYLES = {
  completed:  'text-emerald-400 bg-emerald-400/10 border-emerald-400/20',
  processing: 'text-amber-400   bg-amber-400/10   border-amber-400/20',
  queued:     'text-sky-400     bg-sky-400/10     border-sky-400/20',
  error:      'text-red-400     bg-red-400/10     border-red-400/20',
};

function formatDate(dateString) {
  if (!dateString) return '—';
  const d = new Date(dateString);
  const now = new Date();
  const diffMs = now - d;
  const diffH = diffMs / 3600000;
  if (diffH < 1) return 'Just now';
  if (diffH < 24) return `${Math.round(diffH)}h ago`;
  if (diffH < 48) return 'Yesterday';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

import { useAudiobook } from '../context/AudiobookContext';

export default function Library() {
  const { library, libraryLoading, libraryError, fetchLibrary, playAudiobook, editAudiobookTitle } = useAudiobook();
  const [deleting, setDeleting] = useState(null);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this audiobook and its audio file?')) return;
    setDeleting(id);
    try {
      await fetch(`${API}/library/${id}`, { method: 'DELETE' });
      fetchLibrary(); // refresh global state
    } catch (e) {
      alert('Delete failed: ' + e.message);
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-8 pb-32">
      <header className="mb-4">
        <h1 className="text-display-lg text-4xl lg:text-5xl font-extrabold tracking-tight mb-2">
          Your <span className="text-gradient-primary">Library</span>
        </h1>
        <p className="text-on-surface-variant font-medium text-lg">
          All generated multi-voice audiobooks, persisted in PostgreSQL.
        </p>
      </header>

      {/* Controls */}
      <div className="flex items-center justify-between gap-4">
        <span className="text-sm text-on-surface-variant">
          {libraryLoading ? '…' : `${library.length} audiobook${library.length !== 1 ? 's' : ''}`}
        </span>
        <button
          onClick={fetchLibrary}
          className="flex items-center gap-2 text-sm text-on-surface-variant hover:text-primary transition-colors"
        >
          <RefreshCw size={14} className={libraryLoading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Error */}
      {libraryError && (
        <div className="flex items-center gap-3 bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-red-400">
          <AlertCircle size={18} />
          <span className="text-sm">{libraryError}</span>
        </div>
      )}

      {/* Loading skeleton */}
      {libraryLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="glass-panel p-5 rounded-2xl animate-pulse">
              <div className="w-full aspect-square rounded-xl bg-surface-container-highest mb-4" />
              <div className="h-5 w-3/4 bg-surface-container-highest rounded mb-2" />
              <div className="h-4 w-1/2 bg-surface-container-highest rounded" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!libraryLoading && !libraryError && library.length === 0 && (
        <div className="glass-panel rounded-2xl p-16 text-center">
          <BookOpen size={48} className="text-on-surface-variant mx-auto mb-4" />
          <h3 className="text-xl font-bold text-on-surface mb-2">Library is empty</h3>
          <p className="text-on-surface-variant">
            Generate your first audiobook from the Story Editor to see it here.
          </p>
        </div>
      )}

      {/* Audiobook cards */}
      {!libraryLoading && library.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {library.map((book, i) => (
            <div key={book.id}
              className="glass-panel p-5 rounded-2xl group cursor-pointer hover:border-primary/30 transition-all flex flex-col h-full hover:-translate-y-1">
              {/* Cover art */}
              <button 
                onClick={(e) => { 
                  e.stopPropagation(); 
                  if (book.status === 'completed' && book.download_url) {
                    playAudiobook(book.title, book.download_url, book.id);
                  }
                }}
                disabled={book.status !== 'completed' || !book.download_url}
                className={`w-full aspect-square rounded-xl mb-4 relative overflow-hidden flex items-center justify-center bg-gradient-to-br ${COVER_GRADIENTS[i % COVER_GRADIENTS.length]} ${book.status === 'completed' ? 'cursor-pointer' : 'opacity-80 cursor-not-allowed'}`}
              >
                <div className="absolute inset-0 bg-surface-dim/10" />
                <PlayCircle size={48}
                  className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg scale-75 group-hover:scale-100 duration-300" />
                <span className="text-4xl font-extrabold text-white/30 select-none absolute z-0 pointer-events-none group-hover:opacity-10 transition-opacity">
                  {book.title[0]?.toUpperCase()}
                </span>
              </button>

              {/* Info */}
              <div className="flex-1 flex flex-col">
                <h3 className="font-bold text-on-surface text-lg leading-tight mb-1 line-clamp-2">
                  {book.title}
                </h3>
                <div className="flex items-center gap-2 mb-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide border ${STATUS_STYLES[book.status] || STATUS_STYLES.queued}`}>
                    {book.status}
                  </span>
                </div>

                {/* Footer */}
                <div className="mt-auto flex items-center justify-between text-xs font-medium text-on-surface-variant pt-4 border-t border-outline-variant/10">
                  <span className="flex items-center gap-1.5">
                    <Clock size={13} /> {formatDate(book.created_at)}
                  </span>
                  <div className="flex items-center gap-1">
                    {/* Download */}
                    {book.download_url && (
                      <a
                        href={`http://localhost:8000${book.download_url}`}
                        download
                        title="Download WAV"
                        className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors"
                        onClick={e => e.stopPropagation()}
                      >
                        <Download size={14} />
                      </a>
                    )}
                    {/* Delete */}
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDelete(book.id); }}
                      title="Delete"
                      className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-red-500/10 hover:text-red-400 transition-colors"
                    >
                      {deleting === book.id
                        ? <Loader size={13} className="animate-spin" />
                        : <Trash2 size={13} />}
                    </button>
{/* Edit Title */}
<button
  onClick={(e) => {
    e.stopPropagation();
    const newTitle = prompt('Enter new title', book.title);
    if (newTitle && newTitle.trim() && newTitle !== book.title) {
      editAudiobookTitle(book.id, newTitle);
    }
  }}
  title="Edit Title"
  className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-primary/10 hover:text-primary transition-colors"
>
  <Edit size={14} />
</button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
