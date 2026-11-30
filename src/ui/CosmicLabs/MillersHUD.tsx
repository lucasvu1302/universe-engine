import React from 'react';
import { ArrowLeftCircle, Clock, Waves, AlertTriangle } from 'lucide-react';
import { useTranslation } from '@/i18n';

export const MillersHUD: React.FC<{ onExit: () => void }> = ({ onExit }) => {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 pointer-events-none z-40 flex flex-col justify-between p-4 md:p-6 select-none font-mono">
      {/* Top Header */}
      <div className="flex items-center justify-between w-full">
        <div className="pointer-events-auto flex items-center space-x-3 bg-black/80 backdrop-blur-md px-4 py-2.5 rounded-2xl border border-sky-500/30 shadow-2xl">
          <Waves className="w-4 h-4 text-sky-400 animate-bounce" />
          <div>
            <div className="text-[10px] text-sky-400 font-bold uppercase tracking-wider">
              {t('millers.sub')}
            </div>
            <div className="text-sm font-bold text-white tracking-widest">
              {t('millers.title')}
            </div>
          </div>
        </div>

        {/* Exit Button */}
        <button
          onClick={onExit}
          className="pointer-events-auto flex items-center space-x-2 px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-medium border border-white/20 transition-all cursor-pointer backdrop-blur-md"
        >
          <ArrowLeftCircle className="w-4 h-4 text-sky-400" />
          <span className="text-xs">{t('millers.exitHyperspace')}</span>
        </button>
      </div>

      {/* Bottom Time Dilation Alert */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 w-full">
        <div className="pointer-events-auto flex items-center space-x-3 bg-red-950/80 backdrop-blur-md px-4 py-3 rounded-2xl border border-red-500/40 shadow-2xl animate-pulse">
          <Clock className="w-5 h-5 text-red-400 shrink-0" />
          <div>
            <div className="text-xs font-bold text-red-300">
              {t('millers.timeDilation')}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center space-x-2 bg-amber-950/70 backdrop-blur-md px-3 py-2 rounded-xl border border-amber-500/30 text-[11px] text-amber-300">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span>{t('millers.megawaveWarning')}</span>
        </div>
      </div>
    </div>
  );
};

export default MillersHUD;
