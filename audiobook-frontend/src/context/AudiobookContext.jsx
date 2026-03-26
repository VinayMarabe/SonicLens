import React, { createContext, useContext, useState, useEffect } from 'react';

const AudiobookContext = createContext(null);

export const useAudiobook = () => useContext(AudiobookContext);

export const AudiobookProvider = ({ children }) => {
  const [text, setText] = useState('');
  const [fileId, setFileId] = useState(null);
  const [characters, setCharacters] = useState([]);
  
  // Playlist / Library State
  const [library, setLibrary] = useState([]);
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [libraryError, setLibraryError] = useState(null);
  
  const [title, setTitle] = useState('');
  const [activeTitle, setActiveTitle] = useState('');
  const [jobId, setJobId] = useState(null);
  const [jobStatus, setJobStatus] = useState('idle');
  const [progress, setProgress] = useState(0);
  const [audioUrl, setAudioUrl] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [errorMessage, setErrorMessage] = useState(null);

  const API_URL = 'http://localhost:8000/api/v1';

  const updateCharacterVoice = (name, voice) => {
    setCharacters(prev => prev.map(c => c.name === name ? { ...c, voice } : c));
  };
  
  const updateCharacterEmotion = (name, emotion) => {
    setCharacters(prev => prev.map(c => c.name === name ? { ...c, emotion } : c));
  };

  const uploadFile = async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    
    try {
      const res = await fetch(`${API_URL}/upload`, {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Upload failed");
      setFileId(data.file_id);
    } catch (e) {
      alert(e.message);
    }
  };

  const detectSpeakers = async () => {
    try {
      const payload = text ? { text } : { file_id: fileId };
      const res = await fetch(`${API_URL}/detect-speakers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Detection failed");
      
      const newChars = data.speakers.map((spk, idx) => ({
        id: idx + 1,
        name: spk,
        voice: spk === 'Narrator' ? 'kokoro:af_bella' : 'kokoro:am_michael',
        emotion: 'Neutral',
        isAI: true
      }));
      setCharacters(newChars);
    } catch (e) {
      alert(e.message);
    }
  };

  const playPreview = (voice, text) => {
    setPreviewUrl(`${API_URL}/preview?voice=${encodeURIComponent(voice)}&text=${encodeURIComponent(text)}`);
    setAudioUrl(null); // Clear main audio if previewing
  };

  const playAudiobook = (bookTitle, url, bookId = null) => {
    setActiveTitle(bookTitle);
    setAudioUrl(`${API_URL.replace('/api/v1', '')}${url}`);
    setPreviewUrl(null);
    setJobStatus('completed');
    if (bookId) setJobId(bookId);
  };

  const closePlayer = () => {
    setAudioUrl(null);
    setPreviewUrl(null);
    setJobStatus('idle');
    setJobId(null);
    setActiveTitle('');
  };

  const fetchLibrary = async () => {
    setLibraryLoading(true);
    setLibraryError(null);
    try {
      const res = await fetch(`${API_URL}/library`);
      if (!res.ok) throw new Error('Failed to load library');
      const data = await res.json();
      setLibrary(data.audiobooks || []);
    } catch (e) {
      setLibraryError(e.message);
    } finally {
      setLibraryLoading(false);
    }
  };

  // Edit audiobook title in library
  const editAudiobookTitle = async (id, newTitle) => {
    try {
      const res = await fetch(`${API_URL}/library/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle }),
      });
      if (!res.ok) throw new Error('Failed to edit title');
      // Refresh library after edit
      fetchLibrary();
    } catch (e) {
      alert('Edit failed: ' + e.message);
    }
  };

  useEffect(() => {
    fetchLibrary();
  }, []);

  const playNext = () => {
    if (!library.length || !jobId) return;
    const currentIndex = library.findIndex(b => b.id === jobId);
    if (currentIndex >= 0 && currentIndex < library.length - 1) {
      const nextBook = library[currentIndex + 1];
      if (nextBook.status === 'completed' && nextBook.download_url) {
        playAudiobook(nextBook.title, nextBook.download_url, nextBook.id);
      }
    }
  };

  const playPrevious = () => {
    if (!library.length || !jobId) return;
    const currentIndex = library.findIndex(b => b.id === jobId);
    if (currentIndex > 0) {
      const prevBook = library[currentIndex - 1];
      if (prevBook.status === 'completed' && prevBook.download_url) {
        playAudiobook(prevBook.title, prevBook.download_url, prevBook.id);
      }
    }
  };

  const generateAudio = async () => {
    setJobStatus('queued');
    setProgress(0);
    setAudioUrl(null);
    setErrorMessage(null);

    const characterMap = {};
    characters.forEach(c => {
      characterMap[c.name] = { voice: c.voice, emotion: c.emotion };
    });

    const finalTitle = title.trim() || `Audiobook ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
    setActiveTitle(finalTitle);

    const payload = {
      text: text || undefined,
      file_id: fileId || undefined,
      voice: "kokoro:af_bella",
      speed: 1.0,
      title: finalTitle,
      character_map: Object.keys(characterMap).length > 0 ? characterMap : null
    };

    try {
      const res = await fetch(`${API_URL}/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Generate failed");
      
      setJobId(data.job_id);
    } catch (e) {
      setJobStatus('error');
      setErrorMessage(e.message);
    }
  };

  useEffect(() => {
    let interval;
    if (jobId && ['queued', 'processing'].includes(jobStatus)) {
      interval = setInterval(async () => {
        try {
          const res = await fetch(`${API_URL}/status/${jobId}`);
          if (res.ok) {
            const data = await res.json();
            setJobStatus(data.status);
            setProgress(data.progress_percent);
            if (data.status === 'completed') {
              setAudioUrl(`${API_URL}/download/${jobId}`);
              clearInterval(interval);
            } else if (data.status === 'error') {
              setErrorMessage(data.error_message);
              clearInterval(interval);
            }
          }
        } catch (e) {
          console.error("Status check failed", e);
        }
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [jobId, jobStatus]);

  return (
    <AudiobookContext.Provider value={{
      text, setText, fileId, uploadFile,
      characters, updateCharacterVoice, updateCharacterEmotion, detectSpeakers,
      jobId, jobStatus, progress, audioUrl, previewUrl, playPreview, errorMessage, generateAudio,
      title, setTitle, activeTitle, playAudiobook, closePlayer,
      library, libraryLoading, libraryError, fetchLibrary, playNext, playPrevious, editAudiobookTitle
    }}>
      {children}
    </AudiobookContext.Provider>
  );
};
