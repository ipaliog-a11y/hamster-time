import React from 'react';
import { Archive, Frame, Grid2x2, Move, Paintbrush, RotateCw, X } from 'lucide-react';
import { CATALOG_BY_ID, getItemVariant } from '../game/catalog';
import { PlacedItem, TextureVariantOption } from '../game/types';

interface DecorateBarProps {
  placingItemId: string | null;
  placingRotation: 0 | 90 | 180 | 270;
  placingVariantId?: string;
  selectedPlaced: PlacedItem | null;
  onRotate: () => void;
  onSelectVariant: (variantId: string) => void;
  onMoveSelected: () => void;
  onStoreSelected: () => void;
  onCancelPlacing: () => void;
  onOpenSurfaceTab: (tab: 'floors' | 'wallpapers' | 'wall_art') => void;
  onExitDecorate: () => void;
}

export const DecorateBar: React.FC<DecorateBarProps> = ({
  placingItemId,
  placingRotation,
  placingVariantId,
  selectedPlaced,
  onRotate,
  onSelectVariant,
  onMoveSelected,
  onStoreSelected,
  onCancelPlacing,
  onOpenSurfaceTab,
  onExitDecorate,
}) => {
  const placingCat = placingItemId ? CATALOG_BY_ID[placingItemId] : null;
  const selectedCat = selectedPlaced ? CATALOG_BY_ID[selectedPlaced.itemId] : null;

  const activeCat = placingCat ?? selectedCat;
  const variants: TextureVariantOption[] = activeCat?.textureVariants ?? [];
  const activeVariantId = activeCat
    ? getItemVariant(
        activeCat,
        placingCat ? placingVariantId : selectedPlaced?.variantId
      )?.id
    : undefined;

  return (
    <div className="fixed bottom-[104px] sm:bottom-[80px] left-1/2 -translate-x-1/2 z-25 pointer-events-auto w-[min(860px,94vw)] sm:w-auto sm:max-w-[min(860px,94vw)] rounded-xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_12px_30px_rgba(44,34,30,0.18)] px-3 sm:px-4 py-2 sm:py-2.5 flex flex-col items-center gap-2 text-xs text-[#2C221E]">
      <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5">
        {placingCat ? (
          <>
            <span className="font-semibold text-[#2C221E]">
              Placing {placingCat.name}{' '}
              <span className="font-mono-num text-[#7B6656]">({placingRotation}°)</span>
            </span>
            <span className="text-[#7B6656] hidden sm:inline">Click a green tile on the floor</span>
            <button
              type="button"
              onClick={onRotate}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Rotate 90° (R)
            </button>
            <button
              type="button"
              onClick={onCancelPlacing}
              className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D8CBB9] hover:bg-[#EFE8DC] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </>
        ) : selectedCat ? (
          <>
            <span className="font-semibold text-[#2C221E]">Selected: {selectedCat.name}</span>
            <button
              type="button"
              onClick={onMoveSelected}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C97A2B] hover:bg-[#AF661E] text-white font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Move className="w-3.5 h-3.5" />
              Move &amp; Rotate
            </button>
            <button
              type="button"
              onClick={onStoreSelected}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] text-[#2C221E] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Archive className="w-3.5 h-3.5" />
              Store in Bag
            </button>
            <button
              type="button"
              onClick={onExitDecorate}
              className="px-3 py-1.5 rounded-lg bg-[#2C221E] text-white font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </>
        ) : (
          <>
            <span className="font-semibold text-[#2C221E]">Decorate Room</span>
            <span className="text-[#786353] hidden xl:inline">
              Click any item to move or change texture
            </span>
            <button
              type="button"
              onClick={() => onOpenSurfaceTab('floors')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Grid2x2 className="w-3.5 h-3.5 text-[#8C5A16]" />
              Floors
            </button>
            <button
              type="button"
              onClick={() => onOpenSurfaceTab('wallpapers')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Paintbrush className="w-3.5 h-3.5 text-[#4A7C59]" />
              Wallpapers
            </button>
            <button
              type="button"
              onClick={() => onOpenSurfaceTab('wall_art')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <Frame className="w-3.5 h-3.5 text-[#A4601E]" />
              Wall Art
            </button>
            <button
              type="button"
              onClick={onExitDecorate}
              className="px-3 py-1.5 rounded-lg bg-[#2C221E] text-white font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Done
            </button>
          </>
        )}
      </div>

      {/* Live Texture / Finish Swatch Picker when placing or selecting customizable furniture */}
      {variants.length > 1 && (
        <div className="pt-1.5 border-t border-[#E6DCCF] w-full flex flex-wrap items-center justify-center gap-1.5">
          <span className="text-[11px] font-semibold text-[#786353] mr-1">Texture:</span>
          {variants.map((v) => {
            const active = v.id === activeVariantId;
            return (
              <button
                key={v.id}
                type="button"
                onClick={() => onSelectVariant(v.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2C221E] text-[#FAF7F2] border-[#2C221E]'
                    : 'bg-[#FFFDF9] text-[#4E3E33] border-[#DFD5C8] hover:border-[#B69F86]'
                }`}
              >
                <span className="inline-flex w-3 h-3 rounded-[3px] overflow-hidden border border-black/15 shrink-0">
                  <span className="w-1/2 h-full" style={{ backgroundColor: v.primaryHex }} />
                  <span className="w-1/2 h-full" style={{ backgroundColor: v.secondaryHex }} />
                </span>
                <span>{v.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
