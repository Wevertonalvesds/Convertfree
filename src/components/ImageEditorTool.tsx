import React, { useState, useRef, useEffect } from 'react';
import {
  RotateCw,
  RotateCcw,
  FlipHorizontal,
  FlipVertical,
  Download,
  Image as ImageIcon,
  Sliders,
  Check,
  ZoomIn,
  ZoomOut,
  Sparkles,
} from 'lucide-react';
import { downloadBlob, formatFileSize } from '../utils/fileDetector.ts';
import { ImageFormat } from '../types/converter.ts';

export const ImageEditorTool: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [imgElement, setImgElement] = useState<HTMLImageElement | null>(null);
  const [rotation, setRotation] = useState<number>(0);
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Resize settings
  const [width, setWidth] = useState<number>(0);
  const [height, setHeight] = useState<number>(0);
  const [originalWidth, setOriginalWidth] = useState<number>(0);
  const [originalHeight, setOriginalHeight] = useState<number>(0);
  const [lockAspect, setLockAspect] = useState<boolean>(true);

  // Filters
  const [filter, setFilter] = useState<'none' | 'grayscale' | 'sepia' | 'contrast' | 'invert'>('none');
  const [quality, setQuality] = useState<number>(90);
  const [targetFormat, setTargetFormat] = useState<ImageFormat>('webp');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      setFile(selected);

      const url = URL.createObjectURL(selected);
      const img = new Image();
      img.onload = () => {
        setImgElement(img);
        setOriginalWidth(img.naturalWidth);
        setOriginalHeight(img.naturalHeight);
        setWidth(img.naturalWidth);
        setHeight(img.naturalHeight);
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        URL.revokeObjectURL(url);
      };
      img.src = url;
    }
  };

  // Render transformed canvas
  useEffect(() => {
    if (!imgElement || !previewCanvasRef.current) return;
    const canvas = previewCanvasRef.current;
    const ctx = canvas.getContext('2d')!;

    // Account for 90 or 270 degree rotation swapping width & height
    const isSwapped = rotation === 90 || rotation === 270;
    const drawWidth = isSwapped ? height : width;
    const drawHeight = isSwapped ? width : height;

    canvas.width = drawWidth || imgElement.naturalWidth;
    canvas.height = drawHeight || imgElement.naturalHeight;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Center translation
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    // Apply Filter
    if (filter === 'grayscale') ctx.filter = 'grayscale(100%)';
    else if (filter === 'sepia') ctx.filter = 'sepia(100%)';
    else if (filter === 'contrast') ctx.filter = 'contrast(150%) brightness(105%)';
    else if (filter === 'invert') ctx.filter = 'invert(100%)';
    else ctx.filter = 'none';

    const w = isSwapped ? canvas.height : canvas.width;
    const h = isSwapped ? canvas.width : canvas.height;
    ctx.drawImage(imgElement, -w / 2, -h / 2, w, h);
    ctx.restore();
  }, [imgElement, rotation, flipH, flipV, width, height, filter]);

  const handleWidthChange = (val: number) => {
    setWidth(val);
    if (lockAspect && originalWidth > 0) {
      const ratio = originalHeight / originalWidth;
      setHeight(Math.round(val * ratio));
    }
  };

  const handleHeightChange = (val: number) => {
    setHeight(val);
    if (lockAspect && originalHeight > 0) {
      const ratio = originalWidth / originalHeight;
      setWidth(Math.round(val * ratio));
    }
  };

  const handleScalePreset = (fraction: number) => {
    const w = Math.round(originalWidth * fraction);
    const h = Math.round(originalHeight * fraction);
    setWidth(w);
    setHeight(h);
  };

  const handleExport = () => {
    if (!previewCanvasRef.current || !file) return;
    const canvas = previewCanvasRef.current;
    const mime =
      targetFormat === 'png'
        ? 'image/png'
        : targetFormat === 'jpg' || targetFormat === 'jpeg'
        ? 'image/jpeg'
        : 'image/webp';

    canvas.toBlob(
      (blob) => {
        if (blob) {
          const base = file.name.replace(/\.[^/.]+$/, '');
          downloadBlob(blob, `${base}_editado.${targetFormat}`);
        }
      },
      mime,
      quality / 100
    );
  };

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs">
      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <ImageIcon className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Editor de Fotos (Redimensionar, Girar & Espelhar)
          </h2>
          <p className="text-xs text-slate-500">
            Ferramenta inspirada no FreeConvert Image Tools para rotação, ajuste de escala e filtros
          </p>
        </div>
      </div>

      {!file ? (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-500 rounded-2xl p-10 text-center cursor-pointer transition-colors"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <ImageIcon className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Selecione uma imagem para editar
          </h3>
          <p className="text-xs text-slate-500 mt-1">PNG, JPG, WebP, AVIF, BMP, SVG</p>
          <button
            type="button"
            className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg pointer-events-none"
          >
            Escolher Foto
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left / Center: Interactive Preview Canvas */}
          <div className="lg:col-span-2 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950/50 p-6 rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="overflow-auto max-h-[50vh] max-w-full flex items-center justify-center shadow-xs rounded-xl bg-white dark:bg-slate-900 p-2 border border-slate-200 dark:border-slate-800">
              <canvas ref={previewCanvasRef} className="max-h-[44vh] max-w-full object-contain rounded" />
            </div>

            <div className="mt-4 text-xs font-mono text-slate-500">
              Dimensões atuais: <span className="font-bold text-slate-800 dark:text-slate-200">{width} × {height} px</span> (Original: {originalWidth} × {originalHeight} px)
            </div>
          </div>

          {/* Right: Controls & Parameters */}
          <div className="space-y-5">
            {/* Rotate & Flip */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2 block">
                Girar & Espelhar
              </label>
              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  title="Girar 90° horário"
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCw className="w-4 h-4 mb-1" />
                  <span className="text-[10px]">90°</span>
                </button>

                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 270) % 360)}
                  title="Girar 90° anti-horário"
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 flex flex-col items-center justify-center text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
                >
                  <RotateCcw className="w-4 h-4 mb-1" />
                  <span className="text-[10px]">-90°</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFlipH(!flipH)}
                  title="Espelhar Horizontal"
                  className={`p-2.5 rounded-lg border flex flex-col items-center justify-center transition-colors ${
                    flipH
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <FlipHorizontal className="w-4 h-4 mb-1" />
                  <span className="text-[10px]">Horizontal</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFlipV(!flipV)}
                  title="Espelhar Vertical"
                  className={`p-2.5 rounded-lg border flex flex-col items-center justify-center transition-colors ${
                    flipV
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <FlipVertical className="w-4 h-4 mb-1" />
                  <span className="text-[10px]">Vertical</span>
                </button>
              </div>
            </div>

            {/* Resize Controls */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Redimensionar
                </label>
                <div className="flex gap-1">
                  {[0.75, 0.5, 0.25].map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => handleScalePreset(scale)}
                      className="px-2 py-0.5 text-[10px] bg-slate-100 dark:bg-slate-800 rounded font-medium hover:bg-slate-200"
                    >
                      {scale * 100}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 mb-2">
                <div>
                  <span className="text-[10px] text-slate-500 mb-0.5 block">Largura (px)</span>
                  <input
                    type="number"
                    value={width || ''}
                    onChange={(e) => handleWidthChange(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <span className="text-[10px] text-slate-500 mb-0.5 block">Altura (px)</span>
                  <input
                    type="number"
                    value={height || ''}
                    onChange={(e) => handleHeightChange(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-mono"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lockAspect}
                  onChange={(e) => setLockAspect(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-0"
                />
                <span>Travar proporção original</span>
              </label>
            </div>

            {/* Filters */}
            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5 block">
                Filtro de Cor
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {[
                  { id: 'none', label: 'Original' },
                  { id: 'grayscale', label: 'P&B' },
                  { id: 'sepia', label: 'Sépia' },
                  { id: 'contrast', label: 'Contraste' },
                  { id: 'invert', label: 'Invertido' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id as any)}
                    className={`py-1.5 text-xs rounded-md border text-center transition-colors ${
                      filter === item.id
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Format & Export */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] text-slate-500 mb-1 block">Formato</span>
                  <select
                    value={targetFormat}
                    onChange={(e) => setTargetFormat(e.target.value as ImageFormat)}
                    className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg font-bold text-indigo-600 uppercase"
                  >
                    <option value="webp">WebP (Leve)</option>
                    <option value="png">PNG (Transparente)</option>
                    <option value="jpg">JPG (Padrão)</option>
                    <option value="avif">AVIF</option>
                  </select>
                </div>

                <div>
                  <span className="text-[10px] text-slate-500 mb-1 block">Qualidade: {quality}%</span>
                  <input
                    type="range"
                    min="20"
                    max="100"
                    step="5"
                    value={quality}
                    onChange={(e) => setQuality(Number(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer pt-1"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleExport}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-xs transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>Baixar Foto Editada</span>
              </button>

              <button
                type="button"
                onClick={() => setFile(null)}
                className="w-full text-center text-xs text-slate-400 hover:text-slate-600"
              >
                Trocar Imagem
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
