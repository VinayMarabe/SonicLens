import React from 'react';
import { Home, Library, Mic2, Settings, Headphones, X } from 'lucide-react';

const Sidebar = ({ closeMenu, currentPage = 'home', setCurrentPage }) => {
  return (
    <aside className="w-full lg:w-20 xl:w-64 border-r border-outline-variant/10 bg-surface-container-low/80 backdrop-blur-xl flex flex-col items-center xl:items-start py-8 z-50 h-full relative">
      {/* Mobile Close Button */}
      {closeMenu && (
        <button onClick={closeMenu} className="absolute top-4 right-4 lg:hidden text-on-surface">
          <X />
        </button>
      )}

      {/* Brand */}
      <div className="flex items-center gap-3 px-6 mb-12 w-full justify-center xl:justify-start">
        <div className="min-w-10 w-10 h-10 flex-shrink-0 rounded-xl bg-gradient-to-br from-primary to-primary-container flex items-center justify-center glow-purple">
          <Headphones className="text-surface-dim w-5 h-5" />
        </div>
        <span className="font-display font-bold text-xl tracking-tight hidden xl:block text-on-surface">Sonic<span className="text-primary font-normal">Lens</span></span>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 w-full px-4 space-y-2 mt-4 lg:mt-0">
        <NavItem icon={<Home />} label="Home" active={currentPage === 'home'} onClick={() => { setCurrentPage('home'); closeMenu && closeMenu(); }} />
        <NavItem icon={<Library />} label="Library" active={currentPage === 'library'} onClick={() => { setCurrentPage('library'); closeMenu && closeMenu(); }} />
        <NavItem icon={<Mic2 />} label="Voices" active={currentPage === 'voices'} onClick={() => { setCurrentPage('voices'); closeMenu && closeMenu(); }} />
        <NavItem icon={<Settings />} label="Settings" active={currentPage === 'settings'} onClick={() => { setCurrentPage('settings'); closeMenu && closeMenu(); }} />
      </nav>
    </aside>
  );
};

const NavItem = ({ icon, label, active = false, onClick }) => {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-center xl:justify-start gap-4 px-3 py-3 xl:px-4 rounded-xl transition-all duration-300 ${
        active 
          ? 'bg-surface-bright/50 text-primary border border-primary/20 glow-purple shadow-sm' 
          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high/50 border border-transparent'
      }`}
    >
      <div className={`${active ? 'text-primary' : 'text-on-surface-variant'}`}>
        {React.cloneElement(icon, { size: 22 })}
      </div>
      <span className={`font-medium text-sm hidden xl:block ${active ? 'text-on-surface' : ''}`}>{label}</span>
    </button>
  );
};

export default Sidebar;
