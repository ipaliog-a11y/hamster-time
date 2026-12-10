import React from 'react';
import { Coins, Droplets, Heart, Moon, Settings, Utensils } from 'lucide-react';
import { SICKNESS_NEGLECT_DAYS } from '../game/sickness';
import { HamsterStats, NeglectZeroDays } from '../game/types';

interface StatusHudProps {
  coins: number;
  stats: HamsterStats;
  isSleeping: boolean;
  autoCare: boolean;
  playtimeDays: number;
  neglectZeroDays?: NeglectZeroDays;
  onOpenSettings: () => void;
}

interface FloatingBarProps {
  label: string;
  value: number;
  icon: React.ReactNode;
  barColor: string;
  urgent: boolean;
}

const FloatingStatBar: React.FC<FloatingBarProps> = ({
  label,
  value,
  icon,
  barColor,
  urgent,
}) => {
  const rounded = Math.round(value);
  return (
    <div className="flex items-center gap-2 min-w-[138px] sm:min-w-[152px] px-2.5 py-1.5 rounded-full bg-[rgba(250,247,242,0.9)] border border-[#DFD5C8]/85 shadow-sm">
      <span className="shrink-0 flex items-center justify-center" aria-hidden="true">
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 text-[11px] leading-none">
          <span className="font-semibold text-[#2C221E] truncate">{label}</span>
          <span
            className={`font-mono-num font-bold ${
              urgent ? 'text-[#B53D37]' : 'text-[#4D3D33]'
            }`}
          >
            {rounded}%
          </span>
        </div>
        <div
          className="mt-1 h-1.5 w-full rounded-full bg-[#E8DFD2] overflow-hidden"
          role="progressbar"
          aria-label={label}
          aria-valuenow={rounded}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full transition-[width] duration-200"
            style={{
              width: `${Math.max(4, Math.min(100, rounded))}%`,
              backgroundColor: urgent ? '#C4514B' : barColor,
            }}
          />
        </div>
      </div>
    </div>
  );
};

export const StatusHud: React.FC<StatusHudProps> = ({
  coins,
  stats,
  isSleeping,
  autoCare,
  playtimeDays,
  neglectZeroDays,
  onOpenSettings,
}) => {
  const dayNumber = Math.floor(playtimeDays) + 1;
  const worstNeglect = neglectZeroDays
    ? (
        [
          { label: 'Hunger', days: neglectZeroDays.hunger },
          { label: 'Thirst', days: neglectZeroDays.thirst },
          { label: 'Happiness', days: neglectZeroDays.happiness },
        ] as const
      ).reduce((best, cur) => (cur.days > best.days ? cur : best), {
        label: '',
        days: 0,
      })
    : { label: '', days: 0 };

  return (
    <>
      {/* Floating Stat Bars Top-Left (No Enclosing Box): Hunger & Thirst on top, Happiness & Sleepiness below */}
      <div className="fixed top-4 left-4 z-20 pointer-events-none flex flex-col gap-2">
        <div className="flex items-center gap-3.5">
          <FloatingStatBar
            label="Hunger"
            value={stats.hunger}
            icon={<Utensils className="w-3.5 h-3.5 text-[#C97A2B]" />}
            barColor="#C97A2B"
            urgent={stats.hunger < 35}
          />
          <FloatingStatBar
            label="Thirst"
            value={stats.thirst}
            icon={<Droplets className="w-3.5 h-3.5 text-[#4A7FA7]" />}
            barColor="#4A7FA7"
            urgent={stats.thirst < 35}
          />
        </div>
        <div className="flex items-center gap-3.5">
          <FloatingStatBar
            label="Happiness"
            value={stats.happiness}
            icon={<Heart className="w-3.5 h-3.5 text-[#C4514B]" />}
            barColor="#C4514B"
            urgent={stats.happiness < 35}
          />
          <FloatingStatBar
            label={isSleeping ? 'Napping' : 'Sleepiness'}
            value={stats.sleepiness}
            icon={<Moon className="w-3.5 h-3.5 text-[#68669C]" />}
            barColor="#68669C"
            urgent={stats.sleepiness > 75 && !isSleeping}
          />
        </div>
        {worstNeglect.days > 0 && (
          <div className="inline-flex w-fit items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDF0EE]/95 border border-[#E2A8A3] text-[11px] font-semibold text-[#A83832] shadow-sm">
            <span>
              {worstNeglect.label} at 0% · {worstNeglect.days.toFixed(1)}/{SICKNESS_NEGLECT_DAYS}d before sickness
            </span>
          </div>
        )}
        {autoCare && (
          <div className="text-[11px] font-semibold text-[#2F6842] drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
            Auto Care active · No coins earned
          </div>
        )}
      </div>

      {/* Top-Right Standalone Coins + Day Counter + Settings Gear */}
      <div className="fixed top-4 right-4 z-20 flex items-center gap-2.5">
        <div
          className="px-2.5 py-1.5 rounded-full bg-[rgba(250,247,242,0.88)] border border-[#DFD5C8] shadow-sm text-[11px] font-mono-num font-semibold text-[#5E4B3E]"
          title={`${playtimeDays.toFixed(1)} in-game days played`}
        >
          Day {dayNumber}
        </div>

        <div
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[rgba(250,247,242,0.9)] border border-[#DFD5C8] shadow-sm font-mono-num text-sm font-bold text-[#8C5A16]"
          title="Sunflower Coins"
          aria-label={`${coins} Sunflower Coins`}
        >
          <Coins className="w-4 h-4 text-[#D49B2A]" aria-hidden="true" />
          <span>{coins}</span>
        </div>

        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Open Settings"
          title="Settings"
          className="w-9 h-9 rounded-full bg-[rgba(250,247,242,0.92)] hover:bg-[#FFFDF9] border border-[#DFD5C8] shadow-sm flex items-center justify-center text-[#4D3D33] transition-colors"
        >
          <Settings className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </>
  );
};
