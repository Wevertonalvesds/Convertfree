import React from 'react';
import { Moon, Sun } from 'lucide-react';

export type ActiveToolTab = 'converter' | 'youtube' | 'compressor' | 'video-trim' | 'audio-trim' | 'image-editor' | 'merge-pdf';

interface HeaderProps {
  isDark: boolean;
  onToggleTheme: () => void;
  activeTab: ActiveToolTab;
  onSelectTab: (tab: ActiveToolTab) => void;
}

export const Header: React.FC<HeaderProps> = ({
  isDark,
  onToggleTheme,
  activeTab,
  onSelectTab,
}) => {
  return (
    <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single element brand wordmark */}
        <button
          onClick={() => onSelectTab('converter')}
          className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 group text-left cursor-pointer"
        >
          <span className="text-xl font-extrabold text-slate-900 dark:text-white">
            Convert<span className="text-indigo-600 dark:text-indigo-400">free</span>
          </span>
        </button>

        {/* Zone 2: Navigation links strictly conforming to Top Bar Contract */}
        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300">
          <button
            onClick={() => onSelectTab('converter')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'converter' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Conversor
          </button>
          <button
            onClick={() => onSelectTab('youtube')}
            className={`flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'youtube' ? 'text-red-600 dark:text-red-400 font-bold' : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span>YouTube MP4/MP3</span>
          </button>
          <button
            onClick={() => onSelectTab('compressor')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'compressor' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Comprimir
          </button>
          <button
            onClick={() => onSelectTab('video-trim')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'video-trim' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Cortar Vídeo
          </button>
          <button
            onClick={() => onSelectTab('audio-trim')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'audio-trim' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Cortar Áudio
          </button>
          <button
            onClick={() => onSelectTab('image-editor')}
            className={`transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'image-editor' ? 'text-indigo-600 dark:text-indigo-400 font-bold' : 'hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Editor de Fotos
          </button>
        </nav>

        {/* Zone 3: Primary action + Theme toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            onClick={onToggleTheme}
            aria-label="Alternar modo escuro"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            onClick={() => onSelectTab('merge-pdf')}
            className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg shadow-sm shadow-indigo-600/20 transition-colors whitespace-nowrap shrink-0"
          >
            Mesclar PDF
          </button>
        </div>
      </div>
    </header>
  );
};
