/**
 * Lightweight, high-performance GIF89a encoder for client-side animated GIF generation.
 * Supports palette reduction, LZW compression, frame delays, and repeat loops.
 */

interface GifFrame {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  delayMs: number;
}

export class GifEncoder {
  private width: number;
  private height: number;
  private frames: GifFrame[] = [];
  private repeat: number = 0; // 0 = loop forever

  constructor(width: number, height: number, repeat: number = 0) {
    this.width = width;
    this.height = height;
    this.repeat = repeat;
  }

  public addFrame(imageData: ImageData, delayMs: number = 100) {
    this.frames.push({
      data: imageData.data,
      width: imageData.width,
      height: imageData.height,
      delayMs,
    });
  }

  public render(): Blob {
    const bytes: number[] = [];

    // Header: GIF89a
    this.writeString(bytes, 'GIF89a');

    // Logical Screen Descriptor
    this.writeWord(bytes, this.width);
    this.writeWord(bytes, this.height);
    // Packed field: GCT flag = 0 (we'll use local color tables for best per-frame quality), color res = 7, sort = 0, size = 0
    bytes.push(0x70);
    bytes.push(0); // Background color index
    bytes.push(0); // Pixel aspect ratio

    // Netscape Application Extension for Looping
    if (this.repeat >= 0) {
      bytes.push(0x21); // Extension Introducer
      bytes.push(0xff); // Application Extension Label
      bytes.push(11);   // Block Size
      this.writeString(bytes, 'NETSCAPE2.0');
      bytes.push(3);    // Sub-block data size
      bytes.push(1);    // Loop sub-block ID
      this.writeWord(bytes, this.repeat);
      bytes.push(0);    // Block Terminator
    }

    // Process each frame
    for (const frame of this.frames) {
      this.encodeFrame(bytes, frame);
    }

    // Trailer
    bytes.push(0x3b);

    return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
  }

  private encodeFrame(bytes: number[], frame: GifFrame) {
    const { palette, indexedPixels } = this.quantize(frame.data, frame.width, frame.height);

    // Graphic Control Extension
    bytes.push(0x21); // Extension Introducer
    bytes.push(0xf9); // Graphic Control Label
    bytes.push(4);    // Block Size
    // Packed: Reserved(3) + Disposal Method(3 = restore to previous/bg) + User Input(0) + Transparent Color Flag(0)
    bytes.push(0x08); // Disposal: Do not dispose / overwrite
    this.writeWord(bytes, Math.round(frame.delayMs / 10)); // Delay time in 1/100ths of second
    bytes.push(0);    // Transparent color index (unused)
    bytes.push(0);    // Block Terminator

    // Image Descriptor
    bytes.push(0x2c); // Image Separator
    this.writeWord(bytes, 0); // Image Left
    this.writeWord(bytes, 0); // Image Top
    this.writeWord(bytes, frame.width);
    this.writeWord(bytes, frame.height);

    // Local Color Table packed: LCT Flag = 1, Interlace = 0, Sort = 0, Size = 7 (256 colors)
    bytes.push(0x87);

    // Local Color Table: 256 colors * 3 bytes (R, G, B)
    for (let i = 0; i < 256; i++) {
      if (i < palette.length) {
        bytes.push(palette[i][0], palette[i][1], palette[i][2]);
      } else {
        bytes.push(0, 0, 0);
      }
    }

    // Image Data (LZW)
    this.writeLzw(bytes, indexedPixels, 8);
  }

