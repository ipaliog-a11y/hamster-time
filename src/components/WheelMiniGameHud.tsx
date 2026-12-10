import React from 'react';
import { Coins, Footprints, Timer, X } from 'lucide-react';
import { calculateWheelCoins } from '../game/catalog';
import { WheelGameState } from '../game/types';

interface WheelMiniGameHudProps {
  hamsterName: string;
  game: WheelGameState;
  bestDistance: number;
  autoCare: boolean;
  onSprintTap: () => void;
  onPlayAgain: () => void;
  onExit: () => void;
}

export const WheelMiniGameHud: React.FC<WheelMiniGameHudProps> = ({
  hamsterName,
  game,
  bestDistance,
  autoCare,
  onSprintTap,
  onPlayAgain,
  onExit,
}) => {
  const inSweetSpot = game.speed >= 52 && game.speed <= 88;
  const isWipingOut = game.overspeedPhase !== 'none';
  const estimatedCoins = calculateWheelCoins(game.distanceMeters, game.sweetSpotHits, autoCare);

  return (
    <div className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(520px,94vw)] rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_18px_44px_rgba(44,34,30,0.22)] px-3.5 sm:px-5 py-3 sm:py-4 text-[#2C221E]">
      {!game.finished ? (
        <>
          <div className="flex items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold leading-tight">
                Wheel Sprint · {hamsterName}
              </h2>
              <p className="text-xs text-[#786353]">
                {game.overspeedPhase === 'rolling'
                  ? `Too fast! ${hamsterName} is tumbling inside the wheel!`
                  : game.overspeedPhase === 'thrown'
                  ? `WHOA! ${hamsterName} got flung right out of the wheel!`
                  : 'Tap Sprint or Space to keep the pace inside the green zone — avoid red!'}
              </p>
            </div>
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit Wheel Sprint"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] shrink-0 touch-manipulation"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Metrics Row */}
          <div className="mt-3 flex items-center justify-between text-xs font-mono-num text-[#4D3D33]">
            <span className="flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-[#C97A2B]" />
              {game.timeLeft.toFixed(1)}s left
            </span>
            <span className="flex items-center gap-1.5 font-semibold">
              <Footprints className="w-3.5 h-3.5 text-[#4A7C59]" />
              {game.distanceMeters.toFixed(1)} m
            </span>
            <span className={autoCare ? 'text-[#4A7C59]' : 'text-[#8C5A16]'}>
              {autoCare
                ? 'Auto Care · 0 coins'
                : `Est. +${estimatedCoins} coins`}
            </span>
          </div>

          {/* Cadence Sweet-Spot Gauge */}
          <div className="mt-2.5 relative h-3.5 rounded-full bg-[#E8DFD2] overflow-hidden border border-[#DDD1C1]">
            <div
              className="absolute top-0 bottom-0 bg-[#4A7C59]/28 border-x border-[#4A7C59]/60"
              style={{ left: '52%', width: '36%' }}
            />
            <div
              className="absolute top-0 bottom-0 bg-[#C4514B]/22"
              style={{ left: '88%', width: '12%' }}
            />
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{
                width: `${Math.min(100, Math.max(4, game.speed))}%`,
                backgroundColor: isWipingOut || game.speed > 88
                  ? '#C4514B'
                  : inSweetSpot
                  ? '#4A7C59'
                  : '#C97A2B',
              }}
            />
          </div>

          <div className="mt-3 flex items-center justify-between gap-3">
            <span className={`text-xs font-medium ${isWipingOut || game.speed > 88 ? 'text-[#B53D37] font-semibold' : 'text-[#6B5749]'}`}>
              {game.overspeedPhase === 'rolling'
                ? 'Spinning out of control!'
                : game.overspeedPhase === 'thrown'
                ? 'Wipeout! Soft landing!'
                : inSweetSpot
                ? autoCare
                  ? 'Perfect joyful cadence!'
                  : 'Perfect cadence! Bonus coins!'
                : game.speed > 88
                ? 'Danger! Too fast — slow down!'
                : 'Tap rhythmically to build speed'}
            </span>
            <button
              type="button"
              onClick={onSprintTap}
              disabled={isWipingOut}
              className={`px-5 py-2.5 rounded-xl font-semibold text-sm transition-transform whitespace-nowrap shrink-0 ${
                isWipingOut
                  ? 'bg-[#C9BEB0] text-[#786353] cursor-not-allowed'
                  : 'bg-[#C97A2B] hover:bg-[#AE651F] active:scale-95 text-white'
              }`}
            >
              {isWipingOut ? 'Wipeout!' : 'Sprint (Space)'}
            </button>
          </div>
        </>
      ) : (
        <div className="text-center py-1">
          <h2 className="font-display text-xl font-bold text-[#2C221E]">
            {game.wipedOut
              ? `Whoa! ${hamsterName} tumbled out!`
              : `Great Sprint, ${hamsterName}!`}
          </h2>
          <p className="text-sm text-[#6B5749] mt-1">
            Ran <span className="font-mono-num font-semibold text-[#2C221E]">{game.distanceMeters.toFixed(1)} m</span>{' '}
            · Best <span className="font-mono-num font-semibold text-[#2C221E]">{bestDistance.toFixed(1)} m</span>
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 text-base font-mono-num font-bold text-[#8C5A16]">
            {autoCare ? (
              <span className="text-xs font-sans font-semibold text-[#4A7C59]">
                Auto Care active · No coins earned
              </span>
            ) : (
              <>
                <Coins className="w-4 h-4 text-[#D49B2A]" />
                <span>+{game.coinsEarned} Sunflower Coins</span>
              </>
            )}
          </div>
          <div className="mt-4 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={onPlayAgain}
              className="px-4 py-2 rounded-xl bg-[#C97A2B] hover:bg-[#AE651F] text-white text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Run Again
            </button>
            <button
              type="button"
              onClick={onExit}
              className="px-4 py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E4DACB] text-[#2C221E] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Back to Room
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
