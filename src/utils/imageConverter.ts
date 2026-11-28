import { jsPDF } from 'jspdf';
import { ConversionOptions, ImageFormat } from '../types/converter.ts';

/**
 * Loads a File or Blob into an HTMLImageElement
 */
export function loadImage(source: File | Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(source);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(new Error('Falha ao carregar a imagem.'));
    };
    img.src = url;
  });
}

/**
 * Encodes an ImageData or canvas to a standard 24-bit uncompressed Windows BMP blob
 */
function createBmpBlob(canvas: HTMLCanvasElement): Blob {
  const ctx = canvas.getContext('2d')!;
  const width = canvas.width;
  const height = canvas.height;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  // BMP rows must be padded to a multiple of 4 bytes
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const imageSize = rowSize * height;
  const fileSize = 54 + imageSize;

  const buffer = new ArrayBuffer(fileSize);
  const view = new DataView(buffer);

  // Bitmap File Header (14 bytes)
  view.setUint16(0, 0x4d42, false); // "BM"
  view.setUint32(2, fileSize, true);
  view.setUint32(6, 0, true); // Reserved
  view.setUint32(10, 54, true); // Offset to pixel data

  // DIB Header - BITMAPINFOHEADER (40 bytes)
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // Bottom-up
  view.setUint16(26, 1, true); // Color planes
  view.setUint16(28, 24, true); // 24-bit RGB
  view.setUint32(30, 0, true); // BI_RGB (uncompressed)
  view.setUint32(34, imageSize, true);
  view.setInt32(38, 2835, true); // Horizontal resolution ~72 DPI
  view.setInt32(42, 2835, true); // Vertical resolution ~72 DPI
  view.setUint32(46, 0, true); // Colors in color table
  view.setUint32(50, 0, true); // Important color count

  // BMP stores rows bottom to top, and pixels as BGR
  let pos = 54;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      view.setUint8(pos++, b);
      view.setUint8(pos++, g);
      view.setUint8(pos++, r);
    }
    // Row padding
    for (let p = 0; p < rowSize - width * 3; p++) {
      view.setUint8(pos++, 0);
    }
  }

  return new Blob([buffer], { type: 'image/bmp' });
}

/**
 * Encodes a canvas to a valid Windows .ICO icon file with PNG payload
 */
async function createIcoBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  // Normalize canvas to typical icon sizes (e.g. 256x256 max or current size)
  const icoCanvas = document.createElement('canvas');
  const size = Math.min(256, Math.max(16, canvas.width, canvas.height));
  icoCanvas.width = size;
  icoCanvas.height = size;
  const ctx = icoCanvas.getContext('2d')!;
  
  // Center-fit image
  const scale = Math.min(size / canvas.width, size / canvas.height);
  const w = canvas.width * scale;
  const h = canvas.height * scale;
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  ctx.drawImage(canvas, x, y, w, h);

  const pngBlob = await new Promise<Blob>((res) => icoCanvas.toBlob((b) => res(b!), 'image/png'));
  const pngArrayBuffer = await pngBlob.arrayBuffer();
  const pngBytes = new Uint8Array(pngArrayBuffer);

  // ICONDIR Header: 6 bytes
  // ICONDIRENTRY: 16 bytes
  const headerSize = 6 + 16;
  const totalSize = headerSize + pngBytes.length;
  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);

  // ICONDIR
  view.setUint16(0, 0, true); // Reserved (must be 0)
  view.setUint16(2, 1, true); // Resource Type (1 for icons)
  view.setUint16(4, 1, true); // Number of images

  // ICONDIRENTRY
  view.setUint8(6, size >= 256 ? 0 : size); // Width
  view.setUint8(7, size >= 256 ? 0 : size); // Height
  view.setUint8(8, 0); // Color count
  view.setUint8(9, 0); // Reserved
  view.setUint16(10, 1, true); // Color planes
  view.setUint16(12, 32, true); // Bits per pixel
  view.setUint32(14, pngBytes.length, true); // Image data size
  view.setUint32(18, headerSize, true); // Offset to image data

  // Copy PNG bytes into the ICO file
  const outBytes = new Uint8Array(buffer);
  outBytes.set(pngBytes, headerSize);

  return new Blob([buffer], { type: 'image/x-icon' });
}

/**
 * Creates an SVG vector container wrapping the image
 */
