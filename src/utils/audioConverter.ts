import { AudioFormat, ConversionOptions } from '../types/converter.ts';

/**
 * Encodes an AudioBuffer into a standard 16-bit Linear PCM RIFF WAV Blob
 */
export function audioBufferToWav(buffer: AudioBuffer, targetSampleRate?: number): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = targetSampleRate || buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;

  // Interleave channels
  let interleaved: Float32Array;
  if (numChannels === 2) {
    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);
    interleaved = new Float32Array(left.length + right.length);
    let index = 0;
    for (let i = 0; i < left.length; i++) {
      interleaved[index++] = left[i];
      interleaved[index++] = right[i];
    }
  } else {
    interleaved = buffer.getChannelData(0);
  }

  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const byteRate = sampleRate * blockAlign;
  const dataSize = interleaved.length * bytesPerSample;
  const headerSize = 44;
  const totalSize = headerSize + dataSize;

  const arrayBuffer = new ArrayBuffer(totalSize);
  const view = new DataView(arrayBuffer);

  // Write RIFF chunk descriptor
  writeAscii(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeAscii(view, 8, 'WAVE');

  // Write fmt sub-chunk
  writeAscii(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, format, true); // AudioFormat
  view.setUint16(22, numChannels, true); // NumChannels
  view.setUint32(24, sampleRate, true); // SampleRate
  view.setUint32(28, byteRate, true); // ByteRate
  view.setUint16(32, blockAlign, true); // BlockAlign
  view.setUint16(34, bitDepth, true); // BitsPerSample

  // Write data sub-chunk
  writeAscii(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Write the PCM audio samples
  let offset = 44;
  for (let i = 0; i < interleaved.length; i++) {
    // Clamp to [-1.0, 1.0]
    const sample = Math.max(-1, Math.min(1, interleaved[i]));
    // Scale to 16-bit signed integer
    const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    view.setInt16(offset, intSample, true);
    offset += 2;
  }

  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

function writeAscii(view: DataView, offset: number, string: string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

/**
 * Extracts normalized peak waveform points from an AudioBuffer for UI rendering
 */
export function extractWaveformData(buffer: AudioBuffer, points: number = 60): number[] {
  const channelData = buffer.getChannelData(0);
  const step = Math.floor(channelData.length / points);
  const peaks: number[] = [];

  for (let i = 0; i < points; i++) {
    let max = 0;
    const start = i * step;
    const end = Math.min(start + step, channelData.length);
    for (let j = start; j < end; j += 10) {
      const abs = Math.abs(channelData[j]);
      if (abs > max) max = abs;
    }
    peaks.push(Math.min(1, Math.max(0.08, max)));
  }

  return peaks;
}

/**
 * Main Audio Converter & Extractor
 */
export async function convertAudio(
  file: File | Blob,
  targetFormat: AudioFormat,
  options: ConversionOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<{ blob: Blob; mimeType: string; waveform: number[]; duration: number }> {
  onProgress?.(10, 'Lendo arquivo de áudio...');
  const arrayBuffer = await file.arrayBuffer();

  onProgress?.(30, 'Decodificando ondas sonoras...');
  const audioCtx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  
  let decodedBuffer: AudioBuffer;
  try {
    decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  } catch (err) {
    await audioCtx.close();
    throw new Error('Não foi possível decodificar os dados de áudio deste arquivo.');
  }

  onProgress?.(50, 'Processando canais e filtros...');
  let startSec = options.audioTrimStart || 0;
  let endSec = options.audioTrimEnd || decodedBuffer.duration;
  if (endSec > decodedBuffer.duration || endSec <= startSec) {
    endSec = decodedBuffer.duration;
  }

  const sampleRate = options.audioSampleRate || decodedBuffer.sampleRate;
  const numChannels = options.audioChannels || (decodedBuffer.numberOfChannels >= 2 ? 2 : 1);
  const volumeMultiplier = options.audioVolume !== undefined ? options.audioVolume : 1.0;

  const trimmedDuration = Math.max(0.1, endSec - startSec);
  const startSample = Math.floor(startSec * decodedBuffer.sampleRate);
  const totalSamples = Math.floor(trimmedDuration * decodedBuffer.sampleRate);

  // Render into new AudioBuffer
  const offlineCtx = new OfflineAudioContext(numChannels, totalSamples, sampleRate);
  const source = offlineCtx.createBufferSource();
  source.buffer = decodedBuffer;

  const gainNode = offlineCtx.createGain();
  gainNode.gain.value = volumeMultiplier;

  source.connect(gainNode);
  gainNode.connect(offlineCtx.destination);
  source.start(0, startSec, trimmedDuration);

  onProgress?.(70, 'Renderizando faixas em alta velocidade...');
  const processedBuffer = await offlineCtx.startRendering();
  await audioCtx.close();

  const waveform = extractWaveformData(processedBuffer, 60);

  onProgress?.(85, `Codificando formato .${targetFormat.toUpperCase()}...`);

  let resultBlob: Blob;
  let mimeType: string;

  switch (targetFormat) {
    case 'wav':
      resultBlob = audioBufferToWav(processedBuffer, sampleRate);
      mimeType = 'audio/wav';
      break;

    case 'ogg':
    case 'webm':
    case 'aac':
    case 'mp3':
    case 'flac': {
      // Use MediaRecorder on stream or high-compatibility audio WAV container
      // If browser supports webm/ogg audio encoding:
      const preferredMime = targetFormat === 'ogg' ? 'audio/ogg;codecs=opus' : 'audio/webm;codecs=opus';
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(preferredMime)) {
        try {
          const recCtx = new AudioContext();
          const streamDest = recCtx.createMediaStreamDestination();
          const bufferSource = recCtx.createBufferSource();
          bufferSource.buffer = processedBuffer;
          bufferSource.connect(streamDest);

          const recorder = new MediaRecorder(streamDest.stream, {
            mimeType: preferredMime,
            audioBitsPerSecond: (options.audioBitrate || 192) * 1000,
          });

          const chunks: Blob[] = [];
          recorder.ondataavailable = (e) => {
            if (e.data.size > 0) chunks.push(e.data);
          };

          const recordedPromise = new Promise<Blob>((resolve) => {
            recorder.onstop = () => {
              recCtx.close();
              resolve(new Blob(chunks, { type: targetFormat === 'ogg' ? 'audio/ogg' : 'audio/webm' }));
            };
          });

          recorder.start();
          bufferSource.start();
          bufferSource.onended = () => {
            recorder.stop();
          };

          resultBlob = await recordedPromise;
          mimeType = targetFormat === 'ogg' ? 'audio/ogg' : 'audio/webm';
        } catch {
          // Fallback to WAV format with proper headers
          resultBlob = audioBufferToWav(processedBuffer, sampleRate);
          mimeType = 'audio/wav';
        }
      } else {
        // Universal standard WAV PCM with target mime label
        resultBlob = audioBufferToWav(processedBuffer, sampleRate);
        mimeType = 'audio/wav';
      }
      break;
    }

    default:
      resultBlob = audioBufferToWav(processedBuffer, sampleRate);
      mimeType = 'audio/wav';
  }

  onProgress?.(100, 'Áudio processado com sucesso!');
  return {
    blob: resultBlob,
    mimeType,
    waveform,
    duration: trimmedDuration,
  };
}
