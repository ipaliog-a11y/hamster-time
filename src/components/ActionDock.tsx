import React from 'react';
import {
  Backpack,
  Camera,
  ChevronDown,
  ChevronUp,
  Cookie,
  Droplets,
  Grid2x2,
  Hand,
  HeartHandshake,
  LampFloor,
  Moon,
  ShoppingBag,
  Sparkles,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CameraMode, InteractionMode } from '../game/types';

interface ActionDockProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  interactionMode: InteractionMode;
  activeDrawer: 'none' | 'shop' | 'inventory' | 'lights';
  isSleeping: boolean;
  autoCare: boolean;
  totalTreats: number;
  cameraMode: CameraMode;
  muted: boolean;
  onPet: () => void;
  onEnterHug: () => void;
  onQuickTreat: () => void;
  onWater: () => void;
  onToggleSleep: () => void;
  onStartWheelGame: () => void;
  onStartForageGame: () => void;
  onToggleAutoCare: () => void;
  onToggleDecorate: () => void;
  onToggleShop: () => void;
  onToggleInventory: () => void;
  onToggleLights: () => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
}

export const ActionDock: React.FC<ActionDockProps> = ({
  collapsed,
  onToggleCollapse,
  interactionMode,
  activeDrawer,
  isSleeping,
  autoCare,
  totalTreats,
  cameraMode,
  muted,
  onPet,
  onEnterHug,
  onQuickTreat,
  onWater,
  onToggleSleep,
  onStartWheelGame,
  onStartForageGame,
  onToggleAutoCare,
  onToggleDecorate,
  onToggleShop,
  onToggleInventory,
  onToggleLights,
  onToggleCamera,
  onToggleMute,
}) => {
  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 ease-out ${
        collapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
      }`}
    >
      {/* Collapse / Expand Handle */}
      <button
        type="button"
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        title="Toggle controls (H)"
        className="mb-1.5 px-3 py-1 rounded-lg bg-[rgba(250,247,242,0.94)] border border-[#DFD5C8] text-[11px] font-semibold text-[#5E4B3E] hover:text-[#2C221E] hover:bg-[#FFFDF9] shadow-[0_4px_12px_rgba(44,34,30,0.08)] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
      >
        {collapsed ? (
          <>
            <ChevronUp className="w-3.5 h-3.5" />
            Show Controls
          </>
        ) : (
          <>
            <ChevronDown className="w-3.5 h-3.5" />
            Hide Controls
          </>
        )}
      </button>

      {/* Unified Horizontal Control Dock */}
      <div className="max-w-[min(1060px,96vw)] overflow-x-auto cozy-scroll rounded-2xl bg-[rgba(250,247,242,0.95)] border border-[#DFD5C8] shadow-[0_14px_36px_rgba(44,34,30,0.16)] px-2.5 py-2 flex items-center gap-1.5 text-[#2C221E]">
        {/* Care & Hug Actions */}
        <button
          type="button"
          onClick={onPet}
          title="Pet hamster (or stroke directly in the room)"
          className="px-2.5 py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Hand className="w-4 h-4 text-[#C4514B]" />
          <span>Pet</span>
        </button>

        <button
          type="button"
          onClick={onEnterHug}
          title="Pick up hamster for close-up 360° view with real fur physics"
          className="px-3 py-2 rounded-xl bg-[#C4514B] hover:bg-[#AA403B] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <HeartHandshake className="w-4 h-4" />
          <span>Hug</span>
        </button>

        <button
          type="button"
          onClick={onQuickTreat}
          title="Toss a treat onto the floor"
          className="px-3 py-2 rounded-xl bg-[#C97A2B] hover:bg-[#AE651F] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Cookie className="w-4 h-4" />
          <span>Treat</span>
          <span className="font-mono-num text-[11px] opacity-90">({totalTreats})</span>
        </button>

        <button
          type="button"
          onClick={onWater}
          aria-label="Send hamster to drink water"
          title="Send hamster to drink water"
          className="px-2.5 py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Droplets className="w-4 h-4 text-[#4A7FA7]" aria-hidden="true" />
          <span className="hidden sm:inline">Water</span>
        </button>

        <button
          type="button"
          onClick={onToggleSleep}
          aria-label={isSleeping ? 'Wake hamster from nap' : 'Tuck hamster into cozy hideout'}
          aria-pressed={isSleeping}
          title={isSleeping ? 'Wake hamster from nap' : 'Tuck hamster into cozy hideout'}
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            isSleeping
              ? 'bg-[#5B598A] text-white hover:bg-[#4B4978]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Moon className="w-4 h-4" aria-hidden="true" />
          <span className="hidden sm:inline">{isSleeping ? 'Wake' : 'Nap'}</span>
        </button>

        <button
          type="button"
          onClick={onStartWheelGame}
          title="Play Exercise Wheel Sprint mini-game"
          className="px-2.5 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3C6849] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Zap className="w-4 h-4" aria-hidden="true" />
          <span>Wheel</span>
        </button>

        <button
          type="button"
          onClick={onStartForageGame}
          title="Play Seed Rush cheek-stuff foraging mini-game"
          className="px-2.5 py-2 rounded-xl bg-[#8C6239] hover:bg-[#734F2C] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>Forage</span>
        </button>

        <button
          type="button"
          onClick={onToggleAutoCare}
          aria-pressed={autoCare}
          title="Maintain optimal care automatically while watching (no coins earned)"
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            autoCare
              ? 'bg-[#4A7C59] text-white hover:bg-[#3C6849]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>{autoCare ? 'Auto Care On' : 'Auto Care'}</span>
        </button>

        <div className="w-px h-6 bg-[#DFD5C8] mx-0.5 shrink-0" aria-hidden="true" />

        {/* Room Customization, Shop & Inventory */}
        <button
          type="button"
          onClick={onToggleDecorate}
          aria-pressed={interactionMode === 'decorate'}
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            interactionMode === 'decorate'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Grid2x2 className="w-4 h-4" aria-hidden="true" />
          <span>Decorate</span>
        </button>

        <button
          type="button"
          onClick={onToggleShop}
          aria-expanded={activeDrawer === 'shop'}
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeDrawer === 'shop'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <ShoppingBag className="w-4 h-4 text-[#C97A2B]" aria-hidden="true" />
          <span>Shop</span>
        </button>

        <button
          type="button"
          onClick={onToggleInventory}
          aria-expanded={activeDrawer === 'inventory'}
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeDrawer === 'inventory'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Backpack className="w-4 h-4 text-[#6B5749]" aria-hidden="true" />
          <span>Bag</span>
        </button>

        <div className="w-px h-6 bg-[#DFD5C8] mx-0.5 shrink-0" aria-hidden="true" />

        {/* Room Lights, Camera & Audio */}
        <button
          type="button"
          onClick={onToggleLights}
          aria-expanded={activeDrawer === 'lights'}
          title="Room lighting, sky phase, and lamp dimmer"
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            activeDrawer === 'lights'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <LampFloor className="w-4 h-4 text-[#C97A2B]" aria-hidden="true" />
          <span>Lights</span>
        </button>

        <button
          type="button"
          onClick={onToggleCamera}
          aria-label={cameraMode === 'hamster' ? 'Switch to Full Room View' : 'Zoom closer to hamster'}
          aria-pressed={cameraMode === 'hamster'}
          title={cameraMode === 'hamster' ? 'Switch to Full Room View' : 'Zoom closer to hamster'}
          className={`px-2.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
            cameraMode === 'hamster'
              ? 'bg-[#2C221E] text-[#FAF7F2]'
              : 'bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E]'
          }`}
        >
          <Camera className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
          aria-pressed={muted}
          title={muted ? 'Unmute sounds' : 'Mute sounds'}
          className="p-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#4D3D33] transition-colors shrink-0"
        >
          {muted ? <VolumeX className="w-4 h-4" aria-hidden="true" /> : <Volume2 className="w-4 h-4" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
};
