import React from 'react';
import { FileImage, Film, Music, FileText, ArrowRight } from 'lucide-react';
import { CATEGORIES, FORMAT_DESCRIPTIONS } from '../utils/fileDetector.ts';
import { FileCategory } from '../types/converter.ts';

interface FormatDirectoryProps {
  onSelectCategory: (cat: FileCategory) => void;
}

export const FormatDirectory: React.FC<FormatDirectoryProps> = ({ onSelectCategory }) => {
  return (
    <section id="formatos" className="py-16 border-t border-slate-200 dark:border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Mais de 40 formatos convertidos com velocidade máxima
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">
            Conversão executada em tempo real com processamento otimizado. Sem filas de espera e sem upload para a nuvem.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {CATEGORIES.map((cat) => {
            const getIcon = () => {
              switch (cat.id) {
                case 'image':
                  return <FileImage className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />;
                case 'video':
                  return <Film className="w-6 h-6 text-violet-600 dark:text-violet-400" />;
                case 'audio':
                  return <Music className="w-6 h-6 text-amber-600 dark:text-amber-400" />;
                case 'document':
                  return <FileText className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />;
              }
            };

            return (
              <div
                key={cat.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-all shadow-xs"
              >
                <div>
                  <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mb-4">
                    {getIcon()}
                  </div>

                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {cat.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4 leading-relaxed">
                    {cat.description}
                  </p>

                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                      Formatos Principais
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {cat.supportedOutput.slice(0, 6).map((fmt) => (
                        <span
                          key={fmt}
                          title={FORMAT_DESCRIPTIONS[fmt] || fmt}
                          className="px-2 py-0.5 text-xs font-mono font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded"
                        >
                          .{fmt.toUpperCase()}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 mt-4">
                  <button
                    onClick={() => {
                      onSelectCategory(cat.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 py-2 rounded-lg bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 dark:hover:bg-indigo-950/70 transition-colors"
                  >
                    <span>Converter {cat.name}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
