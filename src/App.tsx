import React, { useState, useEffect, useCallback } from 'react';
import {
  Download,
  Play,
  Trash2,
  FileText,
  Film,
  Music,
  FileImage,
  Layers,
  ArrowRight,
  ShieldCheck,
  Zap,
  Minimize2,
  Scissors,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';
import { ConversionJob, FileCategory, OutputFormat, ConversionOptions } from './types/converter.ts';
import {
  detectCategory,
  getFileExtension,
  getDefaultTargetFormat,
  createDefaultOptions,
  downloadBlob,
  downloadAllAsZip,
} from './utils/fileDetector.ts';
import { executeConversion } from './utils/conversionEngine.ts';
import { Header, ActiveToolTab } from './components/Header.tsx';
import { DropZone } from './components/DropZone.tsx';
import { JobItem } from './components/JobItem.tsx';
import { OptionsModal } from './components/OptionsModal.tsx';
import { PreviewModal } from './components/PreviewModal.tsx';
import { MergePdfModal } from './components/MergePdfModal.tsx';
import { VideoTrimmerTool } from './components/VideoTrimmerTool.tsx';
import { AudioTrimmerTool } from './components/AudioTrimmerTool.tsx';
import { FileCompressorTool } from './components/FileCompressorTool.tsx';
import { ImageEditorTool } from './components/ImageEditorTool.tsx';
import { YouTubeDownloaderTool } from './components/YouTubeDownloaderTool.tsx';
import { FormatDirectory } from './components/FormatDirectory.tsx';
import { Footer } from './components/Footer.tsx';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveToolTab>('converter');
  const [jobs, setJobs] = useState<ConversionJob[]>([]);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<FileCategory | 'all'>('all');
  const [isConvertingAll, setIsConvertingAll] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [zipProgress, setZipProgress] = useState(0);

  // Modals state
  const [jobForOptions, setJobForOptions] = useState<ConversionJob | null>(null);
  const [jobForPreview, setJobForPreview] = useState<ConversionJob | null>(null);
  const [isMergePdfOpen, setIsMergePdfOpen] = useState(false);

  // Dark Mode (defaults to clean light theme)
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('convertfree_theme');
      return saved === 'dark';
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('convertfree_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('convertfree_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  // Add Files to Queue
  const handleFilesSelected = useCallback((files: File[]) => {
    const newJobs: ConversionJob[] = files.map((file) => {
      const ext = getFileExtension(file.name);
      const category = detectCategory(file);
      const defaultTarget = getDefaultTargetFormat(category, ext);

      let previewUrl: string | undefined;
      if (category === 'image') {
        previewUrl = URL.createObjectURL(file);
      }

      return {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        file,
        name: file.name,
        originalExtension: ext,
        originalSize: file.size,
        category,
        mimeType: file.type || 'application/octet-stream',
        previewUrl,
        targetFormat: defaultTarget,
        options: createDefaultOptions(defaultTarget),
        status: 'idle',
        progress: 0,
      };
    });

    setJobs((prev) => [...prev, ...newJobs]);
  }, []);

  // Update target format for a job
  const handleUpdateFormat = (id: string, format: OutputFormat) => {
    setJobs((prev) =>
      prev.map((job) => {
        if (job.id === id) {
          const updatedOptions = { ...job.options, outputFormat: format };
          return {
            ...job,
            targetFormat: format,
            options: updatedOptions,
            status: 'idle',
            progress: 0,
            convertedBlob: undefined,
            convertedUrl: undefined,
            convertedSize: undefined,
          };
        }
        return job;
      })
    );
  };

  // Update options from modal
  const handleSaveOptions = (jobId: string, options: ConversionOptions) => {
    setJobs((prev) =>
      prev.map((job) => (job.id === jobId ? { ...job, options } : job))
    );
  };

  // Convert Single Job
  const handleConvertSingle = async (jobId: string) => {
    const job = jobs.find((j) => j.id === jobId);
    if (!job || job.status === 'converting') return;

    setJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, status: 'converting', progress: 5, statusMessage: 'Iniciando...' } : j
      )
    );

    try {
      const result = await executeConversion(job, (percent, msg) => {
        setJobs((prev) =>
          prev.map((j) =>
            j.id === jobId ? { ...j, progress: percent, statusMessage: msg } : j
          )
        );
      });

      const convertedUrl = URL.createObjectURL(result.blob);

      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: 'completed',
                progress: 100,
                statusMessage: 'Concluído',
                convertedBlob: result.blob,
                convertedUrl,
                convertedSize: result.blob.size,
                convertedName: result.convertedName,
                durationMs: result.durationMs,
              }
            : j
        )
      );
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Falha na conversão';
      setJobs((prev) =>
        prev.map((j) =>
          j.id === jobId ? { ...j, status: 'error', progress: 0, error: errorMsg } : j
        )
      );
    }
  };

  // Convert All Pending Jobs
  const handleConvertAll = async () => {
    const idleJobs = jobs.filter((j) => j.status === 'idle' || j.status === 'error');
    if (idleJobs.length === 0 || isConvertingAll) return;

    setIsConvertingAll(true);
    for (const job of idleJobs) {
      await handleConvertSingle(job.id);
    }
    setIsConvertingAll(false);
  };

  // Download Single Job
  const handleDownloadSingle = (job: ConversionJob) => {
    if (job.convertedBlob) {
      downloadBlob(job.convertedBlob, job.convertedName || `convertido.${job.targetFormat}`);
    }
  };

  // Download All as ZIP
  const handleDownloadAllZip = async () => {
    const completed = jobs.filter((j) => j.status === 'completed' && j.convertedBlob);
    if (completed.length === 0 || isZipping) return;

    setIsZipping(true);
    setZipProgress(10);
    try {
      await downloadAllAsZip(completed, 'convertfree_arquivos.zip', (p) => setZipProgress(p));
    } catch (e) {
      alert('Erro ao compactar arquivos em ZIP.');
    } finally {
      setIsZipping(false);
      setZipProgress(0);
    }
  };

  const handleRemoveJob = (id: string) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
  };

  const handleClearAll = () => {
    setJobs([]);
  };

  const filteredJobs = jobs.filter((j) => {
    if (activeCategoryFilter === 'all') return true;
    return j.category === activeCategoryFilter;
  });

  const completedCount = jobs.filter((j) => j.status === 'completed').length;
  const pendingCount = jobs.filter((j) => j.status === 'idle' || j.status === 'error').length;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Navigation */}
      <Header
        isDark={isDark}
        onToggleTheme={toggleTheme}
        activeTab={activeTab}
        onSelectTab={(tab) => {
          if (tab === 'merge-pdf') {
            setIsMergePdfOpen(true);
          } else {
            setActiveTab(tab);
          }
        }}
      />

      {/* FreeConvert-style Hero & Tool Switcher Strip */}
      <section className="relative overflow-hidden pt-8 pb-6 sm:pt-10 sm:pb-8 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mb-6">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Converta, Comprima e Edite Arquivos Rapidamente
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl">
              Suíte completa de utilitários online para vídeos, músicas, fotos e documentos. Sem upload para servidores externos e sem fila de espera.
            </p>
          </div>

          {/* Tool Segmented Tabs Strip (FreeConvert-style Navigation) */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl overflow-x-auto max-w-full">
            <button
              onClick={() => setActiveTab('converter')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'converter'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Conversor Universal</span>
            </button>

            <button
              onClick={() => setActiveTab('youtube')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'youtube'
                  ? 'bg-white dark:bg-slate-900 text-red-600 dark:text-red-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Film className="w-3.5 h-3.5 text-red-500" />
              <span>Baixar do YouTube (MP4 & MP3)</span>
            </button>

            <button
              onClick={() => setActiveTab('compressor')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'compressor'
                  ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Compressor (Vídeo, Foto & Áudio)</span>
            </button>

            <button
              onClick={() => setActiveTab('video-trim')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'video-trim'
                  ? 'bg-white dark:bg-slate-900 text-violet-600 dark:text-violet-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Scissors className="w-3.5 h-3.5" />
              <span>Cortador de Vídeo (Trim)</span>
            </button>

            <button
              onClick={() => setActiveTab('audio-trim')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'audio-trim'
                  ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span>Cortador de Áudio</span>
            </button>

            <button
              onClick={() => setActiveTab('image-editor')}
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 ${
                activeTab === 'image-editor'
                  ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Editor & Redimensionar Fotos</span>
            </button>

            <button
              onClick={() => setIsMergePdfOpen(true)}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-all whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Mesclar Fotos em PDF</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main Content Area Routing */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* TAB 1: Conversor Universal */}
        {activeTab === 'converter' && (
          <div className="space-y-6">
            <DropZone
              onFilesSelected={handleFilesSelected}
              onSelectCategoryFilter={setActiveCategoryFilter}
              activeCategoryFilter={activeCategoryFilter}
            />

            {/* Queue Workspace Section */}
            {jobs.length > 0 && (
              <div className="space-y-4 pt-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-slate-900 dark:text-white">Fila de Conversão</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono">
                      {jobs.length} {jobs.length === 1 ? 'arquivo' : 'arquivos'}
                    </span>
                    {completedCount > 0 && (
                      <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                        ({completedCount} concluído{completedCount > 1 ? 's' : ''})
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {pendingCount > 0 && (
                      <button
                        onClick={handleConvertAll}
                        disabled={isConvertingAll}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg shadow-xs shadow-indigo-600/20 transition-all disabled:opacity-50"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isConvertingAll ? 'Convertendo...' : `Converter Todos (${pendingCount})`}</span>
                      </button>
                    )}

                    {completedCount > 0 && (
                      <button
                        onClick={handleDownloadAllZip}
                        disabled={isZipping}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 rounded-lg shadow-xs shadow-emerald-600/20 transition-all disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isZipping ? `Compactando (${zipProgress}%)...` : `Baixar Todos em .ZIP (${completedCount})`}</span>
                      </button>
                    )}

                    <button
                      onClick={handleClearAll}
                      disabled={isConvertingAll}
                      className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Limpar Fila</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {filteredJobs.map((job) => (
                    <JobItem
                      key={job.id}
                      job={job}
                      onUpdateFormat={handleUpdateFormat}
                      onOpenOptions={(j) => setJobForOptions(j)}
                      onOpenPreview={(j) => setJobForPreview(j)}
                      onConvertSingle={handleConvertSingle}
                      onDownloadSingle={handleDownloadSingle}
                      onRemove={handleRemoveJob}
                    />
                  ))}

                  {filteredJobs.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-500 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800">
                      Nenhum arquivo na categoria selecionada. Mude o filtro acima para ver todos os arquivos.
                    </div>
                  )}
                </div>
              </div>
            )}

            <FormatDirectory
              onSelectCategory={(cat) => {
                setActiveCategoryFilter(cat);
              }}
            />
          </div>
        )}

        {/* TAB 2: Baixar do YouTube (Vídeo & Áudio) */}
        {activeTab === 'youtube' && <YouTubeDownloaderTool />}

        {/* TAB 3: Compressor de Arquivos */}
        {activeTab === 'compressor' && <FileCompressorTool />}

        {/* TAB 3: Cortador de Vídeo */}
        {activeTab === 'video-trim' && <VideoTrimmerTool />}

        {/* TAB 4: Cortador de Áudio */}
        {activeTab === 'audio-trim' && <AudioTrimmerTool />}

        {/* TAB 5: Editor de Fotos */}
        {activeTab === 'image-editor' && <ImageEditorTool />}
      </main>

      {/* Footer */}
      <Footer />

      {/* Modals */}
      <OptionsModal
        job={jobForOptions}
        isOpen={!!jobForOptions}
        onClose={() => setJobForOptions(null)}
        onSave={handleSaveOptions}
      />

      <PreviewModal
        job={jobForPreview}
        isOpen={!!jobForPreview}
        onClose={() => setJobForPreview(null)}
        onDownload={handleDownloadSingle}
      />

      <MergePdfModal
        isOpen={isMergePdfOpen}
        onClose={() => setIsMergePdfOpen(false)}
      />
    </div>
  );
}
