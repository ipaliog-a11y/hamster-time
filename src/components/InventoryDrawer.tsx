import React, { useEffect, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';
import { CATALOG_BY_ID, CATALOG_ITEMS } from '../game/catalog';
import { CatalogItem } from '../game/types';
import { ItemThumbnail } from './ItemThumbnail';

export type BagTab = 'treats' | 'decor' | 'floors' | 'wallpapers' | 'wall_art';

interface InventoryDrawerProps {
  initialTab?: BagTab;
  inventory: Record<string, number>;
  ownedWallpapers: string[];
  activeWallpaper: string;
  ownedFloors: string[];
  activeFloor: string;
  ownedWallArt: string[];
  activeWallArt: string;
  isOutdoorRoom?: boolean;
  onFeedTreat: (treatId: string) => void;
  onPlaceItem: (itemId: string) => void;
  onSelectWallpaper: (wallpaperId: string) => void;
  onSelectFloor: (floorId: string) => void;
  onSelectWallArt: (wallArtId: string) => void;
  onOpenShop: () => void;
  onClose: () => void;
}

export const InventoryDrawer: React.FC<InventoryDrawerProps> = ({
  initialTab = 'treats',
  inventory,
  ownedWallpapers,
  activeWallpaper,
  ownedFloors,
  activeFloor,
  ownedWallArt,
  activeWallArt,
  isOutdoorRoom = false,
  onFeedTreat,
  onPlaceItem,
  onSelectWallpaper,
  onSelectFloor,
  onSelectWallArt,
  onOpenShop,
  onClose,
}) => {
  const [tab, setTab] = useState<BagTab>(initialTab);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  const ownedTreats = CATALOG_ITEMS.filter(
    (item) => item.category === 'treat' && (inventory[item.id] ?? 0) > 0
  );
  const ownedDecor = CATALOG_ITEMS.filter(
    (item) =>
      (item.category === 'furniture' || item.category === 'toy') &&
      (inventory[item.id] ?? 0) > 0
  );
  const floors = ownedFloors
    .map((id) => CATALOG_BY_ID[id])
    .filter((i): i is CatalogItem => Boolean(i));
  const wallpapers = ownedWallpapers
    .map((id) => CATALOG_BY_ID[id])
    .filter((i): i is CatalogItem => Boolean(i));
  const wallArts = ownedWallArt
    .map((id) => CATALOG_BY_ID[id])
    .filter((i): i is CatalogItem => Boolean(i));

  const renderSurfaceGrid = (
    list: CatalogItem[],
    activeId: string,
    onSelect: (id: string) => void,
    browseLabel: string
  ) => (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {list.map((surf) => {
          const isActive = activeId === surf.id;
          return (
            <button
              key={surf.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(surf.id)}
              className={`rounded-xl p-3 border text-left flex items-center gap-3 transition-colors ${
                isActive
                  ? 'bg-[#FFFDF9] border-[#C97A2B]'
                  : 'bg-[#FFFDF9] border-[#E6DCCF] hover:border-[#C9B7A2]'
              }`}
            >
              <ItemThumbnail item={surf} size={46} />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold truncate">{surf.name}</div>
                <div className="text-xs text-[#786353] truncate">{surf.description}</div>
              </div>
              {isActive ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-[#4A7C59] shrink-0">
                  <Check className="w-3.5 h-3.5" aria-hidden="true" /> Active
                </span>
              ) : (
                <span className="text-xs font-semibold text-[#C97A2B] shrink-0">Apply</span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex justify-end pt-1">
        <button
          type="button"
          onClick={onOpenShop}
          className="text-xs font-semibold text-[#A4601E] hover:text-[#7E4713] transition-colors"
        >
          {browseLabel} →
        </button>
      </div>
    </div>
  );

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed bottom-[104px] sm:bottom-[80px] left-1/2 -translate-x-1/2 z-30 w-[min(780px,94vw)] max-h-[calc(100dvh-230px)] sm:max-h-[58vh] flex flex-col rounded-2xl bg-[rgba(250,247,242,0.97)] border border-[#DFD5C8] shadow-[0_20px_50px_rgba(44,34,30,0.22)] text-[#2C221E] overflow-hidden focus:outline-none"
      role="dialog"
      aria-label="Room Inventory"
    >
      <div className="flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-3 sm:py-3.5 border-b border-[#E7DDD0]">
        <div className="min-w-0">
          <h2 className="font-display text-base sm:text-lg font-bold leading-tight">Your Inventory</h2>
          <p className="text-xs text-[#786353]">
            Toss treats, place carpets &amp; furniture, or switch floors, wallpapers &amp; wall art
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Inventory"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] transition-colors shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Inventory categories"
        className="px-4 sm:px-5 pt-2.5 sm:pt-3 pb-2 flex flex-wrap items-center gap-1.5 shrink-0"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'treats'}
          onClick={() => setTab('treats')}
          className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            tab === 'treats'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
          }`}
        >
          Treats ({ownedTreats.reduce((sum, i) => sum + (inventory[i.id] ?? 0), 0)})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'decor'}
          onClick={() => setTab('decor')}
          className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            tab === 'decor'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
          }`}
        >
          Decor &amp; Toys ({ownedDecor.reduce((sum, i) => sum + (inventory[i.id] ?? 0), 0)})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'floors'}
          onClick={() => setTab('floors')}
          className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            tab === 'floors'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
          }`}
        >
          Floors ({floors.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wallpapers'}
          disabled={isOutdoorRoom}
          title={isOutdoorRoom ? 'Outdoor Playground has open sky instead of walls' : undefined}
          onClick={() => setTab('wallpapers')}
          className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isOutdoorRoom
              ? 'bg-[#EFE8DC]/60 text-[#A59586] cursor-not-allowed'
              : tab === 'wallpapers'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
          }`}
        >
          Wallpapers ({wallpapers.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'wall_art'}
          disabled={isOutdoorRoom}
          title={isOutdoorRoom ? 'Outdoor Playground has open sky instead of walls' : undefined}
          onClick={() => setTab('wall_art')}
          className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isOutdoorRoom
              ? 'bg-[#EFE8DC]/60 text-[#A59586] cursor-not-allowed'
              : tab === 'wall_art'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
          }`}
        >
          Wall Art ({wallArts.length})
        </button>
      </div>

      <div role="tabpanel" className="p-4 sm:p-5 pt-2 overflow-y-auto cozy-scroll">
        {tab === 'treats' && (
          <>
            {ownedTreats.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-[#6B5749]">Your treat jar is empty.</p>
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#C97A2B] hover:bg-[#AF661E] text-white text-xs font-semibold transition-colors"
                >
                  Browse Shop Treats
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ownedTreats.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#FFFDF9] border border-[#E6DCCF] p-3 flex items-center gap-3"
                  >
                    <ItemThumbnail item={item} size={46} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{item.name}</div>
                      <div className="text-xs text-[#786353] font-mono-num">
                        {inventory[item.id]} left · +{item.hungerBoost ?? 0} Food
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onFeedTreat(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#C97A2B] hover:bg-[#AF661E] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      Toss Treat
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'decor' && (
          <>
            {ownedDecor.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-[#6B5749]">
                  No unplaced furniture or toys in your bag. Click placed items in Decorate mode to move, swap textures, or store them.
                </p>
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#C97A2B] hover:bg-[#AF661E] text-white text-xs font-semibold transition-colors"
                >
                  Shop Furniture &amp; Toys
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {ownedDecor.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#FFFDF9] border border-[#E6DCCF] p-3 flex items-center gap-3"
                  >
                    <ItemThumbnail item={item} size={46} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold truncate">{item.name}</div>
                      <div className="text-xs text-[#786353] font-mono-num">
                        Qty {inventory[item.id]} · {item.gridWidth ?? 1}×{item.gridDepth ?? 1} tile
                        {item.textureVariants && item.textureVariants.length > 1
                          ? ` · ${item.textureVariants.length} textures`
                          : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onPlaceItem(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-[#4A7C59] hover:bg-[#3C6849] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                    >
                      Place
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'floors' &&
          renderSurfaceGrid(floors, activeFloor, onSelectFloor, 'Browse more Floor Types in Shop')}

        {tab === 'wallpapers' &&
          renderSurfaceGrid(
            wallpapers,
            activeWallpaper,
            onSelectWallpaper,
            'Browse more Wallpapers in Shop'
          )}

        {tab === 'wall_art' &&
          renderSurfaceGrid(
            wallArts,
            activeWallArt,
            onSelectWallArt,
            'Browse more Wall Art Prints in Shop'
          )}
      </div>
    </div>
  );
};
