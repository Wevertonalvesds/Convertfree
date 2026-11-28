import { AudioFormat, ConversionJob, DocumentFormat, ImageFormat, VideoFormat } from '../types/converter.ts';
import { convertImage } from './imageConverter.ts';
import { convertAudio } from './audioConverter.ts';
import { convertVideo } from './videoConverter.ts';
import { convertDocument } from './documentConverter.ts';
import { generateOutputFileName } from './fileDetector.ts';

export async function executeConversion(
  job: ConversionJob,
  onProgress: (percent: number, msg?: string) => void
): Promise<{ blob: Blob; mimeType: string; convertedName: string; durationMs: number }> {
  const startTime = performance.now();
  const targetName = generateOutputFileName(job.name, job.targetFormat);

  let resultBlob: Blob;
  let resultMime: string;

  try {
    switch (job.category) {
      case 'image': {
        const res = await convertImage(job.file, job.targetFormat as ImageFormat, job.options, onProgress);
        resultBlob = res.blob;
        resultMime = res.mimeType;
        break;
      }

      case 'audio': {
        const res = await convertAudio(job.file, job.targetFormat as AudioFormat, job.options, onProgress);
        resultBlob = res.blob;
        resultMime = res.mimeType;
        break;
      }

      case 'video': {
        const res = await convertVideo(job.file, job.targetFormat as VideoFormat, job.options, onProgress);
        resultBlob = res.blob;
        resultMime = res.mimeType;
        break;
      }

      case 'document': {
        const res = await convertDocument(job.file, job.targetFormat as DocumentFormat, job.options, onProgress);
        resultBlob = res.blob;
        resultMime = res.mimeType;
        break;
      }

      default:
        throw new Error(`Categoria desconhecida: ${job.category}`);
    }

    const durationMs = Math.round(performance.now() - startTime);
    return {
      blob: resultBlob,
      mimeType: resultMime,
      convertedName: targetName,
      durationMs,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : 'Erro inesperado durante a conversão';
    throw new Error(errorMsg);
  }
}
