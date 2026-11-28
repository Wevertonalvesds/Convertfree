import { ConversionOptions, VideoFormat } from '../types/converter.ts';
import { GifEncoder } from './gifEncoder.ts';
import { convertAudio } from './audioConverter.ts';

/**
 * Loads a video file into an HTMLVideoElement and retrieves its dimensions and duration
 */
export function loadVideo(file: File): Promise<HTMLVideoElement> {
  return new Promise((resolve, reject) => {
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    const url = URL.createObjectURL(file);
    video.src = url;

    video.onloadedmetadata = () => {
      resolve(video);
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar o vídeo. Verifique se o formato é suportado pelo navegador.'));
    };
  });
}

/**
 * Converts a video into an animated GIF file frame-by-frame
 */
async function videoToGif(
  video: HTMLVideoElement,
  options: ConversionOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<Blob> {
  const fps = options.videoGifFps || 10;
  const frameInterval = 1 / fps;
  const startTime = options.videoTrimStart || 0;
  const maxDuration = Math.min(15, (options.videoTrimEnd || video.duration) - startTime);
  const endTime = startTime + maxDuration;

  // Scale down for GIF efficiency (e.g., max 480px width)
  const maxWidth = 480;
  let targetWidth = video.videoWidth || 640;
  let targetHeight = video.videoHeight || 360;

  if (targetWidth > maxWidth) {
    const ratio = targetHeight / targetWidth;
    targetWidth = maxWidth;
    targetHeight = Math.round(targetWidth * ratio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;

  const encoder = new GifEncoder(targetWidth, targetHeight, 0);
  const totalFrames = Math.max(1, Math.floor(maxDuration * fps));
  let frameCount = 0;

  for (let time = startTime; time < endTime; time += frameInterval) {
    // Seek video
    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
      video.currentTime = time;
    });

    ctx.drawImage(video, 0, 0, targetWidth, targetHeight);
    const imageData = ctx.getImageData(0, 0, targetWidth, targetHeight);
    encoder.addFrame(imageData, Math.round(frameInterval * 1000));

    frameCount++;
    const progress = Math.round((frameCount / totalFrames) * 85);
    onProgress?.(progress, `Renderizando quadro ${frameCount}/${totalFrames} do GIF...`);
  }

  onProgress?.(90, 'Comprimindo e gerando GIF animado final...');
  const gifBlob = encoder.render();
  return gifBlob;
}

/**
 * Transcodes video using Canvas Stream and MediaRecorder
 */
async function transcodeVideo(
  video: HTMLVideoElement,
  targetFormat: 'webm' | 'mp4',
  options: ConversionOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<{ blob: Blob; mimeType: string }> {
  // Determine target dimensions
  let width = video.videoWidth;
  let height = video.videoHeight;

  if (options.videoResolution === '720p') {
    if (width > 1280 || height > 720) {
      const ratio = height / width;
      width = 1280;
      height = Math.round(width * ratio);
    }
  } else if (options.videoResolution === '480p') {
    if (width > 854 || height > 480) {
      const ratio = height / width;
      width = 854;
      height = Math.round(width * ratio);
    }
  } else if (options.videoResolution === '360p') {
    if (width > 640 || height > 360) {
      const ratio = height / width;
      width = 640;
      height = Math.round(width * ratio);
    }
  }

  // Ensure even dimensions
  width = Math.floor(width / 2) * 2;
  height = Math.floor(height / 2) * 2;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Supported mime types check
  let chosenMime = 'video/webm;codecs=vp8,opus';
  if (targetFormat === 'mp4' && MediaRecorder.isTypeSupported('video/mp4;codecs=avc1,mp4a.40.2')) {
    chosenMime = 'video/mp4;codecs=avc1,mp4a.40.2';
  } else if (targetFormat === 'mp4' && MediaRecorder.isTypeSupported('video/mp4')) {
    chosenMime = 'video/mp4';
  } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
    chosenMime = 'video/webm;codecs=vp9,opus';
  } else if (MediaRecorder.isTypeSupported('video/webm')) {
    chosenMime = 'video/webm';
  }

  const stream = canvas.captureStream(30);

  // Capture audio track if present and not muted
  if (!options.videoMute) {
    try {
      const audioCtx = new AudioContext();
      const mediaSource = audioCtx.createMediaElementSource(video);
      const dest = audioCtx.createMediaStreamDestination();
      mediaSource.connect(dest);
      mediaSource.connect(audioCtx.destination);
      dest.stream.getAudioTracks().forEach((track) => stream.addTrack(track));
    } catch {
      // Audio capture failed or already captured, proceed
    }
  }

  const recorder = new MediaRecorder(stream, {
    mimeType: chosenMime,
    videoBitsPerSecond: options.videoResolution === '360p' ? 1000000 : 2500000,
  });

  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  const startTime = options.videoTrimStart || 0;
  const duration = (options.videoTrimEnd || video.duration) - startTime;
  video.currentTime = startTime;

  const finishedPromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: chosenMime.split(';')[0] }));
    };
  });

  recorder.start(100);
  await video.play();

  let isRecording = true;
  const updateLoop = () => {
    if (!isRecording) return;
    ctx.drawImage(video, 0, 0, width, height);

    const elapsed = video.currentTime - startTime;
    const pct = Math.min(95, Math.max(5, Math.round((elapsed / duration) * 90)));
    onProgress?.(pct, `Gravando transcodificação (${Math.round(elapsed)}s/${Math.round(duration)}s)...`);

    if (video.currentTime >= startTime + duration || video.ended) {
      isRecording = false;
      video.pause();
      recorder.stop();
    } else {
      requestAnimationFrame(updateLoop);
    }
  };

  requestAnimationFrame(updateLoop);

  const finalBlob = await finishedPromise;
  return {
    blob: finalBlob,
    mimeType: chosenMime.split(';')[0],
  };
}

/**
 * Main Video Converter Entrypoint
 */
export async function convertVideo(
  file: File,
  targetFormat: VideoFormat,
  options: ConversionOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<{ blob: Blob; mimeType: string }> {
  onProgress?.(5, 'Inicializando motor de vídeo...');

  // If user wants to extract audio from video (e.g. MP4 to MP3 or WAV)
  if (targetFormat === 'wav' || targetFormat === 'mp3') {
    onProgress?.(15, 'Extraindo faixa de áudio do arquivo de vídeo...');
    const audioResult = await convertAudio(file, targetFormat, options, onProgress);
    return {
      blob: audioResult.blob,
      mimeType: audioResult.mimeType,
    };
  }

  const video = await loadVideo(file);

  if (targetFormat === 'gif') {
    onProgress?.(20, 'Convertendo vídeo para GIF animado...');
    const gifBlob = await videoToGif(video, options, onProgress);
    return {
      blob: gifBlob,
      mimeType: 'image/gif',
    };
  }

  // Video to WebM / MP4
  onProgress?.(20, `Transcodificando vídeo para .${targetFormat.toUpperCase()}...`);
  const result = await transcodeVideo(video, targetFormat === 'mp4' ? 'mp4' : 'webm', options, onProgress);
  return result;
}
