import React, { useEffect, useRef, useState } from 'react';
import { Coins, Lock, X } from 'lucide-react';
import { CATALOG_ITEMS } from '../game/catalog';
import { ROOM_SPECS, isItemUnlocked } from '../game/rooms';
import { CatalogItem, ItemCategory, RoomId } from '../game/types';
import { ItemThumbnail } from './ItemThumbnail';

interface ShopDrawerProps {
  coins: number;
  inventory: Record<string, number>;
  ownedWallpapers: string[];
  ownedFloors: string[];
  ownedWallArt: string[];
  unlockedRooms: RoomId[];
  onBuyItem: (item: CatalogItem) => void;
  onClose: () => void;
}

const TABS: Array<{ id: ItemCategory; label: string }> = [
  { id: 'treat', label: 'Treats' },
  { id: 'toy', label: 'Interactive Toys' },
  { id: 'furniture', label: 'Furniture' },
  { id: 'floor', label: 'Floors' },
  { id: 'wallpaper', label: 'Wallpapers' },
  { id: 'wall_art', label: 'Wall Art' },
];

export const ShopDrawer: React.FC<ShopDrawerProps> = ({
  coins,
  inventory,
  ownedWallpapers,
  ownedFloors,
  ownedWallArt,
  unlockedRooms,
  onBuyItem,
  onClose,
}) => {
  const [tab, setTab] = useState<ItemCategory>('treat');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const items = CATALOG_ITEMS.filter((i) => i.category === tab);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed bottom-[104px] sm:bottom-[80px] left-1/2 -translate-x-1/2 z-30 w-[min(820px,94vw)] max-h-[calc(100dvh-230px)] sm:max-h-[60vh] flex flex-col rounded-2xl bg-[rgba(250,247,242,0.97)] border border-[#DFD5C8] shadow-[0_20px_50px_rgba(44,34,30,0.22)] text-[#2C221E] overflow-hidden focus:outline-none"
      role="dialog"
      aria-label="Cozy Nook Shop"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-5 py-3 sm:py-3.5 border-b border-[#E7DDD0]">
        <div className="min-w-0">
          <h2 className="font-display text-base sm:text-lg font-bold leading-tight">Nook Boutique Shop</h2>
          <p className="text-xs text-[#786353]">
            Purchase treats, interactive toys, furniture, flooring, wallpapers, and framed wall art
          </p>
        </div>
        <div className="flex items-center gap-3 sm:gap-4 shrink-0">
          <div className="flex items-center gap-1.5 font-mono-num text-sm font-semibold text-[#8C5A16]">
            <Coins className="w-4 h-4 text-[#D49B2A]" aria-hidden="true" />
            <span>{coins}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Shop"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Category Filter Tabs */}
      <div
        role="tablist"
        aria-label="Shop categories"
        className="px-4 sm:px-5 pt-2.5 sm:pt-3 pb-2 flex flex-wrap items-center gap-1.5 shrink-0"
      >
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[#2C221E] text-[#FAF7F2]'
                : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Items Grid */}
      <div role="tabpanel" className="p-4 sm:p-5 pt-2 overflow-y-auto cozy-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map((item) => {
          const isSurface =
            item.category === 'wallpaper' ||
            item.category === 'floor' ||
            item.category === 'wall_art';
          const isOwnedSurface =
            (item.category === 'wallpaper' && ownedWallpapers.includes(item.id)) ||
            (item.category === 'floor' && ownedFloors.includes(item.id)) ||
            (item.category === 'wall_art' && ownedWallArt.includes(item.id));
          const bagCount = inventory[item.id] ?? 0;
          const unlocked = isItemUnlocked(item, unlockedRooms);
          const canAfford = unlocked && coins >= item.price;
          const lockLabel = item.unlockRoom
            ? `Unlocks with ${ROOM_SPECS[item.unlockRoom].name}`
            : '';

          return (
            <div
              key={item.id}
              className={`rounded-xl border p-3 flex items-start gap-3 ${
                unlocked
                  ? 'bg-[#FFFDF9] border-[#E6DCCF]'
                  : 'bg-[#F3ECE2]/75 border-[#E2D8CA] opacity-75'
              }`}
            >
              <ItemThumbnail item={item} size={52} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#2C221E] truncate">{item.name}</h3>
                  {!unlocked ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-[#E8DFD2] text-[#6B5749] text-[10px] font-semibold shrink-0">
                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                      {item.unlockRoom ? ROOM_SPECS[item.unlockRoom].emoji : ''}
                    </span>
                  ) : bagCount > 0 && !isSurface ? (
                    <span className="text-[11px] text-[#7A6454] shrink-0 font-mono-num">
                      {bagCount} in bag
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-[#6B5749] mt-0.5 leading-snug">{item.description}</p>
                {!unlocked && (
                  <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#8A6D53]">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>{lockLabel}</span>
                  </div>
                )}
                {item.category === 'treat' && (
                  <div className="text-[11px] text-[#4A7C59] font-medium mt-1">
                    +{item.hungerBoost ?? 0} Food · +{item.happinessBoost ?? 0} Joy
                    {item.thirstBoost ? ` · +${item.thirstBoost} Water` : ''}
                  </div>
                )}
                {(item.category === 'furniture' || item.category === 'toy') && (
                  <div className="text-[11px] text-[#7A6454] font-medium mt-1 flex items-center gap-2">
                    <span className="font-mono-num">
                      {item.gridWidth ?? 1}×{item.gridDepth ?? 1} tile
                    </span>
                    {item.textureVariants && item.textureVariants.length > 1 && (
                      <>
                        <span>·</span>
                        <span className="flex items-center gap-1">
                          {item.textureVariants.slice(0, 4).map((v) => (
                            <span
                              key={v.id}
                              className="inline-block w-2.5 h-2.5 rounded-[3px] border border-[#D4C7B7]"
                              style={{ backgroundColor: v.primaryHex }}
                              title={v.label}
                            />
                          ))}
                          <span className="ml-0.5 text-[#6A5648]">
                            {item.textureVariants.length} textures
                          </span>
                        </span>
                      </>
                    )}
                  </div>
                )}
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <span className="font-mono-num text-xs font-semibold text-[#8C5A16]">
                    {item.price === 0
                      ? item.category === 'treat'
                        ? 'Free'
                        : 'Starter'
                      : `${item.price} coins`}
                  </span>
                  {!unlocked ? (
                    <button
                      type="button"
                      disabled
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#E8DFD2] text-[#8A7766] cursor-not-allowed whitespace-nowrap shrink-0 flex items-center gap-1"
                    >
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      Locked
                    </button>
                  ) : isOwnedSurface ? (
                    <span className="text-xs font-semibold text-[#4A7C59]">Owned</span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAfford}
                      onClick={() => onBuyItem(item)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        canAfford
                          ? item.price === 0
                            ? 'bg-[#4A7C59] hover:bg-[#3C6849] text-white'
                            : 'bg-[#C97A2B] hover:bg-[#AF661E] text-white'
                          : 'bg-[#EBE3D7] text-[#9E8D7D] cursor-not-allowed'
                      }`}
                    >
                      {item.price === 0 ? 'Get Free' : 'Buy'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
