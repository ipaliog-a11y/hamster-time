import React from 'react';
import { ArrowDown, RotateCcw, Sparkles } from 'lucide-react';

interface HugModeHudProps {
  hamsterName: string;
  autoCare: boolean;
  onTickle: () => void;
  onResetAngle: () => void;
  onPutDown: () => void;
}

export const HugModeHud: React.FC<HugModeHudProps> = ({
  hamsterName,
  autoCare,
  onTickle,
  onResetAngle,
  onPutDown,
}) => {
  return (
    <div className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(680px,94vw)] sm:w-auto sm:max-w-[min(680px,94vw)] rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_18px_44px_rgba(44,34,30,0.22)] px-3.5 sm:px-4 py-2.5 sm:py-3 text-[#2C221E] flex flex-wrap items-center justify-center gap-2.5 sm:gap-3">
      <div className="text-center sm:text-left min-w-0 sm:pr-1">
        <div className="font-display text-sm font-bold leading-tight">
          Holding {hamsterName}
          {autoCare && (
            <span className="font-sans text-[11px] font-medium text-[#4A7C59] ml-2">
              Auto Care
            </span>
          )}
        </div>
        <div className="text-[11px] text-[#786353] mt-0.5">
          Stroke to ruffle fur · Drag pet to pull-squeeze · Drag outside to rotate 360°
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onTickle}
          className="px-3 sm:px-3.5 py-2 rounded-xl bg-[#C97A2B] hover:bg-[#AE651F] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Ruffle Fur</span>
        </button>

        <button
          type="button"
          onClick={onResetAngle}
          className="px-2.5 sm:px-3 py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Angle</span>
        </button>

        <button
          type="button"
          onClick={onPutDown}
          className="px-3 sm:px-3.5 py-2 rounded-xl bg-[#2C221E] hover:bg-[#3F322C] text-[#FAF7F2] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
        >
          <ArrowDown className="w-3.5 h-3.5" />
          <span>Put Down</span>
        </button>
      </div>
    </div>
  );
};