  // Quantizes RGBA pixels into a 256-color palette and an indexed array
  private quantize(pixels: Uint8ClampedArray, width: number, height: number): { palette: number[][]; indexedPixels: number[] } {
    const totalPixels = width * height;
    const colorCounts = new Map<number, number>();

    // Sample pixels (downsample for speed if large)
    const step = Math.max(1, Math.floor(totalPixels / 10000));
    for (let i = 0; i < pixels.length; i += 4 * step) {
      // 5-bit color quantization for rapid histogram binning
      const r = pixels[i] >> 3;
      const g = pixels[i + 1] >> 3;
      const b = pixels[i + 2] >> 3;
      const key = (r << 10) | (g << 5) | b;
      colorCounts.set(key, (colorCounts.get(key) || 0) + 1);
    }

    // Sort by popularity and select top 256
    const sorted = Array.from(colorCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 256);

    const palette: number[][] = sorted.map(([key]) => {
      const r = (key >> 10) & 0x1f;
      const g = (key >> 5) & 0x1f;
      const b = key & 0x1f;
      return [(r * 255) / 31 | 0, (g * 255) / 31 | 0, (b * 255) / 31 | 0];
    });

    if (palette.length === 0) {
      palette.push([0, 0, 0], [255, 255, 255]);
    }

    // Quick palette lookup cache
    const colorCache = new Map<number, number>();
    const indexedPixels: number[] = new Array(totalPixels);

    for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const cacheKey = (r << 16) | (g << 8) | b;

      let bestIndex = colorCache.get(cacheKey);
      if (bestIndex === undefined) {
        let minDist = Infinity;
        bestIndex = 0;
        for (let j = 0; j < palette.length; j++) {
          const pr = palette[j][0];
          const pg = palette[j][1];
          const pb = palette[j][2];
          const dist = (r - pr) * (r - pr) + (g - pg) * (g - pg) + (b - pb) * (b - pb);
          if (dist < minDist) {
            minDist = dist;
            bestIndex = j;
            if (dist === 0) break;
          }
        }
        colorCache.set(cacheKey, bestIndex);
      }

      indexedPixels[p] = bestIndex;
    }

    return { palette, indexedPixels };
  }

  // LZW Encoder for GIF
  private writeLzw(bytes: number[], pixels: number[], minCodeSize: number) {
    bytes.push(minCodeSize); // Minimum code size

    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;

    let dict = new Map<string, number>();
    const resetDict = () => {
      dict.clear();
      codeSize = minCodeSize + 1;
      nextCode = eoiCode + 1;
    };

    const outBits: number[] = [];
    let bitBuffer = 0;
    let bitCount = 0;

    const emitBits = (code: number, size: number) => {
      bitBuffer |= code << bitCount;
      bitCount += size;
      while (bitCount >= 8) {
        outBits.push(bitBuffer & 0xff);
        bitBuffer >>= 8;
        bitCount -= 8;
      }
    };

    emitBits(clearCode, codeSize);

    let currentStr = String.fromCharCode(pixels[0]);

    for (let i = 1; i < pixels.length; i++) {
      const nextChar = String.fromCharCode(pixels[i]);
      const combined = currentStr + nextChar;

      if (dict.has(combined)) {
        currentStr = combined;
      } else {
        const code = currentStr.length === 1 ? currentStr.charCodeAt(0) : dict.get(currentStr)!;
        emitBits(code, codeSize);

        if (nextCode < 4096) {
          dict.set(combined, nextCode++);
          if (nextCode >= (1 << codeSize) && codeSize < 12) {
            codeSize++;
          }
        } else {
          emitBits(clearCode, codeSize);
          resetDict();
        }

        currentStr = nextChar;
      }
    }

    const lastCode = currentStr.length === 1 ? currentStr.charCodeAt(0) : dict.get(currentStr)!;
    emitBits(lastCode, codeSize);
    emitBits(eoiCode, codeSize);

    if (bitCount > 0) {
      outBits.push(bitBuffer & 0xff);
    }

    // Write sub-blocks of max 254 bytes
    let offset = 0;
    while (offset < outBits.length) {
      const blockSize = Math.min(254, outBits.length - offset);
      bytes.push(blockSize);
      for (let i = 0; i < blockSize; i++) {
        bytes.push(outBits[offset + i]);
      }
      offset += blockSize;
    }
    bytes.push(0); // Block terminator
  }

  private writeWord(bytes: number[], val: number) {
    bytes.push(val & 0xff);
    bytes.push((val >> 8) & 0xff);
  }

  private writeString(bytes: number[], str: string) {
    for (let i = 0; i < str.length; i++) {
      bytes.push(str.charCodeAt(i));
    }
  }
}
