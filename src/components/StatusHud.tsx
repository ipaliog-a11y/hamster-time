import React from 'react';
import { Coins, Droplets, Heart, Moon, Utensils } from 'lucide-react';
import { HAMSTER_BREEDS } from '../game/catalog';
import { HamsterBreedId, HamsterStats } from '../game/types';

interface StatusHudProps {
  name: string;
  breed: HamsterBreedId;
  coins: number;
  stats: HamsterStats;
  isSleeping: boolean;
  autoCare: boolean;
  timeLabel: string;
  isNight: boolean;
}

function getStatDescriptor(kind: keyof HamsterStats, val: number, isSleeping: boolean): string {
  if (kind === 'sleepiness') {
    if (isSleeping) return 'Napping';
    if (val >= 75) return 'Drowsy';
    if (val >= 45) return 'Cozy';
    return 'Rested';
  }
  if (kind === 'happiness') {
    if (val >= 80) return 'Joyful';
    if (val >= 50) return 'Content';
    return 'Lonely';
  }
  if (kind === 'hunger') {
    if (val >= 75) return 'Full';
    if (val >= 40) return 'Peckish';
    return 'Hungry';
  }
  if (val >= 75) return 'Hydrated';
  if (val >= 40) return 'Sip soon';
  return 'Thirsty';
}

export const StatusHud: React.FC<StatusHudProps> = ({
  name,
  breed,
  coins,
  stats,
  isSleeping,
  autoCare,
  timeLabel,
}) => {
  const breedSpec = HAMSTER_BREEDS[breed];

  const rows: Array<{
    key: keyof HamsterStats;
    label: string;
    value: number;
    icon: React.ReactNode;
    barColor: string;
    urgent: boolean;
  }> = [
    {
      key: 'happiness',
      label: 'Happiness',
      value: Math.round(stats.happiness),
      icon: <Heart className="w-3.5 h-3.5 text-[#C4514B] shrink-0" />,
      barColor: '#C4514B',
      urgent: stats.happiness < 35,
    },
    {
      key: 'hunger',
      label: 'Hunger',
      value: Math.round(stats.hunger),
      icon: <Utensils className="w-3.5 h-3.5 text-[#C97A2B] shrink-0" />,
      barColor: '#C97A2B',
      urgent: stats.hunger < 35,
    },
    {
      key: 'thirst',
      label: 'Thirst',
      value: Math.round(stats.thirst),
      icon: <Droplets className="w-3.5 h-3.5 text-[#4A7FA7] shrink-0" />,
      barColor: '#4A7FA7',
      urgent: stats.thirst < 35,
    },
    {
      key: 'sleepiness',
      label: 'Sleepiness',
      value: Math.round(stats.sleepiness),
      icon: <Moon className="w-3.5 h-3.5 text-[#68669C] shrink-0" />,
      barColor: '#68669C',
      urgent: stats.sleepiness > 75 && !isSleeping,
    },
  ];

  return (
    <div className="fixed top-4 left-4 z-20 pointer-events-auto max-w-[330px] w-[calc(100vw-32px)] sm:w-[320px] rounded-2xl bg-[rgba(250,247,242,0.93)] border border-[#DFD5C8] shadow-[0_8px_24px_rgba(44,34,30,0.12)] px-4 py-3 text-[#2C221E]">
      {/* Header Row: Name + Coins */}
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <div className="font-display text-lg font-bold leading-none truncate">{name}</div>
          <div className="text-[11px] text-[#786353] mt-1 truncate">
            {breedSpec.name} <span aria-hidden="true">·</span> {timeLabel}
          </div>
          {autoCare && (
            <div className="text-[11px] font-medium text-[#4A7C59] mt-0.5 truncate">
              Auto Care active <span aria-hidden="true">·</span> No coins earned
            </div>
          )}
        </div>
        <div
          className="flex items-center gap-1.5 shrink-0 font-mono-num text-sm font-semibold text-[#8C5A16]"
          title="Sunflower Coins"
        >
          <Coins className="w-4 h-4 text-[#D49B2A]" />
          <span>{coins}</span>
        </div>
      </div>

      {/* 4 Real-Time Condition Bars */}
      <div className="mt-2.5 grid grid-cols-2 gap-x-3.5 gap-y-2">
        {rows.map((row) => (
          <div key={row.key} className="min-w-0">
            <div className="flex items-center justify-between gap-1 text-[11px]">
              <span className="flex items-center gap-1 font-medium text-[#4D3D33] truncate">
                {row.icon}
                <span>{row.label}</span>
              </span>
              <span
                className={`font-mono-num text-[11px] font-semibold shrink-0 ${
                  row.urgent ? 'text-[#B53D37]' : 'text-[#6A574A]'
                }`}
              >
                {row.value}%
              </span>
            </div>
            <div
              className="mt-1 h-1.5 w-full rounded-full bg-[#E8DFD2] overflow-hidden"
              role="progressbar"
              aria-label={row.label}
              aria-valuenow={row.value}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${Math.max(4, Math.min(100, row.value))}%`,
                  backgroundColor: row.urgent ? '#C4514B' : row.barColor,
                }}
              />
            </div>
            <div className="text-[10px] text-[#836F5E] mt-0.5 leading-none">
              {getStatDescriptor(row.key, row.value, isSleeping)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
