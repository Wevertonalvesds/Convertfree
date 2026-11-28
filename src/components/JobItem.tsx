import React from 'react';
import {
  FileImage,
  Film,
  Music,
  FileText,
  Download,
  Settings2,
  Trash2,
  Eye,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { ConversionJob, OutputFormat } from '../types/converter.ts';
import { formatFileSize, getAvailableTargetFormats } from '../utils/fileDetector.ts';

interface JobItemProps {
  job: ConversionJob;
  onUpdateFormat: (id: string, format: OutputFormat) => void;
  onOpenOptions: (job: ConversionJob) => void;
  onOpenPreview: (job: ConversionJob) => void;
  onConvertSingle: (id: string) => void;
  onDownloadSingle: (job: ConversionJob) => void;
  onRemove: (id: string) => void;
}

export const JobItem: React.FC<JobItemProps> = ({
  job,
  onUpdateFormat,
  onOpenOptions,
  onOpenPreview,
  onConvertSingle,
  onDownloadSingle,
  onRemove,
}) => {
  const availableFormats = getAvailableTargetFormats(job.category, job.originalExtension);

  // Compute size difference ratio if completed
  let sizeDiffLabel = '';
  let isSmaller = false;
  if (job.status === 'completed' && job.convertedSize !== undefined) {
    const diff = job.convertedSize - job.originalSize;
    const pct = Math.round((Math.abs(diff) / job.originalSize) * 100);
    if (diff < 0) {
      sizeDiffLabel = `-${pct}%`;
      isSmaller = true;
    } else if (diff > 0) {
      sizeDiffLabel = `+${pct}%`;
      isSmaller = false;
    } else {
      sizeDiffLabel = '0%';
    }
  }

  // Render category icon
  const renderCategoryIcon = () => {
    switch (job.category) {
      case 'image':
        return <FileImage className="w-5 h-5 text-indigo-500" />;
      case 'video':
        return <Film className="w-5 h-5 text-violet-500" />;
      case 'audio':
        return <Music className="w-5 h-5 text-amber-500" />;
      case 'document':
        return <FileText className="w-5 h-5 text-emerald-500" />;
    }
  };

  return (
    <div className="group bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 transition-all hover:border-slate-300 dark:hover:border-slate-700 shadow-xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Left: File Info & Preview */}
        <div className="flex items-center gap-3.5 min-w-0 flex-1">
          <div className="relative w-12 h-12 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0 overflow-hidden border border-slate-200/60 dark:border-slate-700/60">
            {job.previewUrl ? (
              <img
                src={job.previewUrl}
                alt={job.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              renderCategoryIcon()
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white truncate" title={job.name}>
                {job.name}
              </h3>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="font-mono tabular-nums">{formatFileSize(job.originalSize)}</span>
              <span aria-hidden="true">·</span>
              <span className="uppercase font-semibold tracking-wider text-[11px] text-slate-600 dark:text-slate-300">
                {job.originalExtension || job.category}
              </span>
              {job.durationMs && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-400 font-mono">{(job.durationMs / 1000).toFixed(1)}s</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Center: Format Selector & Settings */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/60 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700/80">
            <span className="text-xs text-slate-500 dark:text-slate-400 hidden sm:inline">para</span>
            <ArrowRight className="w-3.5 h-3.5 text-slate-400 sm:hidden" />
            
            <select
              disabled={job.status === 'converting'}
              value={job.targetFormat}
              onChange={(e) => onUpdateFormat(job.id, e.target.value as OutputFormat)}
              className="bg-transparent text-xs font-bold text-indigo-600 dark:text-indigo-400 uppercase tracking-wide cursor-pointer focus:outline-none pr-1 disabled:opacity-50"
            >
              {availableFormats.map((fmt) => (
                <option key={fmt} value={fmt} className="bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200">
                  .{fmt.toUpperCase()}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => onOpenOptions(job)}
            title="Configurações de conversão (Qualidade, Tamanho, etc.)"
            disabled={job.status === 'converting'}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-40"
          >
            <Settings2 className="w-4 h-4" />
          </button>
        </div>

        {/* Right: Status & Actions */}
        <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 pt-2 lg:pt-0 border-t border-slate-100 dark:border-slate-800/60 lg:border-t-0">
          {/* Status Message / Metric */}
          <div className="text-right">
            {job.status === 'idle' && (
              <span className="text-xs text-slate-500 dark:text-slate-400">Pronto para converter</span>
            )}

            {job.status === 'converting' && (
              <div className="flex items-center gap-2">
                <Loader2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 animate-spin" />
                <span className="text-xs font-mono font-medium text-indigo-600 dark:text-indigo-400">
                  {job.progress}%
                </span>
              </div>
            )}

            {job.status === 'completed' && job.convertedSize !== undefined && (
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                <div className="text-left sm:text-right">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 font-mono tabular-nums">
                    {formatFileSize(job.convertedSize)}
                  </div>
                  {sizeDiffLabel && (
                    <div
                      className={`text-[11px] font-semibold font-mono ${
                        isSmaller ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500'
                      }`}
                    >
                      {sizeDiffLabel} {isSmaller ? 'mais leve' : ''}
                    </div>
                  )}
                </div>
              </div>
            )}

            {job.status === 'error' && (
              <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400" title={job.error}>
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span className="max-w-[140px] truncate">{job.error || 'Erro'}</span>
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-1.5">
            {job.status === 'completed' && (
              <>
                <button
                  onClick={() => onOpenPreview(job)}
                  title="Visualizar arquivo convertido"
                  className="p-2 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                >
                  <Eye className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onDownloadSingle(job)}
                  title="Baixar arquivo convertido"
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white rounded-lg text-xs font-medium transition-colors shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar</span>
                </button>
              </>
            )}

            {job.status === 'idle' && (
              <button
                onClick={() => onConvertSingle(job.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-lg text-xs font-medium transition-colors shadow-xs"
              >
                <span>Converter</span>
              </button>
            )}

            {job.status === 'error' && (
              <button
                onClick={() => onConvertSingle(job.id)}
                title="Tentar novamente"
                className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Repetir</span>
              </button>
            )}

            <button
              onClick={() => onRemove(job.id)}
              disabled={job.status === 'converting'}
              title="Remover da lista"
              className="p-2 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg transition-colors disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Progress Bar (Visible while converting) */}
      {job.status === 'converting' && (
        <div className="mt-3">
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-indigo-600 dark:bg-indigo-500 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(5, job.progress)}%` }}
            />
          </div>
          {job.statusMessage && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
              {job.statusMessage}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