function createSvgBlob(canvas: HTMLCanvasElement): Blob {
  const dataUrl = canvas.toDataURL('image/png');
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" 
     width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${canvas.width} ${canvas.height}">
  <title>Converted Image</title>
  <image width="${canvas.width}" height="${canvas.height}" xlink:href="${dataUrl}" />
</svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

/**
 * Main Image Converter Function
 */
export async function convertImage(
  file: File,
  targetFormat: ImageFormat,
  options: ConversionOptions,
  onProgress?: (percent: number, msg: string) => void
): Promise<{ blob: Blob; mimeType: string }> {
  onProgress?.(15, 'Carregando imagem...');
  const img = await loadImage(file);

  onProgress?.(35, 'Calculando dimensões e filtros...');
  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  // Handle Resize Modes
  if (options.imageResizeMode === 'scale' && options.imageScale) {
    targetWidth = Math.max(1, Math.round(targetWidth * options.imageScale));
    targetHeight = Math.max(1, Math.round(targetHeight * options.imageScale));
  } else if (options.imageResizeMode === 'custom') {
    if (options.imageWidth && options.imageHeight) {
      targetWidth = options.imageWidth;
      targetHeight = options.imageHeight;
    } else if (options.imageWidth) {
      const ratio = targetHeight / targetWidth;
      targetWidth = options.imageWidth;
      targetHeight = Math.round(targetWidth * ratio);
    } else if (options.imageHeight) {
      const ratio = targetWidth / targetHeight;
      targetHeight = options.imageHeight;
      targetWidth = Math.round(targetHeight * ratio);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d')!;

  // Handle transparent background replacement for formats that don't support alpha (like JPEG/BMP)
  const isOpaqueFormat = targetFormat === 'jpg' || targetFormat === 'jpeg' || targetFormat === 'bmp';
  if (isOpaqueFormat) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  // Apply visual filters
  if (options.imageFilter && options.imageFilter !== 'none') {
    if (options.imageFilter === 'grayscale') {
      ctx.filter = 'grayscale(100%)';
    } else if (options.imageFilter === 'sepia') {
      ctx.filter = 'sepia(100%)';
    } else if (options.imageFilter === 'invert') {
      ctx.filter = 'invert(100%)';
    } else if (options.imageFilter === 'contrast') {
      ctx.filter = 'contrast(150%) brightness(105%)';
    }
  }

  onProgress?.(60, 'Renderizando pixels...');
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
  ctx.filter = 'none'; // reset

  const quality = Math.min(1.0, Math.max(0.1, (options.quality || 90) / 100));

  onProgress?.(80, `Codificando formato .${targetFormat.toUpperCase()}...`);

  let resultBlob: Blob;
  let resultMime: string;

  switch (targetFormat) {
    case 'png':
      resultMime = 'image/png';
      resultBlob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/png'));
      break;

    case 'jpg':
    case 'jpeg':
      resultMime = 'image/jpeg';
      resultBlob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/jpeg', quality));
      break;

    case 'webp':
      resultMime = 'image/webp';
      resultBlob = await new Promise<Blob>((res) => canvas.toBlob((b) => res(b!), 'image/webp', quality));
      break;

    case 'avif':
      // Check AVIF canvas support, fallback to WebP/PNG if browser lacks native encoder
      resultMime = 'image/avif';
      resultBlob = await new Promise<Blob>((res) => {
        canvas.toBlob((b) => {
          if (b && b.type === 'image/avif') {
            res(b);
          } else {
            // Fallback to high-efficiency webp
            canvas.toBlob((fallbackBlob) => res(fallbackBlob!), 'image/webp', quality);
          }
        }, 'image/avif', quality);
      });
      break;

    case 'bmp':
      resultMime = 'image/bmp';
      resultBlob = createBmpBlob(canvas);
      break;

    case 'ico':
      resultMime = 'image/x-icon';
      resultBlob = await createIcoBlob(canvas);
      break;

    case 'svg':
      resultMime = 'image/svg+xml';
      resultBlob = createSvgBlob(canvas);
      break;

    case 'pdf': {
      resultMime = 'application/pdf';
      const isLandscape = targetWidth > targetHeight;
      const pdf = new jsPDF({
        orientation: isLandscape ? 'landscape' : 'portrait',
        unit: 'px',
        format: [targetWidth, targetHeight],
      });
      const imgData = canvas.toDataURL('image/jpeg', quality);
      pdf.addImage(imgData, 'JPEG', 0, 0, targetWidth, targetHeight);
      resultBlob = pdf.output('blob');
      break;
    }

    default:
      throw new Error(`Formato de imagem não suportado: ${targetFormat}`);
  }

  onProgress?.(100, 'Conversão concluída!');
  return { blob: resultBlob, mimeType: resultMime };
}
