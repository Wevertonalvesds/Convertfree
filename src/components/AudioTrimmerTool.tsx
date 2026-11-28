import React, { useState, useRef, useEffect } from 'react';
import { Music, Scissors, Play, Pause, Download, Loader2, RotateCcw, Volume2, Sparkles } from 'lucide-react';
import { convertAudio, extractWaveformData } from '../utils/audioConverter.ts';
import { createDefaultOptions, downloadBlob, formatFileSize } from '../utils/fileDetector.ts';
import { AudioFormat } from '../types/converter.ts';

export const AudioTrimmerTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [duration, setDuration] = useState<number>(0);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [startTime, setStartTime] = useState<number>(0);
  const [endTime, setEndTime] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [waveform, setWaveform] = useState<number[]>([]);
  const [outputFormat, setOutputFormat] = useState<AudioFormat>('mp3');
  const [volume, setVolume] = useState<number>(1.0);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [trimmedBlob, setTrimmedBlob] = useState<Blob | null>(null);

  const audioRef = useRef<HTMLAudioElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);
      const url = URL.createObjectURL(selected);
      setAudioUrl(url);
      setTrimmedBlob(null);
      setStartTime(0);
      setCurrentTime(0);

      // Extract waveform peaks for visualization
      try {
        const arrayBuf = await selected.arrayBuffer();
        const audioCtx = new AudioContext();
        const decoded = await audioCtx.decodeAudioData(arrayBuf);
        const peaks = extractWaveformData(decoded, 80);
        setWaveform(peaks);
        setDuration(decoded.duration);
        setEndTime(decoded.duration);
        await audioCtx.close();
      } catch {
        // Fallback default waveform if decode fails
        setWaveform(new Array(80).fill(0.3));
      }
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      const curr = audioRef.current.currentTime;
      setCurrentTime(curr);
      if (curr >= endTime) {
        audioRef.current.currentTime = startTime;
        if (!audioRef.current.loop) {
          audioRef.current.pause();
          setIsPlaying(false);
        }
      }
    }
  };

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      if (audioRef.current.currentTime < startTime || audioRef.current.currentTime >= endTime) {
        audioRef.current.currentTime = startTime;
      }
      audioRef.current.play();
      setIsPlaying(true);
    }
  };

  const seekTo = (time: number) => {
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const formatTimecode = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 10);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${ms}`;
  };

  const handleTrimAudio = async () => {
    if (!file) return;
    setIsProcessing(true);
    setProgressPct(10);
    setProgressMsg('Iniciando corte de áudio...');

    try {
      const options = createDefaultOptions(outputFormat);
      options.audioTrimStart = startTime;
      options.audioTrimEnd = endTime;
      options.audioVolume = volume;

      const res = await convertAudio(file, outputFormat, options, (p, msg) => {
        setProgressPct(p);
        if (msg) setProgressMsg(msg);
      });

      setTrimmedBlob(res.blob);
      setProgressMsg('Áudio cortado com sucesso!');
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Falha ao cortar áudio');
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
        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
          <Scissors className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Cortador de Áudio & Músicas (Audio Cutter)
          </h2>
          <p className="text-xs text-slate-500">
            Apare faixas, crie toques de celular e exporte em MP3, WAV ou OGG com alta fidelidade
          </p>
        </div>
      </div>

      {!file ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-amber-500 dark:hover:border-amber-500 rounded-2xl p-10 text-center cursor-pointer transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <Music className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Selecione uma faixa de áudio para cortar
          </h3>
          <p className="text-xs text-slate-500 mt-1">MP3, WAV, AAC, M4A, OGG, FLAC</p>
          <button
            type="button"
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg pointer-events-none"
          >
            Escolher Áudio
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          <audio
            ref={audioRef}
            src={audioUrl}
            onTimeUpdate={handleTimeUpdate}
            onEnded={() => setIsPlaying(false)}
            className="hidden"
          />

          {/* Waveform Visualizer Area */}
          <div className="bg-slate-950 p-6 rounded-2xl border border-slate-800 text-white shadow-inner">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <button
                  onClick={togglePlay}
                  className="w-10 h-10 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center transition-transform hover:scale-105"
                >
                  {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current translate-x-0.5" />}
                </button>
                <div>
                  <h4 className="text-xs font-bold truncate max-w-sm">{file.name}</h4>
                  <span className="text-[11px] font-mono text-slate-400">
                    {formatTimecode(currentTime)} / {formatTimecode(duration)}
                  </span>
                </div>
              </div>

              <div className="text-right font-mono text-xs text-amber-400">
                Trecho Selecionado: {formatTimecode(clipDuration)}
              </div>
            </div>

            {/* Visual Waveform Bars */}
            <div className="relative h-24 flex items-center gap-1 overflow-hidden px-2">
              {waveform.map((peak, idx) => {
                const fraction = idx / waveform.length;
                const barTime = fraction * duration;
                const isSelected = barTime >= startTime && barTime <= endTime;
                const isPassed = barTime <= currentTime;

                return (
                  <div
                    key={idx}
                    onClick={() => seekTo(barTime)}
                    className="flex-1 h-full flex items-center justify-center cursor-pointer group py-1"
                  >
                    <div
                      style={{ height: `${Math.max(12, peak * 90)}%` }}
                      className={`w-full rounded-full transition-colors ${
                        isSelected
                          ? isPassed
                            ? 'bg-amber-400'
                            : 'bg-amber-500/80 group-hover:bg-amber-300'
                          : 'bg-slate-700/60 group-hover:bg-slate-600'
                      }`}
                    />
                  </div>
                );
              })}
            </div>

            {/* Scrubber slider */}
            <div className="mt-3">
              <input
                type="range"
                min="0"
                max={duration || 100}
                step="0.05"
                value={currentTime}
                onChange={(e) => seekTo(Number(e.target.value))}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Time Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 dark:bg-slate-800/50 p-4 rounded-xl border border-slate-200 dark:border-slate-700">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex justify-between">
                <span>Início do Corte</span>
                <span className="font-mono text-amber-600 font-bold">{formatTimecode(startTime)}</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="0"
                  max={Math.max(0, endTime - 0.5)}
                  step="0.1"
                  value={startTime}
                  onChange={(e) => setStartTime(Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <button
                  onClick={() => setStartTime(currentTime)}
                  className="px-2 py-1 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Aqui
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 flex justify-between">
                <span>Fim do Corte</span>
                <span className="font-mono text-amber-600 font-bold">{formatTimecode(endTime)}</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={Math.min(duration, startTime + 0.5)}
                  max={duration || 100}
                  step="0.1"
                  value={endTime}
                  onChange={(e) => setEndTime(Number(e.target.value))}
                  className="w-full accent-amber-600 cursor-pointer"
                />
                <button
                  onClick={() => setEndTime(currentTime)}
                  className="px-2 py-1 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-300 whitespace-nowrap"
                >
                  Aqui
                </button>
              </div>
            </div>
          </div>

          {/* Export Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 block">
                Formato de Saída
              </label>
              <select
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value as AudioFormat)}
                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-medium"
              >
                <option value="mp3">MP3 (Universal para reprodutores)</option>
                <option value="wav">WAV (Sem perdas - Áudio Original)</option>
                <option value="ogg">OGG Opus (Super comprimido)</option>
                <option value="flac">FLAC (Lossless)</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1 flex justify-between">
                <span>Ajuste de Volume</span>
                <span className="font-mono text-amber-600 font-bold">{Math.round(volume * 100)}%</span>
              </label>
              <input
                type="range"
                min="0.5"
                max="2.0"
                step="0.1"
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="w-full accent-amber-600 cursor-pointer py-2"
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              onClick={() => setFile(null)}
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
            >
              Trocar Faixa de Áudio
            </button>

            {trimmedBlob ? (
              <button
                onClick={handleDownload}
                className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Áudio Cortado ({formatFileSize(trimmedBlob.size)})</span>
              </button>
            ) : (
              <button
                onClick={handleTrimAudio}
                disabled={isProcessing}
                className="flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 active:bg-amber-800 rounded-xl shadow-xs transition-colors disabled:opacity-50"
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{progressMsg || `Cortando (${progressPct}%)...`}</span>
                  </>
                ) : (
                  <>
                    <Scissors className="w-4 h-4" />
                    <span>Cortar e Salvar Áudio</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
