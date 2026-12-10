import React, { useMemo } from 'react';
import { Aperture, ArrowDown, Cookie, RotateCcw, Sparkles } from 'lucide-react';
import { CATALOG_ITEMS } from '../game/catalog';

interface HugModeHudProps {
  hamsterName: string;
  autoCare: boolean;
  inventory: Record<string, number>;
  onFeedTreat: (treatId: string) => void;
  onTakePhoto: () => void;
  onTickle: () => void;
  onResetAngle: () => void;
  onPutDown: () => void;
}

export const HugModeHud: React.FC<HugModeHudProps> = ({
  hamsterName,
  autoCare,
  inventory,
  onFeedTreat,
  onTakePhoto,
  onTickle,
  onResetAngle,
  onPutDown,
}) => {
  const availableTreats = useMemo(
    () =>
      CATALOG_ITEMS.filter(
        (item) => item.category === 'treat' && (inventory[item.id] ?? 0) > 0
      ),
    [inventory]
  );

  return (
    <div className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(720px,94vw)] sm:w-auto sm:max-w-[min(720px,94vw)] rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_18px_44px_rgba(44,34,30,0.22)] px-3.5 sm:px-4 py-2.5 sm:py-3 text-[#2C221E] flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2.5 sm:gap-3">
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
            onClick={onTakePhoto}
            title="Snap a close-up Polaroid photo"
            className="px-2.5 sm:px-3 py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
          >
            <Aperture className="w-3.5 h-3.5 text-[#C4514B]" />
            <span>Photo</span>
          </button>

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

      {/* Compact Hand-Feeding Treat Pill Row */}
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 pt-2 border-t border-[#E8DFD3]">
        <span className="text-[11px] font-semibold text-[#786353] flex items-center gap-1 mr-1 shrink-0">
          <Cookie className="w-3.5 h-3.5 text-[#C97A2B]" aria-hidden="true" />
          Hand-feed:
        </span>
        {availableTreats.length > 0 ? (
          availableTreats.map((treat) => (
            <button
              key={treat.id}
              type="button"
              onClick={() => onFeedTreat(treat.id)}
              title={`Offer ${treat.name} to ${hamsterName}`}
              className="px-2.5 py-1 rounded-full bg-[#F5EDE1] hover:bg-[#EADBC7] border border-[#DFD2BE] text-[#2C221E] text-[11px] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 touch-manipulation"
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                style={{ backgroundColor: treat.accentHex }}
                aria-hidden="true"
              />
              <span>{treat.name}</span>
              <span className="font-mono-num text-[10px] text-[#786353]">
                ({inventory[treat.id] ?? 0})
              </span>
            </button>
          ))
        ) : (
          <span className="text-[11px] text-[#8E7968]">
            No treats in bag — grab free treats in the Shop!
          </span>
        )}
      </div>
    </div>
  );
};
