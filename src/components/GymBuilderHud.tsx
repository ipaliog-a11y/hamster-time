import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  DoorOpen,
  FolderOpen,
  Move,
  Play,
  RotateCw,
  Square,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {
  GYM_GRID_Y,
  GYM_PIECES,
  GYM_PIECES_BY_ID,
  GymTrackSolveResult,
} from '../game/gymTrack';
import {
  GymPieceCategory,
  GymPieceId,
  GymRunState,
  GymTrackEffect,
  GymTrackPiece,
} from '../game/types';

interface GymBuilderHudProps {
  hamsterName: string;
  pieceCount: number;
  solveResult: GymTrackSolveResult;
  buildLayer: number;
  placingPieceId: GymPieceId | null;
  placingRotation: 0 | 90 | 180 | 270;
  selectedPiece: GymTrackPiece | null;
  hoverInfo: { x: number; y: number; z: number; valid: boolean; snapped: boolean } | null;
  runState: GymRunState;
  activeTrackName: string | null;
  autoCare: boolean;
  onChangeLayer: (layer: number) => void;
  onSelectPalettePiece: (pieceId: GymPieceId | null) => void;
  onRotate: () => void;
  onMoveSelected: () => void;
  onRotateSelected: () => void;
  onDeleteSelected: () => void;
  onStartRun: () => void;
  onStopRun: () => void;
  onOpenTracks: () => void;
  onClearTrack: () => void;
  onOpenRooms: () => void;
}

const CATEGORIES: Array<{ id: GymPieceCategory; label: string }> = [
  { id: 'core', label: 'Start / End' },
  { id: 'tube', label: '3D Tubes' },
  { id: 'trap', label: 'Traps' },
  { id: 'prop', label: 'Props' },
];

const EFFECT_BADGE: Record<GymTrackEffect, { label: string; cls: string } | null> = {
  none: null,
  boost: { label: '⚡ Speed Boost!', cls: 'bg-[#FFF0D8] text-[#B85E12] border-[#F0C27B]' },
  slow: { label: '🍯 Sticky Honey!', cls: 'bg-[#FDF4DC] text-[#8F5B14] border-[#E4C276]' },
  bounce: { label: '🌀 Spring Jump!', cls: 'bg-[#FCE5E5] text-[#A83236] border-[#E8A5A7]' },
  spin: { label: '🎡 Dizzy Spin!', cls: 'bg-[#F3E6FA] text-[#733D85] border-[#CFAEE0]' },
  hoop: { label: '⭕ Hoop Leap!', cls: 'bg-[#FDEAE3] text-[#B54624] border-[#EDB39E]' },
};

