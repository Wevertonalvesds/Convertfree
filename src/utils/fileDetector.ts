import JSZip from 'jszip';
import {
  AudioFormat,
  CategoryInfo,
  ConversionJob,
  ConversionOptions,
  DocumentFormat,
  FileCategory,
  ImageFormat,
  OutputFormat,
  VideoFormat,
} from '../types/converter.ts';

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'image',
    name: 'Imagens',
    label: 'Fotos & Ilustrações',
    icon: 'Image',
    description: 'Converta entre PNG, JPG, WebP, AVIF, BMP, ICO, SVG e PDF com redimensionamento e filtros.',
    supportedInput: ['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'bmp', 'ico', 'svg', 'heic', 'tiff'],
    supportedOutput: ['webp', 'png', 'jpg', 'avif', 'bmp', 'ico', 'pdf', 'svg'],
  },
  {
    id: 'audio',
    name: 'Áudio',
    label: 'Músicas & Voz',
    icon: 'Music',
    description: 'Converta faixas para WAV, MP3, OGG, WebM, ajuste taxa de amostragem, volume e canais.',
    supportedInput: ['mp3', 'wav', 'ogg', 'aac', 'm4a', 'flac', 'webm', 'wma', 'opus'],
    supportedOutput: ['mp3', 'wav', 'ogg', 'webm', 'flac'],
  },
  {
    id: 'video',
    name: 'Vídeo',
    label: 'Clipes & Animações',
    icon: 'Video',
    description: 'Converta clipes para MP4, WebM, extraia áudio para MP3/WAV ou crie GIFs animados.',
    supportedInput: ['mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv', '3gp', 'm4v'],
    supportedOutput: ['webm', 'mp4', 'gif', 'mp3', 'wav'],
  },
  {
    id: 'document',
    name: 'Documentos',
    label: 'Textos & Planilhas',
    icon: 'FileText',
    description: 'Converta entre PDF, TXT, Markdown, HTML, CSV, JSON, XML e RTF instantaneamente.',
    supportedInput: ['txt', 'md', 'html', 'csv', 'json', 'xml', 'rtf', 'pdf', 'log'],
    supportedOutput: ['pdf', 'txt', 'md', 'html', 'csv', 'json', 'xml', 'rtf'],
  },
];

export const FORMAT_DESCRIPTIONS: Record<string, string> = {
  // Images
  webp: 'Moderno e leve para web (alta compressão)',
  png: 'Sem perdas com transparência alfa',
  jpg: 'Padrão universal para fotos e impressão',
  avif: 'Próxima geração de máxima compressão',
  bmp: 'Bitmap descompactado para compatibilidade legado',
  ico: 'Ícone de aplicativo e favicons (16 a 256px)',
  svg: 'Container vetorial escalável',
  // Audio
  mp3: 'Padrão global universal para qualquer player',
  wav: 'Áudio de estúdio Linear PCM sem perda (16-bit)',
  ogg: 'Codec Opus eficiente de código aberto',
  webm: 'Áudio moderno otimizado para navegador',
  flac: 'Áudio sem perdas para audiófilos',
  // Video
  mp4: 'Compatibilidade com smartphones e smart TVs',
  gif: 'Animação para redes sociais e apresentações',
  // Document
  pdf: 'Documento pronto para impressão e assinatura',
  html: 'Página da web estruturada com estilização',
  md: 'Markdown formatado para GitHub e notas',
  txt: 'Texto simples sem formatação',
  csv: 'Tabela separada por vírgula para Excel e Sheets',
  json: 'Dados estruturados para desenvolvedores e APIs',
  xml: 'Estrutura hierárquica para bancos e integrações',
  rtf: 'Rich Text Format com suporte a processadores de texto',
};

/**
 * Detects the category of a file based on name and MIME type
 */
export function detectCategory(file: File): FileCategory {
  const extension = getFileExtension(file.name).toLowerCase();
  const mime = file.type.toLowerCase();

  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'avif', 'gif', 'bmp', 'ico', 'svg', 'heic', 'tiff'].includes(extension)) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'avi', 'mkv', 'flv', 'wmv', '3gp', 'm4v'].includes(extension)) {
    return 'video';
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'ogg', 'aac', 'm4a', 'flac', 'opus', 'wma'].includes(extension)) {
    return 'audio';
  }
  return 'document';
}

