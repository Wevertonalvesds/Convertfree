import React, { useState } from 'react';
import { X, Sliders, Check } from 'lucide-react';
import { ConversionJob, ConversionOptions } from '../types/converter.ts';

interface OptionsModalProps {
  job: ConversionJob | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (jobId: string, options: ConversionOptions) => void;
}

export const OptionsModal: React.FC<OptionsModalProps> = ({
  job,
  isOpen,
  onClose,
  onSave,
}) => {
  if (!isOpen || !job) return null;

  const [options, setOptions] = useState<ConversionOptions>({ ...job.options });

  const handleSave = () => {
    onSave(job.id, options);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Opções de Conversão
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm text-slate-700 dark:text-slate-300">
          <div className="text-xs text-slate-500 dark:text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-800">
            Ajustando arquivo: <span className="font-semibold text-slate-800 dark:text-slate-200">{job.name}</span> (para <span className="uppercase font-mono text-indigo-600 dark:text-indigo-400">.{job.targetFormat}</span>)
          </div>

          {/* Quality Slider (for lossy images / general) */}
          {(job.category === 'image' || job.targetFormat === 'jpg' || job.targetFormat === 'webp' || job.targetFormat === 'avif') && (
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="font-medium text-slate-900 dark:text-white">Qualidade da Imagem</label>
                <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {options.quality}%
                </span>
              </div>
              <input
                type="range"
                min="10"
                max="100"
                step="5"
                value={options.quality}
                onChange={(e) => setOptions({ ...options, quality: Number(e.target.value) })}
                className="w-full accent-indigo-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-400 mt-1">
                <span>Mais leve (10%)</span>
                <span>Equilibrado (80%)</span>
                <span>Máxima nitidez (100%)</span>
              </div>
            </div>
          )}

          {/* Image Dimensions & Resize */}
          {job.category === 'image' && (
            <div className="space-y-3">
              <label className="font-medium text-slate-900 dark:text-white block">Modo de Redimensionamento</label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'original', label: 'Original (100%)' },
                  { id: 'scale', label: 'Reduzir Escala' },
                  { id: 'custom', label: 'Tamanho Personalizado' },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setOptions({ ...options, imageResizeMode: mode.id as any })}
                    className={`px-3 py-2 rounded-lg text-xs font-medium border text-center transition-all ${
                      options.imageResizeMode === mode.id
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {options.imageResizeMode === 'scale' && (
                <div className="flex gap-2 pt-2">
                  {[0.75, 0.5, 0.25].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setOptions({ ...options, imageScale: s })}
                      className={`flex-1 py-1.5 text-xs rounded-md border ${
                        options.imageScale === s
                          ? 'border-indigo-600 bg-indigo-600 text-white font-medium'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {s * 100}%
                    </button>
                  ))}
                </div>
              )}

              {options.imageResizeMode === 'custom' && (
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Largura (px)</label>
                    <input
                      type="number"
                      placeholder="Ex: 1920"
                      value={options.imageWidth || ''}
                      onChange={(e) => setOptions({ ...options, imageWidth: Number(e.target.value) || undefined })}
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Altura (px)</label>
                    <input
                      type="number"
                      placeholder="Ex: 1080"
                      value={options.imageHeight || ''}
                      onChange={(e) => setOptions({ ...options, imageHeight: Number(e.target.value) || undefined })}
                      className="w-full px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>
              )}

              {/* Filters */}
              <div className="pt-2">
                <label className="text-xs text-slate-500 mb-1.5 block">Filtro de Imagem</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'none', label: 'Normal' },
                    { id: 'grayscale', label: 'P&B' },
                    { id: 'sepia', label: 'Sépia' },
                    { id: 'contrast', label: 'Realce' },
                  ].map((filter) => (
                    <button
                      key={filter.id}
                      type="button"
                      onClick={() => setOptions({ ...options, imageFilter: filter.id as any })}
                      className={`py-1.5 text-xs rounded-md border text-center transition-all ${
                        (options.imageFilter || 'none') === filter.id
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50'
                      }`}
                    >
                      {filter.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Audio Options */}
          {(job.category === 'audio' || job.targetFormat === 'mp3' || job.targetFormat === 'wav') && (
            <div className="space-y-4">
              <div>
                <label className="font-medium text-slate-900 dark:text-white block mb-1">Canais de Áudio</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOptions({ ...options, audioChannels: 2 })}
                    className={`py-2 text-xs rounded-lg border font-medium ${
                      (options.audioChannels || 2) === 2
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Estéreo (2 canais)
                  </button>
                  <button
                    type="button"
                    onClick={() => setOptions({ ...options, audioChannels: 1 })}
                    className={`py-2 text-xs rounded-lg border font-medium ${
                      options.audioChannels === 1
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    Mono (1 canal)
                  </button>
                </div>
              </div>

              <div>
                <label className="font-medium text-slate-900 dark:text-white block mb-1">Frequência de Amostragem</label>
                <select
                  value={options.audioSampleRate || 44100}
                  onChange={(e) => setOptions({ ...options, audioSampleRate: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:border-indigo-600"
                >
                  <option value={44100}>44.1 kHz (Padrão CD / Streaming)</option>
                  <option value={48000}>48.0 kHz (Padrão Vídeo / Cinema)</option>
                  <option value={22050}>22.05 kHz (Voz compacta)</option>
                </select>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="font-medium text-slate-900 dark:text-white">Ganho de Volume</span>
                  <span className="font-mono text-indigo-600">{Math.round((options.audioVolume || 1) * 100)}%</span>
                </div>
                <input
                  type="range"
                  min="0.5"
                  max="2.0"
                  step="0.1"
                  value={options.audioVolume || 1.0}
                  onChange={(e) => setOptions({ ...options, audioVolume: Number(e.target.value) })}
                  className="w-full accent-indigo-600 cursor-pointer"
                />
              </div>
            </div>
          )}

          {/* Video Options */}
          {job.category === 'video' && (
            <div className="space-y-4">
              <div>
                <label className="font-medium text-slate-900 dark:text-white block mb-1">Resolução de Saída</label>
                <div className="grid grid-cols-4 gap-2">
                  {['original', '1080p', '720p', '480p'].map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => setOptions({ ...options, videoResolution: res as any })}
                      className={`py-2 text-xs rounded-lg border font-medium uppercase ${
                        (options.videoResolution || 'original') === res
                          ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>

              {job.targetFormat === 'gif' && (
                <div>
                  <label className="font-medium text-slate-900 dark:text-white block mb-1">Quadros por Segundo (FPS do GIF)</label>
                  <div className="grid grid-cols-4 gap-2">
                    {[5, 10, 15, 20].map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => setOptions({ ...options, videoGifFps: fps })}
                        className={`py-2 text-xs rounded-lg border font-medium ${
                          (options.videoGifFps || 10) === fps
                            ? 'border-indigo-600 bg-indigo-600 text-white'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Document Options */}
          {job.category === 'document' && (
            <div className="space-y-4">
              {job.targetFormat === 'pdf' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Tamanho da Página</label>
                    <select
                      value={options.docPageFormat || 'a4'}
                      onChange={(e) => setOptions({ ...options, docPageFormat: e.target.value as any })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    >
                      <option value="a4">A4 (Padrão Internacional)</option>
                      <option value="letter">Carta (Letter)</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs text-slate-500 mb-1 block">Orientação</label>
                    <select
                      value={options.docOrientation || 'portrait'}
                      onChange={(e) => setOptions({ ...options, docOrientation: e.target.value as any })}
                      className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                    >
                      <option value="portrait">Retrato (Vertical)</option>
                      <option value="landscape">Paisagem (Horizontal)</option>
                    </select>
                  </div>
                </div>
              )}

              {job.targetFormat === 'csv' && (
                <div>
                  <label className="text-xs text-slate-500 mb-1 block">Delimitador do CSV</label>
                  <select
                    value={options.docCsvDelimiter || ','}
                    onChange={(e) => setOptions({ ...options, docCsvDelimiter: e.target.value as any })}
                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
                  >
                    <option value=",">Vírgula (,)</option>
                    <option value=";">Ponto e Vírgula (;)</option>
                    <option value="&#9;">Tabulação (\t)</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg shadow-xs transition-colors"
          >
            <Check className="w-4 h-4" />
            <span>Salvar Preferências</span>
          </button>
        </div>
      </div>
    </div>
  );
};
