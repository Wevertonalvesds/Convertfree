import React, { useState, useRef } from 'react';
import { Minimize2, Download, Loader2, Sparkles, CheckCircle2, ArrowRight, Trash2 } from 'lucide-react';
import { convertImage } from '../utils/imageConverter.ts';
import { convertVideo } from '../utils/videoConverter.ts';
import { convertAudio } from '../utils/audioConverter.ts';
import { createDefaultOptions, detectCategory, downloadAllAsZip, downloadBlob, formatFileSize } from '../utils/fileDetector.ts';
import { FileCategory } from '../types/converter.ts';

interface CompressedItem {
  id: string;
  file: File;
  category: FileCategory;
  originalSize: number;
  compressedBlob?: Blob;
  compressedSize?: number;
  status: 'idle' | 'compressing' | 'completed' | 'error';
  progress: number;
  error?: string;
}

export const FileCompressorTool: React.FC = () => {
  const [items, setItems] = useState<CompressedItem[]>([]);
  const [targetReduction, setTargetReduction] = useState<number>(60); // 60% reduction target
  const [isCompressingAll, setIsCompressingAll] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newItems: CompressedItem[] = Array.from(e.target.files).map((f) => ({
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        file: f,
        category: detectCategory(f),
        originalSize: f.size,
        status: 'idle',
        progress: 0,
      }));
      setItems((prev) => [...prev, ...newItems]);
      e.target.value = '';
    }
  };

  const compressSingle = async (id: string) => {
    const item = items.find((i) => i.id === id);
    if (!item) return;

    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, status: 'compressing', progress: 15 } : i))
    );

    try {
      let resultBlob: Blob;
      const targetQuality = Math.max(10, 100 - targetReduction);

      if (item.category === 'image') {
        const options = createDefaultOptions('webp');
        options.quality = targetQuality;
        // If high reduction, downscale slightly
        if (targetReduction >= 60) {
          options.imageResizeMode = 'scale';
          options.imageScale = 0.8;
        }
        const res = await convertImage(item.file, 'webp', options, (p) => {
          setItems((prev) => prev.map((i) => (i.id === id ? { ...i, progress: p } : i)));
        });
        resultBlob = res.blob;
      } else if (item.category === 'video') {
        const options = createDefaultOptions('webm');
        options.videoResolution = targetReduction >= 50 ? '720p' : 'original';
        const res = await convertVideo(item.file, 'webm', options, (p) => {
          setItems((prev) => prev.map((i) => (i.id === id ? { ...i, progress: p } : i)));
        });
        resultBlob = res.blob;
      } else if (item.category === 'audio') {
        const options = createDefaultOptions('mp3');
        options.audioBitrate = targetReduction >= 50 ? 96 : 128;
        options.audioChannels = targetReduction >= 70 ? 1 : 2;
        const res = await convertAudio(item.file, 'mp3', options, (p) => {
          setItems((prev) => prev.map((i) => (i.id === id ? { ...i, progress: p } : i)));
        });
        resultBlob = res.blob;
      } else {
        // Document / text compression
        resultBlob = new Blob([await item.file.text()], { type: item.file.type });
      }

      setItems((prev) =>
        prev.map((i) =>
          i.id === id
            ? {
                ...i,
                status: 'completed',
                progress: 100,
                compressedBlob: resultBlob,
                compressedSize: resultBlob.size,
              }
            : i
        )
      );
    } catch (err: unknown) {
      setItems((prev) =>
        prev.map((i) =>
          i.id === id
            ? { ...i, status: 'error', error: err instanceof Error ? err.message : 'Falha na compressão' }
            : i
        )
      );
    }
  };

  const compressAll = async () => {
    setIsCompressingAll(true);
    const pending = items.filter((i) => i.status === 'idle' || i.status === 'error');
    for (const item of pending) {
      await compressSingle(item.id);
    }
    setIsCompressingAll(false);
  };

  const handleDownloadSingle = (item: CompressedItem) => {
    if (item.compressedBlob) {
      const ext = item.category === 'image' ? 'webp' : item.category === 'video' ? 'webm' : 'mp3';
      const base = item.file.name.replace(/\.[^/.]+$/, '');
      downloadBlob(item.compressedBlob, `${base}_otimizado.${ext}`);
    }
  };

  const completedCount = items.filter((i) => i.status === 'completed').length;
  const totalOriginalBytes = items.reduce((acc, i) => acc + i.originalSize, 0);
  const totalCompressedBytes = items.reduce(
    (acc, i) => acc + (i.compressedSize !== undefined ? i.compressedSize : i.originalSize),
    0
  );
  const totalSavedBytes = Math.max(0, totalOriginalBytes - totalCompressedBytes);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <Minimize2 className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Compressor de Arquivos (File Compressor)
          </h2>
          <p className="text-xs text-slate-500">
            Reduza o tamanho de fotos, vídeos e áudios em até 80% mantendo excelente qualidade visual
          </p>
        </div>
      </div>

      {/* Target Reduction Slider */}
      <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 mb-6">
        <div className="flex justify-between items-center mb-2 text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Meta de Redução de Tamanho
          </span>
          <span className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
            -{targetReduction}% de economia
          </span>
        </div>
        <input
          type="range"
          min="20"
          max="85"
          step="5"
          value={targetReduction}
          onChange={(e) => setTargetReduction(Number(e.target.value))}
          className="w-full accent-emerald-600 cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-slate-400 mt-1">
          <span>Compressão Leve (-20%)</span>
          <span>Recomendado (-60%)</span>
          <span>Compressão Máxima (-85%)</span>
        </div>
      </div>

      {/* Drop / Select Input */}
      {items.length === 0 ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 rounded-2xl p-10 text-center cursor-pointer transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/*,audio/*"
            onChange={handleFiles}
            className="hidden"
          />
          <Minimize2 className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Selecione fotos, vídeos ou áudios para comprimir
          </h3>
          <p className="text-xs text-slate-500 mt-1">PNG, JPG, WebP, MP4, WebM, MP3, WAV</p>
          <button
            type="button"
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg pointer-events-none"
          >
            Adicionar Arquivos
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Header Action Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-3 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200 dark:border-slate-700/60 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {items.length} arquivo(s) na fila
              </span>
              {completedCount > 0 && totalSavedBytes > 0 && (
                <span className="text-emerald-600 dark:text-emerald-400 font-bold font-mono">
                  Economizados: {formatFileSize(totalSavedBytes)}
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <label className="cursor-pointer px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50">
                Adicionar Mais
                <input
                  type="file"
                  multiple
                  accept="image/*,video/*,audio/*"
                  onChange={handleFiles}
                  className="hidden"
                />
              </label>

              <button
                onClick={compressAll}
                disabled={isCompressingAll || items.every((i) => i.status === 'completed')}
                className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors disabled:opacity-50"
              >
                {isCompressingAll ? 'Comprimindo...' : 'Comprimir Todos'}
              </button>

              <button
                onClick={() => setItems([])}
                className="p-1.5 text-slate-400 hover:text-rose-500"
                title="Limpar"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Items List */}
          <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
            {items.map((item) => {
              const diffPct =
                item.compressedSize !== undefined
                  ? Math.round(((item.originalSize - item.compressedSize) / item.originalSize) * 100)
                  : 0;

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/60 rounded-xl text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <h4 className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                      {item.file.name}
                    </h4>
                    <div className="flex items-center gap-2 text-slate-500 mt-0.5 font-mono">
                      <span>{formatFileSize(item.originalSize)}</span>
                      {item.compressedSize !== undefined && (
                        <>
                          <ArrowRight className="w-3 h-3 text-slate-400" />
                          <span className="font-bold text-emerald-600 dark:text-emerald-400">
                            {formatFileSize(item.compressedSize)}
                          </span>
                          <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded">
                            -{diffPct}%
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.status === 'compressing' && (
                      <Loader2 className="w-4 h-4 text-emerald-600 animate-spin" />
                    )}

                    {item.status === 'completed' && (
                      <button
                        onClick={() => handleDownloadSingle(item)}
                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-xs"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Baixar</span>
                      </button>
                    )}

                    {item.status === 'idle' && (
                      <button
                        onClick={() => compressSingle(item.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 rounded-lg"
                      >
                        Comprimir
                      </button>
                    )}

                    <button
                      onClick={() => setItems(items.filter((i) => i.id !== item.id))}
                      className="p-1 text-slate-400 hover:text-rose-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
