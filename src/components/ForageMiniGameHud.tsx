import React from 'react';
import { Archive, Coins, Sparkles, Timer, Trophy, X } from 'lucide-react';
import { calculateForageCoins, calculateForageMultiplier } from '../game/catalog';
import { ForageGameState } from '../game/types';

interface ForageMiniGameHudProps {
  hamsterName: string;
  game: ForageGameState;
  bestScore: number;
  autoCare: boolean;
  onNearestTreat: () => void;
  onBankStash: () => void;
  onPlayAgain: () => void;
  onExit: () => void;
}

export const ForageMiniGameHud: React.FC<ForageMiniGameHudProps> = ({
  hamsterName,
  game,
  bestScore,
  autoCare,
  onNearestTreat,
  onBankStash,
  onPlayAgain,
  onExit,
}) => {
  const multiplier = calculateForageMultiplier(game.carrying);
  const potentialBank = Math.round(game.carriedPoints * multiplier);
  const liveScore = game.bankedScore + Math.round(game.carriedPoints * 0.5);
  const estimatedCoins = calculateForageCoins(liveScore, game.treatsCollected, autoCare);
  const cheeksFull = game.carrying >= game.maxCarry;

  return (
    <div className="fixed bottom-3 sm:bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(560px,94vw)] rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_18px_44px_rgba(44,34,30,0.22)] px-3.5 sm:px-5 py-3 sm:py-4 text-[#2C221E]">
      {!game.finished ? (
        <>
          <div className="flex items-start sm:items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-display text-base font-bold leading-tight">
                Seed Rush · {hamsterName}
              </h2>
              <p className="text-xs text-[#786353]">
                Tap glowing treats to stuff cheeks, then tap the golden ring or Bank to stash!
              </p>
            </div>
            <button
              type="button"
              onClick={onExit}
              aria-label="Exit Seed Rush"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] transition-colors shrink-0 touch-manipulation"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Metrics Row */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num text-[#4D3D33]">
            <span className="flex items-center gap-1.5">
              <Timer className="w-3.5 h-3.5 text-[#C97A2B]" aria-hidden="true" />
              {game.timeLeft.toFixed(1)}s left
            </span>
            <span className="flex items-center gap-1.5 font-semibold">
              <Trophy className="w-3.5 h-3.5 text-[#4A7C59]" aria-hidden="true" />
              {game.bankedScore} pts
              {game.carrying > 0 && (
                <span className="text-[#C97A2B]">(+{potentialBank})</span>
              )}
            </span>
            <span className={autoCare ? 'text-[#4A7C59]' : 'text-[#8C5A16]'}>
              {autoCare ? 'Auto Care · 0 coins' : `Est. +${estimatedCoins} coins`}
            </span>
          </div>

          {/* Cheek-Pouch Fill Pips & Multiplier */}
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-[#5C493C]">Cheeks:</span>
              <div
                className="flex items-center gap-1"
                role="meter"
                aria-label="Cheek pouch fullness"
                aria-valuemin={0}
                aria-valuemax={game.maxCarry}
                aria-valuenow={game.carrying}
              >
                {Array.from({ length: game.maxCarry }).map((_, idx) => {
                  const filled = idx < game.carrying;
                  return (
                    <span
                      key={idx}
                      className={`w-4 h-2.5 rounded-full border transition-colors ${
                        filled
                          ? cheeksFull
                            ? 'bg-[#C4514B] border-[#A73E39]'
                            : 'bg-[#C97A2B] border-[#AE651F]'
                          : 'bg-[#EAE2D6] border-[#D8CBB9]'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#6A574A] ml-1">
                {game.carrying}/{game.maxCarry}
              </span>
            </div>

            <span
              className={`px-2 py-0.5 rounded-md font-mono-num text-[11px] font-bold ${
                game.carrying >= 3
                  ? 'bg-[#4A7C59]/15 text-[#3B6A49]'
                  : 'bg-[#EFE8DC] text-[#6B5749]'
              }`}
            >
              {multiplier.toFixed(2).replace(/\.00$/, '')}× stash bonus
            </span>
          </div>

          {/* Action Row (great for both quick mouse and keyboard play) */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6B5749]">
              {cheeksFull
                ? 'Cheeks stuffed! Scurrying to stash!'
                : game.carrying >= 3
                ? 'Big haul — bank now for huge bonus!'
                : 'Grab golden snacks for 24 pts'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onNearestTreat}
                disabled={cheeksFull}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  cheeksFull
                    ? 'bg-[#EBE3D7] text-[#9E8D7D] cursor-not-allowed'
                    : 'bg-[#EFE8DC] hover:bg-[#E4DACB] text-[#2C221E]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-[#C97A2B]" aria-hidden="true" />
                Nearest (Space)
              </button>
              <button
                type="button"
                onClick={onBankStash}
                disabled={game.carrying === 0}
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  game.carrying > 0
                    ? 'bg-[#4A7C59] hover:bg-[#3C6849] text-white'
                    : 'bg-[#EBE3D7] text-[#9E8D7D] cursor-not-allowed'
                }`}
              >
                <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                Bank Stash (B)
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="text-center py-1">
          <h2 className="font-display text-xl font-bold text-[#2C221E]">
            Cozy Haul, {hamsterName}!
          </h2>
          <p className="text-sm text-[#6B5749] mt-1">
            Scored <span className="font-mono-num font-semibold text-[#2C221E]">{game.bankedScore} pts</span>{' '}
            ({game.treatsCollected} treats{game.goldenCollected > 0 ? ` · ${game.goldenCollected} golden` : ''}) · Best{' '}
            <span className="font-mono-num font-semibold text-[#2C221E]">{bestScore} pts</span>
          </p>
          <div className="mt-3 inline-flex items-center gap-1.5 text-base font-mono-num font-bold text-[#8C5A16]">
            {autoCare ? (
              <span className="text-xs font-sans font-semibold text-[#4A7C59]">
                Auto Care active · No coins earned
              </span>
            ) : (
              <>
                <Coins className="w-4 h-4 text-[#D49B2A]" aria-hidden="true" />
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
              Forage Again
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
