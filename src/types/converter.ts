export type FileCategory = 'image' | 'video' | 'audio' | 'document';

export type ImageFormat = 'png' | 'jpg' | 'jpeg' | 'webp' | 'avif' | 'bmp' | 'ico' | 'svg' | 'pdf';
export type AudioFormat = 'wav' | 'mp3' | 'ogg' | 'webm' | 'aac' | 'flac';
export type VideoFormat = 'webm' | 'mp4' | 'gif' | 'wav' | 'mp3';
export type DocumentFormat = 'pdf' | 'txt' | 'md' | 'html' | 'csv' | 'json' | 'xml' | 'rtf';

export type OutputFormat = ImageFormat | AudioFormat | VideoFormat | DocumentFormat;

export interface ConversionOptions {
  // Common
  quality: number; // 0.1 to 1.0 (or 10 to 100)
  outputFormat: OutputFormat;
  
  // Image options
  imageResizeMode?: 'original' | 'custom' | 'scale';
  imageScale?: number; // 0.25, 0.5, 0.75, 1
  imageWidth?: number;
  imageHeight?: number;
  imageKeepAspectRatio?: boolean;
  imageFilter?: 'none' | 'grayscale' | 'sepia' | 'invert' | 'contrast';
  
  // Audio options
  audioBitrate?: number; // 64, 128, 192, 320 kbps
  audioSampleRate?: number; // 22050, 44100, 48000
  audioChannels?: 1 | 2; // mono, stereo
  audioVolume?: number; // 0.5 to 2.0
  audioTrimStart?: number; // seconds
  audioTrimEnd?: number; // seconds

  // Video options
  videoResolution?: 'original' | '1080p' | '720p' | '480p' | '360p';
  videoGifFps?: number; // 5, 10, 15, 20
  videoTrimStart?: number;
  videoTrimEnd?: number;
  videoSpeed?: number; // 0.5, 1, 1.5, 2
  videoMute?: boolean;

  // Document options
  docPageFormat?: 'a4' | 'letter';
  docOrientation?: 'portrait' | 'landscape';
  docFontSize?: number;
  docCsvDelimiter?: ',' | ';' | '\t';
  docPrettyJson?: boolean;
}

export interface ConversionJob {
  id: string;
  file: File;
  name: string;
  originalExtension: string;
  originalSize: number;
  category: FileCategory;
  mimeType: string;
  previewUrl?: string;
  
  // Conversion state
  targetFormat: OutputFormat;
  options: ConversionOptions;
  status: 'idle' | 'converting' | 'completed' | 'error';
  progress: number; // 0 - 100
  statusMessage?: string;
  
  // Output result
  convertedBlob?: Blob;
  convertedUrl?: string;
  convertedSize?: number;
  convertedName?: string;
  error?: string;
  durationMs?: number;
}

export interface CategoryInfo {
  id: FileCategory;
  name: string;
  label: string;
  icon: string;
  description: string;
  supportedInput: string[];
  supportedOutput: OutputFormat[];
}
