import React, { useState } from 'react';
import Sidebar from './components/Sidebar';
import StoryEditor from './components/StoryEditor';
import CharacterPanel from './components/CharacterPanel';
import AudioPlayer from './components/AudioPlayer';
import Library from './components/Library';
import Voices from './components/Voices';
import Settings from './components/Settings';
import { AudiobookProvider } from './context/AudiobookContext';
import { Menu, X } from 'lucide-react';

function AppContent() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState('home');

  return (
    <div className="flex flex-col lg:flex-row h-screen w-screen overflow-hidden bg-background">
      {/* Background Ambient Glows */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-primary opacity-5 blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-secondary opacity-5 blur-[120px] pointer-events-none z-0"></div>

      {/* Mobile Top Nav */}
      <div className="lg:hidden flex items-center justify-between p-4 border-b border-outline-variant/10 bg-surface-container-low/80 backdrop-blur-xl z-30">
        <span className="font-display font-bold text-lg">Sonic<span className="text-primary font-normal">Lens</span></span>
        <button className="text-on-surface" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}>
          {mobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* Sidebar - Hidden on mobile unless menu toggled */}
      <div className={`${mobileMenuOpen ? 'block' : 'hidden'} lg:block absolute lg:relative top-16 lg:top-0 w-full lg:w-max h-[calc(100vh-64px)] lg:h-full z-40 bg-surface-container-low/95 lg:bg-transparent`}>
        <Sidebar closeMenu={() => setMobileMenuOpen(false)} currentPage={currentPage} setCurrentPage={setCurrentPage} />
      </div>
      
      <main className="flex-1 flex flex-col lg:flex-row h-full overflow-hidden relative z-10">
        {currentPage === 'home' && (
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden pb-32 lg:pb-0">
            {/* Editor Area */}
            <div className="flex-1 overflow-y-auto p-4 lg:p-12 pb-32 lg:pb-32">
              <header className="mb-8 lg:mb-12">
                <h1 className="text-display-md lg:text-display-lg text-3xl lg:text-5xl font-extrabold tracking-tight mb-2">Narrative <span className="text-gradient-primary">Studio</span></h1>
                <p className="text-on-surface-variant font-medium text-sm lg:text-lg">Turn text into dynamic, multi-character audiobooks.</p>
              </header>
              <StoryEditor />
            </div>

            {/* Character Control Panel */}
            <div className="w-full lg:w-[380px] border-t lg:border-t-0 lg:border-l border-outline-variant/10 bg-surface-container-low/80 backdrop-blur-sm overflow-y-auto pb-40 lg:pb-32 min-h-[400px]">
               <CharacterPanel />
            </div>
          </div>
        )}

        {currentPage === 'library' && (
          <div className="flex-1 overflow-y-auto p-4 lg:p-12 pb-32 lg:pb-32">
            <Library />
          </div>
        )}

        {currentPage === 'voices' && (
          <div className="flex-1 overflow-y-auto p-4 lg:p-12 pb-32 lg:pb-32">
            <Voices />
          </div>
        )}

        {currentPage === 'settings' && (
          <div className="flex-1 overflow-y-auto p-4 lg:p-12 pb-32 lg:pb-32">
            <Settings />
          </div>
        )}
      </main>

      {/* Fixed Sticky Player at Bottom */}
      <AudioPlayer />
    </div>
  );
}

function App() {
  return (
    <AudiobookProvider>
      <AppContent />
    </AudiobookProvider>
  );
}

export default App;