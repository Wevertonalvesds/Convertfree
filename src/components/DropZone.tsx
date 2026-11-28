import React, { useRef, useState, useEffect } from 'react';
import { UploadCloud, FileImage, Film, Music, FileText, Sparkles, Plus } from 'lucide-react';
import { FileCategory } from '../types/converter.ts';

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void;
  onSelectCategoryFilter?: (cat: FileCategory | 'all') => void;
  activeCategoryFilter: FileCategory | 'all';
}

export const DropZone: React.FC<DropZoneProps> = ({
  onFilesSelected,
  onSelectCategoryFilter,
  activeCategoryFilter,
}) => {
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Global paste listener (Ctrl+V)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (!e.clipboardData) return;
      const items = Array.from(e.clipboardData.items);
      const files: File[] = [];

      for (const item of items) {
        if (item.kind === 'file') {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }

      if (files.length > 0) {
        onFilesSelected(files);
      }
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [onFilesSelected]);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(Array.from(e.dataTransfer.files));
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(Array.from(e.target.files));
      // reset value so re-selecting same file triggers change
      e.target.value = '';
    }
  };

  // Generate lightweight sample file so users can test immediately
  const handleLoadSample = (type: 'image' | 'data' | 'audio') => {
    if (type === 'image') {
      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 400;
      const ctx = canvas.getContext('2d')!;
      
      // Draw colorful test card
      const grad = ctx.createLinearGradient(0, 0, 600, 400);
      grad.addColorStop(0, '#4f46e5');
      grad.addColorStop(0.5, '#7c3aed');
      grad.addColorStop(1, '#db2777');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 600, 400);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 36px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Convertfree Demo', 300, 190);
      ctx.font = '18px sans-serif';
      ctx.fillText('Exemplo de Imagem para Teste (600x400)', 300, 230);

      canvas.toBlob((blob) => {
        if (blob) {
          const sampleFile = new File([blob], 'exemplo_card_demo.png', { type: 'image/png' });
          onFilesSelected([sampleFile]);
        }
      }, 'image/png');
    } else if (type === 'data') {
      const csvContent = `id,produto,categoria,preco_brl,estoque,ativo
1,MacBook Pro 16",Eletrônicos,18499.00,14,true
2,Fone Sony WH-1000XM5,Áudio,2199.90,32,true
3,Monitor Dell UltraSharp 27",Periféricos,3450.00,9,true
4,Teclado Mecânico Keychron K2,Acessórios,680.00,45,true
5,Câmera Sony A7 IV,Fotografia,14200.00,5,false`;
      const sampleFile = new File([csvContent], 'tabela_produtos_estoque.csv', { type: 'text/csv' });
      onFilesSelected([sampleFile]);
    } else if (type === 'audio') {
      // Synthesize a brief 2-second pleasing melody WAV file
      const sampleRate = 44100;
      const duration = 2.0;
      const numSamples = sampleRate * duration;
      const buffer = new ArrayBuffer(44 + numSamples * 2);
      const view = new DataView(buffer);

      // Write WAV header
      const writeStr = (offset: number, s: string) => {
        for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
      };
      writeStr(0, 'RIFF');
      view.setUint32(4, 36 + numSamples * 2, true);
      writeStr(8, 'WAVE');
      writeStr(12, 'fmt ');
      view.setUint32(16, 16, true);
      view.setUint16(20, 1, true); // PCM
      view.setUint16(22, 1, true); // Mono
      view.setUint32(24, sampleRate, true);
      view.setUint32(28, sampleRate * 2, true);
      view.setUint16(32, 2, true);
      view.setUint16(34, 16, true);
      writeStr(36, 'data');
      view.setUint32(40, numSamples * 2, true);

      // Chime frequencies (C5, E5, G5, C6)
      for (let i = 0; i < numSamples; i++) {
        const t = i / sampleRate;
        let freq = 523.25; // C5
        if (t > 0.5) freq = 659.25; // E5
        if (t > 1.0) freq = 783.99; // G5
        if (t > 1.5) freq = 1046.50; // C6

        const envelope = Math.max(0, 1 - (t % 0.5) * 1.8);
        const sample = Math.sin(2 * Math.PI * freq * t) * envelope * 0.4;
        const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        view.setInt16(44 + i * 2, intSample, true);
      }

      const sampleFile = new File([buffer], 'audio_melodia_sintetizada.wav', { type: 'audio/wav' });
      onFilesSelected([sampleFile]);
    }
  };

  return (
    <div className="w-full">
      {/* Category selector pills / segmented controls */}
      {onSelectCategoryFilter && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-1.5 p-1 bg-slate-200/70 dark:bg-slate-800/80 rounded-xl text-xs font-medium">
            <button
              onClick={() => onSelectCategoryFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeCategoryFilter === 'all'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Todos os Arquivos
            </button>
            <button
              onClick={() => onSelectCategoryFilter('image')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeCategoryFilter === 'image'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileImage className="w-3.5 h-3.5" />
              <span>Fotos & Imagens</span>
            </button>
            <button
              onClick={() => onSelectCategoryFilter('video')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeCategoryFilter === 'video'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5" />
              <span>Vídeos</span>
            </button>
            <button
              onClick={() => onSelectCategoryFilter('audio')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeCategoryFilter === 'audio'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>Áudios</span>
            </button>
            <button
              onClick={() => onSelectCategoryFilter('document')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeCategoryFilter === 'document'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Documentos</span>
            </button>
          </div>

          {/* Quick Demo Test Buttons */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 hidden lg:inline">Sem arquivo em mãos?</span>
            <button
              onClick={() => handleLoadSample('image')}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors"
            >
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Testar Foto</span>
            </button>
            <button
              onClick={() => handleLoadSample('data')}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors"
            >
              <Sparkles className="w-3 h-3 text-emerald-500" />
              <span>Testar CSV</span>
            </button>
            <button
              onClick={() => handleLoadSample('audio')}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-md transition-colors"
            >
              <Sparkles className="w-3 h-3 text-indigo-500" />
              <span>Testar Áudio</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Drag & Drop Zone */}
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative group cursor-pointer rounded-2xl border-2 border-dashed transition-all p-8 sm:p-12 text-center bg-white dark:bg-slate-900/60 shadow-xs ${
          isDragOver
            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/20 scale-[1.008]'
            : 'border-slate-300 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileInputChange}
          className="hidden"
          accept="image/*,video/*,audio/*,.pdf,.txt,.md,.html,.csv,.json,.xml,.rtf"
        />

        <div className="flex flex-col items-center justify-center max-w-lg mx-auto">
          <div className="w-16 h-16 mb-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
            <UploadCloud className="w-8 h-8 stroke-[1.8]" />
          </div>

          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight mb-2">
            Arraste seus arquivos para cá
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 max-w-md">
            Ou clique para procurar do computador. Suporta fotos, vídeos, faixas de áudio e documentos. Você também pode colar da área de transferência (<kbd className="px-1.5 py-0.5 text-xs bg-slate-100 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700">Ctrl+V</kbd>).
          </p>

          <button
            type="button"
            className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-xl shadow-sm shadow-indigo-600/30 transition-all pointer-events-none group-hover:shadow-md"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Selecionar Arquivos</span>
          </button>

          {/* Clean metadata footer */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400 dark:text-slate-500">
            <span>PNG, JPG, WebP, AVIF</span>
            <span aria-hidden="true">·</span>
            <span>MP4, WebM, GIF</span>
            <span aria-hidden="true">·</span>
            <span>MP3, WAV, OGG</span>
            <span aria-hidden="true">·</span>
            <span>PDF, CSV, JSON, MD</span>
            <span aria-hidden="true">·</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-medium">Conversão 100% no navegador</span>
          </div>
        </div>
      </div>
    </div>
  );
};
