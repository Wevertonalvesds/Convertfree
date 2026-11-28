import React, { useState } from 'react';
import {
  Download,
  Film,
  Music,
  Loader2,
  Sparkles,
  ExternalLink,
  Play,
  Scissors,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  Search,
} from 'lucide-react';

interface YouTubeFormat {
  type: 'video' | 'audio';
  format: string;
  quality: string;
  label: string;
}

interface YouTubeVideoData {
  id: string;
  url: string;
  title: string;
  author: string;
  thumbnail: string;
  duration: number;
  formattedDuration: string;
  formats: YouTubeFormat[];
}

interface YouTubeDownloaderToolProps {
  onSendToVideoTrimmer?: (file: File) => void;
  onSendToAudioTrimmer?: (file: File) => void;
}

export const YouTubeDownloaderTool: React.FC<YouTubeDownloaderToolProps> = ({
  onSendToVideoTrimmer,
  onSendToAudioTrimmer,
}) => {
  const [url, setUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [videoData, setVideoData] = useState<YouTubeVideoData | null>(null);
  const [downloadingFormat, setDownloadingFormat] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const fetchVideoInfo = async (targetUrl: string) => {
    if (!targetUrl.trim()) return;
    setIsLoading(true);
    setError(null);
    setVideoData(null);

    try {
      const response = await fetch(`/api/youtube/info?url=${encodeURIComponent(targetUrl.trim())}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Não foi possível carregar o vídeo. Verifique o link.');
      }

      setVideoData(data);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Erro ao buscar o vídeo');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setUrl(text);
        fetchVideoInfo(text);
      }
    } catch {
      // Clipboard permissions denied
    }
  };

  const handleSampleClick = () => {
    const sample = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    setUrl(sample);
    fetchVideoInfo(sample);
  };

  const handleDownload = (format: YouTubeFormat) => {
    if (!videoData) return;
    setDownloadingFormat(`${format.type}-${format.format}-${format.quality}`);

    const downloadUrl = `/api/youtube/download?url=${encodeURIComponent(videoData.url)}&type=${format.type}&format=${format.format}&quality=${encodeURIComponent(format.quality)}&title=${encodeURIComponent(videoData.title)}`;

    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `${videoData.title.replace(/[^a-zA-Z0-9_\-]/g, '_')}.${format.format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    setTimeout(() => {
      setDownloadingFormat(null);
    }, 2500);
  };

  const copyVideoLink = () => {
    if (videoData) {
      navigator.clipboard.writeText(videoData.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Baixar Vídeo e Áudio do YouTube
            </h2>
            <p className="text-xs text-slate-500">
              Cole o link do YouTube para baixar em vídeo MP4 ou extrair áudio em MP3/WAV instantaneamente
            </p>
          </div>
        </div>

        <button
          onClick={handleSampleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 hover:bg-red-100 dark:hover:bg-red-950/70 rounded-lg transition-colors shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Testar com Exemplo</span>
        </button>
      </div>

      {/* URL Input Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="w-4 h-4" />
            </div>
            <input
              type="text"
              placeholder="Cole o link do YouTube aqui (ex: https://www.youtube.com/watch?v=... ou Shorts)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') fetchVideoInfo(url);
              }}
              className="w-full pl-10 pr-24 py-3 text-xs sm:text-sm bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:border-red-500 transition-colors"
            />
            <button
              onClick={handlePaste}
              className="absolute inset-y-0 right-2 my-auto px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors h-fit"
            >
              Colar
            </button>
          </div>

          <button
            onClick={() => fetchVideoInfo(url)}
            disabled={isLoading || !url.trim()}
            className="flex items-center justify-center gap-2 px-6 py-3 text-xs sm:text-sm font-bold text-white bg-red-600 hover:bg-red-700 active:bg-red-800 rounded-xl shadow-xs transition-colors disabled:opacity-50 shrink-0"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Buscando...</span>
              </>
            ) : (
              <>
                <Search className="w-4 h-4" />
                <span>Analisar Vídeo</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-3 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 rounded-xl text-xs text-rose-700 dark:text-rose-300">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Video Result Card */}
      {videoData && (
        <div className="mt-8 space-y-6 animate-in fade-in duration-300">
          <div className="flex flex-col md:flex-row gap-5 p-4 bg-slate-50 dark:bg-slate-800/40 rounded-2xl border border-slate-200 dark:border-slate-700/60">
            {/* Thumbnail Preview */}
            <div className="relative w-full md:w-64 aspect-video rounded-xl overflow-hidden bg-black shrink-0 shadow-xs group">
              <img
                src={videoData.thumbnail}
                alt={videoData.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 text-[10px] font-mono font-bold bg-black/80 text-white rounded">
                {videoData.formattedDuration}
              </span>
              <a
                href={videoData.url}
                target="_blank"
                rel="noreferrer"
                className="absolute inset-0 m-auto w-10 h-10 rounded-full bg-red-600/90 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
              >
                <Play className="w-4 h-4 fill-current translate-x-0.5" />
              </a>
            </div>

            {/* Video Meta */}
            <div className="flex-1 flex flex-col justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug line-clamp-2">
                  {videoData.title}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  Canal: <span className="font-semibold text-slate-700 dark:text-slate-300">{videoData.author}</span>
                </p>
              </div>

              <div className="flex items-center gap-2 pt-3 mt-3 border-t border-slate-200 dark:border-slate-700/60 text-xs">
                <button
                  onClick={copyVideoLink}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copiado!' : 'Copiar Link'}</span>
                </button>

                <a
                  href={videoData.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Ver no YouTube</span>
                </a>
              </div>
            </div>
          </div>

          {/* Formats Selection Section */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Video Formats (MP4) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-red-500" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Baixar em Vídeo (MP4)
                </h4>
              </div>

              <div className="space-y-2">
                {videoData.formats
                  .filter((f) => f.type === 'video')
                  .map((f) => {
                    const isCurrent =
                      downloadingFormat === `${f.type}-${f.format}-${f.quality}`;

                    return (
                      <div
                        key={`${f.format}-${f.quality}`}
                        className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/70 rounded-xl text-xs hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-red-600 dark:text-red-400 uppercase">
                            .{f.format}
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {f.label}
                          </span>
                        </div>

                        <button
                          onClick={() => handleDownload(f)}
                          disabled={isCurrent}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg shadow-xs transition-colors disabled:opacity-50"
                        >
                          {isCurrent ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Baixando...</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Baixar MP4</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>

            {/* Audio Formats (MP3 / WAV) */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-amber-500" />
                <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                  Extrair Áudio (MP3 / WAV)
                </h4>
              </div>

              <div className="space-y-2">
                {videoData.formats
                  .filter((f) => f.type === 'audio')
                  .map((f) => {
                    const isCurrent =
                      downloadingFormat === `${f.type}-${f.format}-${f.quality}`;

                    return (
                      <div
                        key={`${f.format}-${f.quality}`}
                        className="flex items-center justify-between p-3 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700/70 rounded-xl text-xs hover:border-slate-300 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400 uppercase">
                            .{f.format}
                          </span>
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {f.label}
                          </span>
                        </div>

                        <button
                          onClick={() => handleDownload(f)}
                          disabled={isCurrent}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-xs transition-colors disabled:opacity-50"
                        >
                          {isCurrent ? (
                            <>
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>Baixando...</span>
                            </>
                          ) : (
                            <>
                              <Download className="w-3.5 h-3.5" />
                              <span>Baixar {f.format.toUpperCase()}</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