export const GymBuilderHud: React.FC<GymBuilderHudProps> = ({
  hamsterName,
  pieceCount,
  solveResult,
  buildLayer,
  placingPieceId,
  placingRotation,
  selectedPiece,
  hoverInfo,
  runState,
  activeTrackName,
  autoCare,
  onChangeLayer,
  onSelectPalettePiece,
  onRotate,
  onMoveSelected,
  onRotateSelected,
  onDeleteSelected,
  onStartRun,
  onStopRun,
  onOpenTracks,
  onClearTrack,
  onOpenRooms,
}) => {
  const [activeCategory, setActiveCategory] = useState<GymPieceCategory>('tube');

  const categoryPieces = GYM_PIECES.filter((p) => p.category === activeCategory);
  const placingDef = placingPieceId ? GYM_PIECES_BY_ID[placingPieceId] : null;
  const selectedDef = selectedPiece ? GYM_PIECES_BY_ID[selectedPiece.pieceId] : null;
  const effectBadge = EFFECT_BADGE[runState.activeEffect];

  // ==================== TEST RUN OVERLAY ====================
  if (runState.active) {
    return (
      <>
        {/* Top Live Run Progress Pill */}
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-25 pointer-events-auto flex flex-col items-center gap-2">
          <div className="rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_12px_32px_rgba(44,34,30,0.18)] px-4 py-2.5 flex items-center gap-4 text-xs text-[#2C221E]">
            <div className="flex items-center gap-2">
              <span className="text-base" aria-hidden="true">🏟️</span>
              <div>
                <div className="font-bold leading-tight">{hamsterName} is Running!</div>
                <div className="text-[11px] text-[#786353] font-mono-num">
                  {runState.elapsedSec.toFixed(2)}s · {Math.round(runState.progress * 100)}%
                </div>
              </div>
            </div>

            <div className="w-28 sm:w-40 h-2.5 rounded-full bg-[#E8DFD2] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#4A7C59] transition-[width] duration-75"
                style={{ width: `${Math.round(runState.progress * 100)}%` }}
              />
            </div>

            {!runState.finished && (
              <button
                type="button"
                onClick={onStopRun}
                className="px-3 py-1.5 rounded-xl bg-[#C4514B] hover:bg-[#AA403B] text-white font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                Stop
              </button>
            )}
          </div>

          {effectBadge && !runState.finished && (
            <div
              className={`px-3 py-1 rounded-full border text-xs font-bold shadow-sm ${effectBadge.cls}`}
            >
              {effectBadge.label}
            </div>
          )}
        </div>

        {/* Finish Celebration Card */}
        {runState.finished && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(420px,92vw)] rounded-2xl bg-[rgba(250,247,242,0.98)] border border-[#DFD5C8] shadow-[0_20px_50px_rgba(44,34,30,0.28)] p-4 text-center text-[#2C221E]">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-2xl bg-[#FFF3D1] border border-[#E8C574] text-[#C68218] mb-2">
              <Trophy className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="font-display text-lg font-bold">Course Complete!</h3>
            <p className="text-xs text-[#6B5749] mt-0.5">
              {hamsterName} cleared the track in{' '}
              <span className="font-bold font-mono-num text-[#2C221E]">
                {runState.elapsedSec.toFixed(2)}s
              </span>
              {runState.isNewBest ? ' — New Best Time!' : '!'}
            </p>
            <div className="mt-2.5 flex items-center justify-center gap-2 text-xs font-semibold">
              <span className="px-2.5 py-1 rounded-full bg-[#EAF3EC] text-[#2F6842]">
                +12 Happiness
              </span>
              {!autoCare && runState.coinsEarned > 0 && (
                <span className="px-2.5 py-1 rounded-full bg-[#FFF3D1] text-[#A4601E]">
                  +{runState.coinsEarned} Coins
                </span>
              )}
            </div>
            <div className="mt-3.5 flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onStartRun}
                className="px-4 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3C6849] text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                Run Again
              </button>
              <button
                type="button"
                onClick={onStopRun}
                className="px-4 py-2 rounded-xl bg-[#EFE8DC] hover:bg-[#E4DACB] text-[#2C221E] text-xs font-semibold transition-colors"
              >
                Edit Track
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  // ==================== BUILD MODE HUD ====================
  return (
    <>
      {/* Top Track Status & Actions Strip */}
      <div className="fixed top-[72px] sm:top-[76px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[96vw] rounded-2xl bg-[rgba(250,247,242,0.95)] border border-[#DFD5C8] shadow-[0_10px_28px_rgba(44,34,30,0.14)] px-3 py-2 flex flex-wrap items-center justify-center gap-2 text-xs text-[#2C221E]">
        {solveResult.valid ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAF3EC] border border-[#B9D5BF] text-[#2F6842] font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {activeTrackName ? `${activeTrackName} · ` : ''}
              Ready ({solveResult.routePieceIds.length} connected)
            </span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FDF3E3] border border-[#E6C792] text-[#8C5A16] font-semibold">
            <span>{solveResult.reason ?? 'Connect Start to Finish'}</span>
          </span>
        )}

        <button
          type="button"
          onClick={onStartRun}
          disabled={!solveResult.valid}
          title={
            solveResult.valid
              ? 'Run your hamster through the track!'
              : solveResult.reason ?? 'Connect Start to Finish first'
          }
          className={`px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
            solveResult.valid
              ? 'bg-[#4A7C59] hover:bg-[#3C6849] text-white shadow-sm'
              : 'bg-[#E8DFD2] text-[#9A8879] cursor-not-allowed'
          }`}
        >
          <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
          Run Track
        </button>

        <button
          type="button"
          onClick={onOpenTracks}
          className="px-3 py-1.5 rounded-xl bg-[#EFE8DC] hover:bg-[#E4DACB] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#8C5A16]" aria-hidden="true" />
          Tracks
        </button>

        <button
          type="button"
          onClick={onClearTrack}
          disabled={pieceCount === 0}
          title="Clear all pieces in the Gym"
          className="px-2.5 py-1.5 rounded-xl bg-[#EFE8DC] hover:bg-[#F5DDD9] hover:text-[#A43832] disabled:opacity-45 font-semibold flex items-center gap-1 transition-colors whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">Clear</span>
        </button>

        <button
          type="button"
          onClick={onOpenRooms}
          className="px-3 py-1.5 rounded-xl bg-[#2C221E] hover:bg-[#3F312B] text-[#FAF7F2] font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <DoorOpen className="w-3.5 h-3.5" aria-hidden="true" />
          Rooms
        </button>
      </div>

      {/* Right-Side 3D Elevation Layer Stepper */}
      <div className="fixed right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 pointer-events-auto rounded-2xl bg-[rgba(250,247,242,0.95)] border border-[#DFD5C8] shadow-[0_10px_28px_rgba(44,34,30,0.14)] p-2 flex flex-col items-center gap-1.5 text-[#2C221E]">
        <span className="text-[10px] uppercase tracking-wider font-bold text-[#786353]">
          Height
        </span>
        <button
          type="button"
          onClick={() => onChangeLayer(Math.min(GYM_GRID_Y - 1, buildLayer + 1))}
          disabled={buildLayer >= GYM_GRID_Y - 1}
          title="Raise build layer (E)"
          aria-label="Raise build layer"
          className="w-9 h-8 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] disabled:opacity-40 flex items-center justify-center transition-colors"
        >
          <ArrowUp className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="flex flex-col-reverse gap-1 py-0.5">
          {Array.from({ length: GYM_GRID_Y }, (_, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => onChangeLayer(idx)}
              className={`w-9 h-6 rounded-md text-[11px] font-bold font-mono-num transition-colors ${
                buildLayer === idx
                  ? 'bg-[#4A7C59] text-white'
                  : 'bg-[#F5EFE6] text-[#6B5749] hover:bg-[#EAE0D2]'
              }`}
            >
              Y{idx}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => onChangeLayer(Math.max(0, buildLayer - 1))}
          disabled={buildLayer <= 0}
          title="Lower build layer (Q)"
          aria-label="Lower build layer"
          className="w-9 h-8 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] disabled:opacity-40 flex items-center justify-center transition-colors"
        >
          <ArrowDown className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* Contextual Placing or Selected Piece Mini-Bar */}
      {(placingDef || selectedDef) && (
        <div className="fixed bottom-[126px] sm:bottom-[116px] left-1/2 -translate-x-1/2 z-25 pointer-events-auto max-w-[94vw] rounded-xl bg-[rgba(250,247,242,0.97)] border border-[#DFD5C8] shadow-[0_10px_28px_rgba(44,34,30,0.16)] px-3 py-1.5 flex flex-wrap items-center justify-center gap-2 text-xs text-[#2C221E]">
          {placingDef ? (
            <>
              <span className="font-semibold">
                {placingDef.emoji} Placing {placingDef.name}{' '}
                <span className="font-mono-num text-[#786353]">({placingRotation}°)</span>
              </span>
              {hoverInfo && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-mono-num font-semibold ${
                    hoverInfo.snapped
                      ? 'bg-[#DDF5F2] text-[#17786E]'
                      : hoverInfo.valid
                      ? 'bg-[#EAF3EC] text-[#2F6842]'
                      : 'bg-[#FCE5E5] text-[#A83236]'
                  }`}
                >
                  {hoverInfo.snapped ? 'Snapped ' : ''}({hoverInfo.x},{hoverInfo.y},{hoverInfo.z})
                </span>
              )}
              <button
                type="button"
                onClick={onRotate}
                className="px-2.5 py-1 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] font-semibold flex items-center gap-1 transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                Rotate (R)
              </button>
              <button
                type="button"
                onClick={() => onSelectPalettePiece(null)}
                className="px-2.5 py-1 rounded-lg border border-[#D8CBB9] hover:bg-[#EFE8DC] font-semibold flex items-center gap-1 transition-colors"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                Done
              </button>
            </>
          ) : selectedDef ? (
            <>
              <span className="font-semibold">
                {selectedDef.emoji} Selected: {selectedDef.name}
              </span>
              <button
                type="button"
                onClick={onMoveSelected}
                className="px-2.5 py-1 rounded-lg bg-[#C97A2B] hover:bg-[#AF661E] text-white font-semibold flex items-center gap-1 transition-colors"
              >
                <Move className="w-3.5 h-3.5" aria-hidden="true" />
                Move
              </button>
              <button
                type="button"
                onClick={onRotateSelected}
                className="px-2.5 py-1 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] font-semibold flex items-center gap-1 transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
                Rotate
              </button>
              <button
                type="button"
                onClick={onDeleteSelected}
                className="px-2.5 py-1 rounded-lg bg-[#FCE5E5] hover:bg-[#F7CECE] text-[#A83236] font-semibold flex items-center gap-1 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                Delete
              </button>
            </>
          ) : null}
        </div>
      )}

      {/* Bottom 3D Track Builder Piece Palette */}
      <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[min(860px,96vw)] rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_14px_36px_rgba(44,34,30,0.18)] px-3 py-2 text-[#2C221E]">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                  activeCategory === cat.id
                    ? 'bg-[#2C221E] text-[#FAF7F2]'
                    : 'bg-[#EFE8DC] text-[#5E4B3E] hover:bg-[#E4DACB]'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>
          <span className="hidden md:inline text-[11px] text-[#786353]">
            Hover open teal rings to snap · Drag to orbit · Q/E height · R rotate
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto cozy-scroll pb-0.5">
          {categoryPieces.map((piece) => {
            const active = placingPieceId === piece.id;
            return (
              <button
                key={piece.id}
                type="button"
                onClick={() => onSelectPalettePiece(active ? null : piece.id)}
                title={piece.description}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#2C221E] text-[#FAF7F2] border-[#2C221E] shadow-sm'
                    : 'bg-[#FFFDF9] text-[#2C221E] border-[#E4D9C9] hover:border-[#B69F86]'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-sm shrink-0"
                  style={{
                    backgroundColor: active ? piece.accentHex : piece.secondaryHex,
                  }}
                  aria-hidden="true"
                >
                  {piece.emoji}
                </span>
                <span className="text-xs font-semibold">{piece.shortName}</span>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
};
