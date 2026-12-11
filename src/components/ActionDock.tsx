import React from 'react';
import {
  Aperture,
  Backpack,
  BookOpen,
  Camera,
  ChevronDown,
  ChevronUp,
  Cookie,
  DoorOpen,
  Grid2x2,
  HeartHandshake,
  ShoppingBag,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CameraMode, InteractionMode } from '../game/types';

interface ActionDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  interactionMode: InteractionMode;
  activeDrawer: 'none' | 'shop' | 'inventory' | 'settings' | 'rooms';
  autoCare: boolean;
  totalTreats: number;
  unlockedMomentsCount: number;
  totalMomentsCount: number;
  cameraMode: CameraMode;
  muted: boolean;
  onEnterHug: () => void;
  onQuickTreat: () => void;
  onScatterFeed: () => void;
  onStartForageGame: () => void;
  onToggleAutoCare: () => void;
  onToggleDecorate: () => void;
  onToggleShop: () => void;
  onToggleInventory: () => void;
  onTakePhoto: () => void;
  onOpenMoments: () => void;
  onToggleRooms: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  collapsed,
  onToggleCollapse,
  interactionMode,
  activeDrawer,
  autoCare,
  totalTreats,
  unlockedMomentsCount,
  totalMomentsCount,
  cameraMode,
  muted,
  onEnterHug,
  onQuickTreat,
  onScatterFeed,
  onStartForageGame,
  onToggleAutoCare,
  onToggleDecorate,
  onToggleShop,
  onToggleInventory,
  onTakePhoto,
  onOpenMoments,
  onToggleRooms,
  onToggleCamera,
  onToggleMute,
}) => {
  const hideHandle = activeDrawer !== 'none' || interactionMode === 'decorate';

  return (
    <div
      className={`fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 ease-out ${
        collapsed && !hideHandle ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
      }`}
    >
      {/* Collapse / Expand Handle */}
      {!hideHandle && (
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          title="Toggle controls (H)"
          className="mb-1.5 px-3 py-1 rounded-lg bg-[rgba(250,247,242,0.94)] border border-[#DFD5C8] text-[11px] font-semibold text-[#5E4B3E] hover:text-[#2C221E] hover:bg-[#FFFDF9] shadow-[0_4px_12px_rgba(44,34,30,0.08)] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          {collapsed ? (
            <>
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              Show Controls
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              Hide Controls
            </>
          )}
        </button>
      )}

      {/* Unified Horizontal Control Dock (strict 2 rows on mobile, 1 row on sm+) */}
      <div className="w-[min(1060px,96vw)] sm:w-auto sm:max-w-[min(1060px,96vw)] sm:overflow-x-auto cozy-scroll rounded-2xl bg-[rgba(250,247,242,0.95)] border border-[#DFD5C8] shadow-[0_14px_36px_rgba(44,34,30,0.16)] px-2 sm:px-2.5 py-1.5 sm:py-2 flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 sm:gap-1.5 text-[#2C221E]">
        {/* Care & Hug Actions (Petting, Wheel, Water, Food Bowl & Bed are triggered directly in the 3D room!) */}
        <button
          type="button"
          onClick={onEnterHug}
          title="Pick up hamster for close-up 360° view with real fur physics"
          className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#C4514B] hover:bg-[#AA403B] text-white text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <HeartHandshake className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>Hug</span>
        </button>

        <button
          type="button"
          onClick={onQuickTreat}
          title="Toss a treat onto the floor"
          className="px-2 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-[#C97A2B] hover:bg-[#AE651F] text-white text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Cookie className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>Treat</span>
          <span className="font-mono-num text-[10px] sm:text-[11px] opacity-90">({totalTreats})</span>
        </button>

        <button
          type="button"
          onClick={onScatterFeed}
          aria-disabled={totalTreats <= 0}
          title={
            totalTreats > 0
              ? 'Sprinkle 4–5 treat morsels across the floor for a scent hunt'
              : 'Out of treats — visit the Shop to stock up!'
          }
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            totalTreats > 0
              ? 'bg-[#6F8F5B] hover:bg-[#5B7849] text-white'
              : 'bg-[#E8E1D6] text-[#8E7D6E] cursor-not-allowed'
          }`}
        >
          <Sprout className="w-4 h-4" aria-hidden="true" />
          <span>Scatter</span>
        </button>

        <button
          type="button"
          onClick={onStartForageGame}
          title="Play Seed Rush cheek-stuff foraging mini-game"
          className="px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl bg-[#8C6239] hover:bg-[#734F2C] text-white text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>Forage</span>
        </button>

        <button
          type="button"
          onClick={onToggleAutoCare}
          aria-pressed={autoCare}
          title="Maintain optimal care automatically while watching (no coins earned)"
          className={`px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            autoCare
              ? 'bg-[#4A7C59] text-white hover:bg-[#3C6849]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>
            Auto<span className="hidden sm:inline"> Care</span>
            {autoCare ? ' On' : ''}
          </span>
        </button>

        {/* Line break between Care row and Room/Utility row on mobile; vertical divider on sm+ */}
        <div className="basis-full h-0 sm:hidden" aria-hidden="true" />
        <div className="hidden sm:block w-px h-6 bg-[#DFD5C8] mx-0.5 shrink-0" aria-hidden="true" />

        {/* Room Customization, Shop & Inventory */}
        <button
          type="button"
          onClick={onToggleDecorate}
          aria-pressed={interactionMode === 'decorate'}
          className={`px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            interactionMode === 'decorate'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Grid2x2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          <span>Decorate</span>
        </button>

        <button
          type="button"
          onClick={onToggleShop}
          aria-expanded={activeDrawer === 'shop'}
          className={`px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeDrawer === 'shop'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C97A2B]" aria-hidden="true" />
          <span>Shop</span>
        </button>

        <button
          type="button"
          onClick={onToggleInventory}
          aria-expanded={activeDrawer === 'inventory'}
          className={`px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeDrawer === 'inventory'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Backpack className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#6B5749]" aria-hidden="true" />
          <span>Bag</span>
        </button>

        <button
          type="button"
          onClick={onToggleRooms}
          aria-expanded={activeDrawer === 'rooms'}
          title="View room unlock progress and travel between rooms"
          className={`px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1 sm:gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeDrawer === 'rooms'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <DoorOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#4A7C59]" aria-hidden="true" />
          <span>Rooms</span>
        </button>

        <div className="hidden sm:block w-px h-6 bg-[#DFD5C8] mx-0.5 shrink-0" aria-hidden="true" />

        {/* Camera, Photo Mode, Moments & Audio */}
        <button
          type="button"
          onClick={onTakePhoto}
          aria-label="Snap hamster photo"
          title="Snap a Polaroid photo to capture Hamster Moments"
          className="px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E] text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          <Aperture className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#C4514B]" aria-hidden="true" />
          <span className="hidden sm:inline">Photo</span>
        </button>

        <button
          type="button"
          onClick={onOpenMoments}
          aria-label="Open Hamster Moments Journal"
          title={`Hamster Moments Journal (${unlockedMomentsCount}/${totalMomentsCount})`}
          className="px-2 sm:px-2.5 py-1.5 sm:py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E] text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
        >
          <BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#8C6239]" aria-hidden="true" />
          <span className="font-mono-num text-[10px] sm:text-[11px]">
            {unlockedMomentsCount}/{totalMomentsCount}
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleCamera}
          aria-label={cameraMode === 'hamster' ? 'Switch to Full Room View' : 'Zoom closer to hamster'}
          aria-pressed={cameraMode === 'hamster'}
          title={cameraMode === 'hamster' ? 'Switch to Full Room View' : 'Zoom closer to hamster'}
          className={`p-1.5 sm:px-2.5 sm:py-2 rounded-xl text-[11px] sm:text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            cameraMode === 'hamster'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          aria-pressed={muted}
          title={muted ? 'Unmute sounds' : 'Mute sounds'}
          className="p-1.5 sm:p-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#4D3D33] transition-colors shrink-0"
        >
          {muted ? (
            <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
};
