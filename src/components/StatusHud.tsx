import React from 'react';
import { Coins, Droplets, Heart, Moon, Settings, Utensils } from 'lucide-react';
import {
  ROOM_SPECS,
  ROOM_UNLOCK_DAYS,
  allRoomsUnlocked,
  nextLockedRoom,
} from '../game/rooms';
import { SICKNESS_NEGLECT_DAYS } from '../game/sickness';
import { HamsterStats, NeglectZeroDays, RoomId } from '../game/types';

interface StatusHudProps {
  coins: number;
  stats: HamsterStats;
  isSleeping: boolean;
  autoCare: boolean;
  playtimeDays: number;
  currentRoom: RoomId;
  unlockedRooms: RoomId[];
  daysInNewestRoom: number;
  neglectZeroDays?: NeglectZeroDays;
  onOpenSettings: () => void;
  onOpenRooms: () => void;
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
    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 sm:min-w-[152px] px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full bg-[rgba(250,247,242,0.9)] border border-[#DFD5C8]/85 shadow-sm">
      <span className="shrink-0 flex items-center justify-center" aria-hidden="true">
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] leading-none">
          <span className="font-semibold text-[#2C221E] truncate">{label}</span>
          <span
            className={`font-mono-num font-bold shrink-0 ${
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
  currentRoom,
  unlockedRooms,
  daysInNewestRoom,
  neglectZeroDays,
  onOpenSettings,
  onOpenRooms,
}) => {
  const dayNumber = Math.floor(playtimeDays) + 1;
  const dayProgress = Math.min(1, Math.max(0, playtimeDays - Math.floor(playtimeDays)));
  const roomSpec = ROOM_SPECS[currentRoom];
  const nextLocked = nextLockedRoom(unlockedRooms);
  const allUnlocked = allRoomsUnlocked(unlockedRooms);
  const unlockPct = Math.min(100, Math.max(0, (daysInNewestRoom / ROOM_UNLOCK_DAYS) * 100));
  const worstNeglect = neglectZeroDays
    ? (
        [
          { label: 'Food', days: neglectZeroDays.hunger },
          { label: 'Water', days: neglectZeroDays.thirst },
          { label: 'Happiness', days: neglectZeroDays.happiness },
        ] as const
      ).reduce((best, cur) => (cur.days > best.days ? cur : best), {
        label: '',
        days: 0,
      })
    : { label: '', days: 0 };

  return (
    <div className="fixed top-2.5 sm:top-4 inset-x-2.5 sm:inset-x-4 z-20 pointer-events-none flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
      {/* Top-Right Standalone Coins + Day Counter + Room Pill + Settings Gear */}
      <div className="order-1 sm:order-2 flex items-center justify-between sm:justify-end gap-2 sm:gap-2.5 pointer-events-auto">
        {autoCare ? (
          <div className="sm:hidden text-[11px] font-semibold text-[#2F6842] px-2 py-1 rounded-full bg-[rgba(250,247,242,0.88)] border border-[#DFD5C8] shadow-sm truncate">
            Auto Care · No coins
          </div>
        ) : (
          <div className="sm:hidden" aria-hidden="true" />
        )}

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!allUnlocked && nextLocked && (
            <button
              type="button"
              onClick={onOpenRooms}
              title={`Spend ${ROOM_UNLOCK_DAYS} days in your newest room to unlock ${ROOM_SPECS[nextLocked].name}`}
              className="relative overflow-hidden px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full bg-[rgba(250,247,242,0.88)] hover:bg-[#FFFDF9] border border-[#DFD5C8] shadow-sm text-[11px] font-semibold text-[#4D3D33] whitespace-nowrap transition-colors"
            >
              <div
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-[#B9D5BF]/70 transition-[width] duration-700"
                style={{ width: `${unlockPct}%` }}
              />
              <span className="relative flex items-center gap-1">
                <span>{roomSpec.emoji}</span>
                <span className="hidden md:inline">{roomSpec.name}</span>
                <span className="font-mono-num text-[#2F6842]">
                  · {Math.floor(daysInNewestRoom)}/{ROOM_UNLOCK_DAYS}d → {ROOM_SPECS[nextLocked].emoji}
                </span>
              </span>
            </button>
          )}

          <div
            className="relative overflow-hidden px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-full bg-[rgba(250,247,242,0.88)] border border-[#DFD5C8] shadow-sm text-[11px] font-mono-num font-semibold text-[#5E4B3E] whitespace-nowrap"
            title={`${playtimeDays.toFixed(1)} in-game days played · ${Math.round(dayProgress * 100)}% of today`}
          >
            <div
              aria-hidden="true"
              className="absolute inset-y-0 left-0 bg-[#E8C27A]/70 transition-[width] duration-700"
              style={{ width: `${dayProgress * 100}%` }}
            />
            <span className="relative">Day {dayNumber}</span>
          </div>

          <div
            className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[rgba(250,247,242,0.9)] border border-[#DFD5C8] shadow-sm font-mono-num text-xs sm:text-sm font-bold text-[#8C5A16] whitespace-nowrap"
            title="Sunflower Coins"
            aria-label={`${coins} Sunflower Coins`}
          >
            <Coins className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#D49B2A]" aria-hidden="true" />
            <span>{coins}</span>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Open Settings"
            title="Settings"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[rgba(250,247,242,0.92)] hover:bg-[#FFFDF9] border border-[#DFD5C8] shadow-sm flex items-center justify-center text-[#4D3D33] transition-colors shrink-0"
          >
            <Settings className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Floating Stat Bars (2x2 compact grid below top row on mobile, top-left on sm+) */}
      <div className="order-2 sm:order-1 flex flex-col gap-1.5 sm:gap-2 w-full sm:w-auto">
        <div className="grid grid-cols-2 gap-1.5 sm:gap-3.5">
          <FloatingStatBar
            label="Food"
            value={stats.hunger}
            icon={<Utensils className="w-3.5 h-3.5 text-[#C97A2B]" />}
            barColor="#C97A2B"
            urgent={stats.hunger < 35}
          />
          <FloatingStatBar
            label="Water"
            value={stats.thirst}
            icon={<Droplets className="w-3.5 h-3.5 text-[#4A7FA7]" />}
            barColor="#4A7FA7"
            urgent={stats.thirst < 35}
          />
          <FloatingStatBar
            label="Happiness"
            value={stats.happiness}
            icon={<Heart className="w-3.5 h-3.5 text-[#C4514B]" />}
            barColor="#C4514B"
            urgent={stats.happiness < 35}
          />
          <FloatingStatBar
            label={isSleeping ? 'Napping' : 'Energy'}
            value={100 - stats.sleepiness}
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
          <div className="hidden sm:block text-[11px] font-semibold text-[#2F6842] drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">
            Auto Care active · No coins earned
          </div>
        )}
      </div>
    </div>
  );
};