/**
 * Extracts extension without dot
 */
export function getFileExtension(filename: string): string {
  const parts = filename.split('.');
  if (parts.length <= 1) return '';
  return parts[parts.length - 1].toLowerCase();
}

/**
 * Provides a smart default target format
 */
export function getDefaultTargetFormat(category: FileCategory, currentExt: string): OutputFormat {
  const ext = currentExt.toLowerCase();
  switch (category) {
    case 'image':
      if (ext === 'png') return 'webp';
      if (ext === 'jpg' || ext === 'jpeg') return 'webp';
      if (ext === 'webp') return 'png';
      return 'webp';

    case 'audio':
      if (ext === 'wav') return 'mp3';
      return 'wav';

    case 'video':
      return 'webm';

    case 'document':
      if (ext === 'csv') return 'json';
      if (ext === 'json') return 'csv';
      if (ext === 'md') return 'pdf';
      if (ext === 'txt') return 'pdf';
      return 'pdf';
  }
}

/**
 * Returns available target formats for a given category
 */
export function getAvailableTargetFormats(category: FileCategory, currentExt: string): OutputFormat[] {
  const ext = currentExt.toLowerCase();
  switch (category) {
    case 'image':
      return ['webp', 'png', 'jpg', 'avif', 'bmp', 'ico', 'pdf', 'svg'].filter((f) => f !== ext) as ImageFormat[];
    case 'audio':
      return ['mp3', 'wav', 'ogg', 'webm', 'flac'].filter((f) => f !== ext) as AudioFormat[];
    case 'video':
      return ['webm', 'mp4', 'gif', 'mp3', 'wav'] as VideoFormat[];
    case 'document':
      return ['pdf', 'txt', 'md', 'html', 'csv', 'json', 'xml', 'rtf'].filter((f) => f !== ext) as DocumentFormat[];
  }
}

/**
 * Formats byte size into human readable string
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/**
 * Generates an output filename with new extension
 */
export function generateOutputFileName(originalName: string, targetFormat: string): string {
  const baseName = originalName.replace(/\.[^/.]+$/, '');
  return `${baseName}.${targetFormat}`;
}

/**
 * Creates default options for a category
 */
export function createDefaultOptions(targetFormat: OutputFormat): ConversionOptions {
  return {
    quality: 90,
    outputFormat: targetFormat,
    imageResizeMode: 'original',
    imageScale: 1,
    imageFilter: 'none',
    audioBitrate: 192,
    audioSampleRate: 44100,
    audioChannels: 2,
    audioVolume: 1.0,
    videoResolution: 'original',
    videoGifFps: 10,
    docPageFormat: 'a4',
    docOrientation: 'portrait',
    docFontSize: 11,
    docCsvDelimiter: ',',
    docPrettyJson: true,
  };
}

/**
 * Downloads a single converted Blob with a filename
 */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Bundles multiple converted jobs into a single ZIP archive and triggers download
 */
export async function downloadAllAsZip(
  jobs: ConversionJob[],
  zipName: string = 'arquivos_convertidos.zip',
  onProgress?: (percent: number) => void
): Promise<void> {
  const completedJobs = jobs.filter((j) => j.status === 'completed' && j.convertedBlob);
  if (completedJobs.length === 0) return;

  if (completedJobs.length === 1) {
    const single = completedJobs[0];
    downloadBlob(single.convertedBlob!, single.convertedName || `convertido.${single.targetFormat}`);
    return;
  }

  const zip = new JSZip();

  // Handle duplicate names gracefully
  const usedNames = new Set<string>();

  for (let i = 0; i < completedJobs.length; i++) {
    const job = completedJobs[i];
    let name = job.convertedName || `${job.name.replace(/\.[^/.]+$/, '')}.${job.targetFormat}`;
    if (usedNames.has(name)) {
      const ext = name.split('.').pop();
      const base = name.replace(/\.[^/.]+$/, '');
      name = `${base}_(${i + 1}).${ext}`;
    }
    usedNames.add(name);
    zip.file(name, job.convertedBlob!);
  }

  onProgress?.(50);
  const content = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }, (metadata) => {
    onProgress?.(Math.round(metadata.percent));
  });

  downloadBlob(content, zipName);
}
