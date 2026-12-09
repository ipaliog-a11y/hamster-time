import React, { useEffect, useRef } from 'react';
import { LampFloor, Lightbulb, Moon, Sun, Sunrise, X } from 'lucide-react';
import { LampMode, LightingSettings, TimeMode } from '../game/types';

interface LightingPopoverProps {
  timeMode: TimeMode;
  lighting: LightingSettings;
  onChangeTimeMode: (mode: TimeMode) => void;
  onChangeLighting: (next: LightingSettings) => void;
  onClose: () => void;
}

const SKY_OPTIONS: Array<{ id: TimeMode; label: string; icon: React.ReactNode }> = [
  { id: 'auto', label: 'Auto Cycle', icon: <Sun className="w-3.5 h-3.5" aria-hidden="true" /> },
  { id: 'morning', label: 'Morning', icon: <Sun className="w-3.5 h-3.5" aria-hidden="true" /> },
  { id: 'dusk', label: 'Golden Hour', icon: <Sunrise className="w-3.5 h-3.5" aria-hidden="true" /> },
  { id: 'night', label: 'Night', icon: <Moon className="w-3.5 h-3.5" aria-hidden="true" /> },
];

const LAMP_OPTIONS: Array<{ id: LampMode; label: string }> = [
  { id: 'auto', label: 'Auto Dusk' },
  { id: 'on', label: 'On' },
  { id: 'off', label: 'Off' },
];

export const LightingPopover: React.FC<LightingPopoverProps> = ({
  timeMode,
  lighting,
  onChangeTimeMode,
  onChangeLighting,
  onClose,
}) => {
  const brightnessPct = Math.round(lighting.lampBrightness * 100);
  const dialogRef = useRef<HTMLDivElement | null>(null);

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
      className="fixed bottom-[88px] left-1/2 -translate-x-1/2 z-30 w-[min(460px,94vw)] rounded-2xl bg-[rgba(250,247,242,0.97)] border border-[#DFD5C8] shadow-[0_18px_46px_rgba(44,34,30,0.22)] p-4 text-[#2C221E] focus:outline-none"
      role="dialog"
      aria-label="Room Lighting Controls"
    >
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E7DDD0]">
        <div>
          <h2 className="font-display text-base font-bold leading-tight">Room Lighting &amp; Sky</h2>
          <p className="text-xs text-[#786353]">
            Control outdoor sky light, cozy lamps, and overhead illumination
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Lighting Controls"
          className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Sky Phase */}
      <div className="mt-3.5">
        <span className="block text-xs font-semibold text-[#5C493C] mb-1.5">Window Sky Light</span>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {SKY_OPTIONS.map((opt) => {
            const active = timeMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeTimeMode(opt.id)}
                className={`px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#2C221E] text-[#FAF7F2]'
                    : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
                }`}
              >
                {opt.icon}
                <span>{opt.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Floor Lamps & Lanterns */}
      <div className="mt-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <span className="text-xs font-semibold text-[#5C493C] flex items-center gap-1.5">
          <LampFloor className="w-3.5 h-3.5 text-[#C97A2B]" aria-hidden="true" />
          Lamps &amp; Lanterns
        </span>
        <div className="flex items-center gap-1 bg-[#EFE8DC] p-1 rounded-lg">
          {LAMP_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={lighting.lampMode === opt.id}
              onClick={() => onChangeLighting({ ...lighting, lampMode: opt.id })}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                lighting.lampMode === opt.id
                  ? 'bg-[#FFFDF9] text-[#2C221E] shadow-sm'
                  : 'text-[#6A5648] hover:text-[#2C221E]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overhead Room Light */}
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs font-semibold text-[#5C493C] flex items-center gap-1.5">
          <Lightbulb className="w-3.5 h-3.5 text-[#D49B2A]" aria-hidden="true" />
          Ceiling Room Light
        </span>
        <button
          type="button"
          aria-pressed={lighting.ceilingLightOn}
          onClick={() =>
            onChangeLighting({ ...lighting, ceilingLightOn: !lighting.ceilingLightOn })
          }
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            lighting.ceilingLightOn
              ? 'bg-[#C97A2B] text-white hover:bg-[#AE651F]'
              : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
          }`}
        >
          {lighting.ceilingLightOn ? 'Switched On' : 'Switched Off'}
        </button>
      </div>

      {/* Dimmer Slider */}
      <div className="mt-3.5">
        <div className="flex items-center justify-between text-xs mb-1">
          <label htmlFor="lamp-brightness-slider" className="font-semibold text-[#5C493C]">
            Lamp Brightness
          </label>
          <span className="font-mono-num text-[#6A5648] font-semibold">{brightnessPct}%</span>
        </div>
        <input
          id="lamp-brightness-slider"
          type="range"
          min={20}
          max={100}
          step={5}
          value={brightnessPct}
          onChange={(e) =>
            onChangeLighting({
              ...lighting,
              lampBrightness: Number(e.target.value) / 100,
            })
          }
          className="w-full accent-[#C97A2B] cursor-pointer"
        />
      </div>

      <p className="mt-2.5 text-[11px] text-[#836F5E]">
        Tip: Click any lamp in the room directly to switch lamps on or off.
      </p>
    </div>
  );
};
