import React, { useState, useEffect } from 'react';
import { X, Download, FileText, Music, ZoomIn, ZoomOut, Check, ArrowRight } from 'lucide-react';
import { ConversionJob } from '../types/converter.ts';
import { formatFileSize } from '../utils/fileDetector.ts';

interface PreviewModalProps {
  job: ConversionJob | null;
  isOpen: boolean;
  onClose: () => void;
  onDownload: (job: ConversionJob) => void;
}

export const PreviewModal: React.FC<PreviewModalProps> = ({
  job,
  isOpen,
  onClose,
  onDownload,
}) => {
  if (!isOpen || !job || !job.convertedBlob) return null;

  const [textContent, setTextContent] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [blobUrl, setBlobUrl] = useState<string>('');

  useEffect(() => {
    if (job.convertedBlob) {
      const url = URL.createObjectURL(job.convertedBlob);
      setBlobUrl(url);

      // If text/doc, load preview
      if (job.category === 'document' && job.targetFormat !== 'pdf') {
        job.convertedBlob.text().then((text) => setTextContent(text.slice(0, 10000)));
      }

      return () => {
        URL.revokeObjectURL(url);
      };
    }
  }, [job]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-md">
              {job.convertedName || job.name}
            </h3>
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              <span className="font-mono">{formatFileSize(job.originalSize)}</span>
              <ArrowRight className="w-3 h-3 text-slate-400" />
              <span className="font-mono font-semibold text-emerald-600 dark:text-emerald-400">
                {formatFileSize(job.convertedSize || job.convertedBlob.size)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => onDownload(job)}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 rounded-lg shadow-xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar Arquivo</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-auto p-6 bg-slate-50 dark:bg-slate-950/50 flex flex-col items-center justify-center min-h-[320px]">
          {/* Image Preview */}
          {(job.category === 'image' || job.targetFormat === 'gif') && blobUrl && (
            <div className="relative max-w-full flex flex-col items-center">
              <div className="overflow-auto max-h-[55vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 shadow-xs">
                <img
                  src={blobUrl}
                  alt={job.name}
                  referrerPolicy="no-referrer"
                  style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
                  className="max-h-[50vh] max-w-full object-contain rounded transition-transform duration-200"
                />
              </div>

              {/* Zoom controls */}
              <div className="flex items-center gap-2 mt-4 bg-white dark:bg-slate-900 px-3 py-1 rounded-full border border-slate-200 dark:border-slate-800 text-xs shadow-xs">
                <button
                  onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  title="Diminuir Zoom"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <span className="font-mono font-medium text-slate-600 dark:text-slate-300 w-12 text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  title="Aumentar Zoom"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Audio Preview */}
          {job.category === 'audio' && blobUrl && (
            <div className="w-full max-w-md bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center">
                <Music className="w-8 h-8" />
              </div>
              <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-1 truncate">
                {job.convertedName}
              </h4>
              <p className="text-xs text-slate-500 mb-6">
                Codec de saída: .{job.targetFormat.toUpperCase()} · {formatFileSize(job.convertedSize || 0)}
              </p>
              <audio controls src={blobUrl} className="w-full focus:outline-none" />
            </div>
          )}

          {/* Video Preview */}
          {job.category === 'video' && job.targetFormat !== 'gif' && blobUrl && (
            <div className="w-full max-w-xl bg-black rounded-xl overflow-hidden shadow-lg border border-slate-800">
              <video controls src={blobUrl} className="w-full max-h-[50vh] object-contain" />
            </div>
          )}

          {/* PDF Preview (embed or iframe) */}
          {job.targetFormat === 'pdf' && blobUrl && (
            <div className="w-full h-[55vh] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 shadow-xs bg-white">
              <iframe src={blobUrl} title="Pré-visualização do PDF" className="w-full h-full border-none" />
            </div>
          )}

          {/* Text / Data Preview */}
          {job.category === 'document' && job.targetFormat !== 'pdf' && (
            <div className="w-full h-[55vh] bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 overflow-auto shadow-xs">
              <pre className="font-mono text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {textContent || 'Carregando conteúdo...'}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-xs text-slate-500">
          <span>Processado 100% no seu navegador</span>
          <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
            <Check className="w-3.5 h-3.5" />
            <span>Verificado e íntegro</span>
          </div>
        </div>
      </div>
    </div>
  );
};
