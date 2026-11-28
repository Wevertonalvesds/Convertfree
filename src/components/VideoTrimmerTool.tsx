import React, { useState, useRef, useEffect } from 'react';
import { Film, Scissors, Play, Pause, Download, Loader2, RotateCcw, Volume2, VolumeX, CheckCircle2 } from 'lucide-react';
import { convertVideo } from '../utils/videoConverter.ts';
import { createDefaultOptions, downloadBlob, formatFileSize } from '../utils/fileDetector.ts';
import { VideoFormat } from '../types/converter.ts';

export const VideoTrimmerTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [outputFormat, setOutputFormat] = useState<VideoFormat>('mp4');
  const [resolution, setResolution] = useState<'original' | '720p' | '480p'>('original');

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [trimmedBlob, setTrimmedBlob] = useState<Blob | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      const url = URL.createObjectURL(selected);
      setVideoUrl(url);
      setTrimmedBlob(null);
      setStartTime(0);
      setCurrentTime(0);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      const dur = videoRef.current.duration;
      setDuration(dur);
      setEndTime(dur);
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      const curr = videoRef.current.currentTime;
      setCurrentTime(curr);
      // Auto-loop within trimmed bounds during preview
      if (curr >= endTime) {
        videoRef.current.currentTime = startTime;
      }
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      if (videoRef.current.currentTime < startTime || videoRef.current.currentTime >= endTime) {
        videoRef.current.currentTime = startTime;
      }
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  const setStartAtCurrent = () => {
    if (currentTime < endTime) {
      setStartTime(currentTime);
    }
  };

  const setEndAtCurrent = () => {
    if (currentTime > startTime) {
      setEndTime(currentTime);
    }
  };

  const seekTo = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const formatTimecode = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${ms}`;
  };

  const handleTrimVideo = async () => {
    if (!file) return;
    setIsProcessing(true);
    setProgressPct(5);
    setProgressMsg('Iniciando corte de vídeo...');

    try {
      const options = createDefaultOptions(outputFormat);
      options.videoTrimStart = startTime;
      options.videoTrimEnd = endTime;
      options.videoResolution = resolution;
      options.videoMute = isMuted;

      const res = await convertVideo(file, outputFormat, options, (p, msg) => {
        setProgressPct(p);
        if (msg) setProgressMsg(msg);
      });

      setTrimmedBlob(res.blob);
      setProgressMsg('Corte finalizado com sucesso!');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Falha ao cortar vídeo');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDownload = () => {
    if (!trimmedBlob || !file) return;
    const base = file.name.replace(/\.[^/.]+$/, '');
    downloadBlob(trimmedBlob, `${base}_cortado.${outputFormat}`);
  };

  const clipDuration = Math.max(0, endTime - startTime);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-violet-50 dark:bg-violet-950/50 text-violet-600 dark:text-violet-400 flex items-center justify-center">
          <Scissors className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Cortador de Vídeo (Video Trimmer)
          </h2>
          <p className="text-xs text-slate-500">
            Corte trechos indesejados, reduza a duração e salve em MP4, WebM ou GIF animado
          </p>
        </div>
      </div>

      {!file ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-violet-500 dark:hover:border-violet-500 rounded-2xl p-10 text-center cursor-pointer transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <Film className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Selecione um vídeo para cortar
          </h3>
          <p className="text-xs text-slate-500 mt-1">MP4, WebM, MOV, AVI (processamento 100% no navegador)</p>
          <button
            type="button"
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-violet-600 hover:bg-violet-700 rounded-lg pointer-events-none"
          >
            Escolher Vídeo
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Video Player */}
          <div className="relative bg-black rounded-xl overflow-hidden aspect-video max-h-[380px] mx-auto flex items-center justify-center shadow-md">
            <video
              ref={videoRef}
              src={videoUrl}
              onLoadedMetadata={handleLoadedMetadata}
              onTimeUpdate={handleTimeUpdate}
              className="w-full h-full object-contain"
            />

            {/* Play Overlay Button */}
            <button
              onClick={togglePlay}
              className="absolute inset-0 m-auto w-14 h-14 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-xs transition-transform hover:scale-110 shadow-lg"
            >
              {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 translate-x-0.5" />}
            </button>
          </div>

          {/* Scrubber & Trimmer Timeline */}
          <div className="space-y-3 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700/60">
            <div className="flex items-center justify-between text-xs font-mono font-medium text-slate-600 dark:text-slate-300">
              <span className="text-violet-600 dark:text-violet-400 font-bold">
                Início: {formatTimecode(startTime)}
              </span>
              <span>Posição Atual: {formatTimecode(currentTime)}</span>
              <span className="text-violet-600 dark:text-violet-400 font-bold">
                Fim: {formatTimecode(endTime)}
              </span>
            </div>

            {/* Interactive Timeline Range */}
            <div className="relative w-full py-2">
              <input
                type="range"
                min="0"
                max={duration || 100}
                step="0.05"
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="w-full accent-violet-600 cursor-pointer"
              />
            </div>

            {/* Quick Marker Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-700/60 text-xs">
              <div className="flex items-center gap-2">
                <button
                  onClick={setStartAtCurrent}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Definir Início no Ponto Atual
                </button>
                <button
                  onClick={setEndAtCurrent}
                  className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                >
                  Definir Fim no Ponto Atual
                </button>
                <button
                  onClick={() => {
                    setStartTime(0);
                    setEndTime(duration);
                    seekTo(0);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  title="Resetar cortes"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="text-slate-500">Duração do corte:</span>
                <span className="font-bold text-violet-600 dark:text-violet-400">
                  {formatTimecode(clipDuration)}
                </span>
              </div>
            </div>
          </div>

          {/* Export Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 block">
                Formato de Saída
              </label>
              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as VideoFormat)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"
              >
                <option value="mp4">MP4 Vídeo (Universal)</option>
                <option value="webm">WebM Vídeo (Super leve)</option>
                <option value="gif">GIF Animado</option>
                <option value="mp3">Extrair Áudio (MP3)</option>
                <option value="wav">Extrair Áudio (WAV sem perda)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 block">
                Resolução
              </label>
              <select
                value={resolution}
                onChange={(e) => setResolution(e.target.value as any)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"
              >
                <option value="original">Resolução Original</option>
                <option value="720p">720p HD (Mais leve)</option>
                <option value="480p">480p SD (Compacto)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 block">
                Áudio
              </label>
              <button
                type="button"
                onClick={() => setIsMuted(!isMuted)}
                className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs rounded-lg border font-medium transition-colors ${
                  isMuted
                    ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/40 text-rose-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{isMuted ? 'Mudo (Sem som)' : 'Manter Áudio Original'}</span>
              </button>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">
              Arquivo: <span className="font-semibold text-slate-700 dark:text-slate-300">{file.name}</span> ({formatFileSize(file.size)})
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setFile(null)}
                className="px-4 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                Trocar Vídeo
              </button>

              {trimmedBlob ? (
                <button
                  onClick={handleDownload}
                  className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Baixar Vídeo Cortado ({formatFileSize(trimmedBlob.size)})</span>
                </button>
              ) : (
                <button
                  onClick={handleTrimVideo}
                  disabled={isProcessing}
                  className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-violet-600 hover:bg-violet-700 active:bg-violet-800 rounded-xl shadow-xs transition-colors disabled:opacity-50"
                >
                  {isProcessing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{progressMsg || `Cortando (${progressPct}%)...`}</span>
                    </>
                  ) : (
                    <>
                      <Scissors className="w-4 h-4" />
                      <span>Cortar e Exportar</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
