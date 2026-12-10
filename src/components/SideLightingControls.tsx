import React from 'react';
import { Lightbulb, Moon, Sun, SunMoon, Sunrise } from 'lucide-react';
import { TimeMode } from '../game/types';

interface SideLightingControlsProps {
  timeMode: TimeMode;
  ceilingLightOn: boolean;
  onCycleTimeMode: () => void;
  onToggleCeilingLight: () => void;
}

const SKY_META: Record<TimeMode, { label: string; icon: React.ReactNode }> = {
  auto: { label: 'Window Sky Light: Auto Cycle', icon: <SunMoon className="w-5 h-5" aria-hidden="true" /> },
  morning: { label: 'Window Sky Light: Morning', icon: <Sun className="w-5 h-5" aria-hidden="true" /> },
  dusk: { label: 'Window Sky Light: Golden Hour', icon: <Sunrise className="w-5 h-5" aria-hidden="true" /> },
  night: { label: 'Window Sky Light: Night', icon: <Moon className="w-5 h-5" aria-hidden="true" /> },
};

export const SideLightingControls: React.FC<SideLightingControlsProps> = ({
  timeMode,
  ceilingLightOn,
  onCycleTimeMode,
  onToggleCeilingLight,
}) => {
  const sky = SKY_META[timeMode];

  return (
    <div className="fixed right-4 top-1/2 -translate-y-1/2 z-20 flex flex-col items-center gap-2.5">
      {/* Round Icon-Only Window Sky Light Button (no text) */}
      <button
        type="button"
        onClick={onCycleTimeMode}
        aria-label={sky.label}
        title={sky.label}
        className={`w-11 h-11 rounded-full border shadow-[0_8px_22px_rgba(44,34,30,0.18)] flex items-center justify-center transition-all active:scale-95 ${
          timeMode === 'night'
            ? 'bg-[#1D2742] border-[#384B78] text-[#E9F0FF] hover:bg-[#263458]'
            : timeMode === 'dusk'
            ? 'bg-[#D97A42] border-[#B85E2B] text-white hover:bg-[#C56A34]'
            : 'bg-[rgba(250,247,242,0.95)] border-[#DFD5C8] text-[#C97A2B] hover:bg-[#FFFDF9]'
        }`}
      >
        {sky.icon}
      </button>

      {/* Ceiling Room Light Switch Button directly underneath */}
      <button
        type="button"
        role="switch"
        aria-checked={ceilingLightOn}
        aria-label={ceilingLightOn ? 'Turn off ceiling room light' : 'Turn on ceiling room light'}
        title={ceilingLightOn ? 'Ceiling Light: On' : 'Ceiling Light: Off'}
        onClick={onToggleCeilingLight}
        className={`w-11 h-16 rounded-full border p-1.5 shadow-[0_8px_22px_rgba(44,34,30,0.18)] flex flex-col items-center justify-between transition-colors ${
          ceilingLightOn
            ? 'bg-[#C97A2B] border-[#A7601B]'
            : 'bg-[rgba(250,247,242,0.92)] border-[#DFD5C8]'
        }`}
      >
        <span
          className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform duration-200 shadow-sm ${
            ceilingLightOn
              ? 'translate-y-0 bg-[#FFFDF9] text-[#C97A2B]'
              : 'translate-y-6 bg-[#E5DBCB] text-[#6B5749]'
          }`}
        >
          <Lightbulb className="w-4 h-4" aria-hidden="true" />
        </span>
      </button>
    </div>
  );
};
