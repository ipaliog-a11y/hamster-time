import React, { useEffect, useRef } from 'react';
import { Check, Lock, Sparkles, X } from 'lucide-react';
import {
  ROOM_ORDER,
  ROOM_SPECS,
  ROOM_UNLOCK_DAYS,
  allRoomsUnlocked,
  newestUnlockedRoom,
  nextLockedRoom,
} from '../game/rooms';
import { RoomId } from '../game/types';

interface RoomTravelModalProps {
  currentRoom: RoomId;
  unlockedRooms: RoomId[];
  daysInNewestRoom: number;
  onTravel: (room: RoomId) => void;
  onClose: () => void;
}

export const RoomTravelModal: React.FC<RoomTravelModalProps> = ({
  currentRoom,
  unlockedRooms,
  daysInNewestRoom,
  onTravel,
  onClose,
}) => {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const newest = newestUnlockedRoom(unlockedRooms);
  const nextLocked = nextLockedRoom(unlockedRooms);
  const allUnlocked = allRoomsUnlocked(unlockedRooms);

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Room Travel"
        onClick={(e) => e.stopPropagation()}
        className="w-[min(680px,95vw)] max-h-[85dvh] flex flex-col rounded-2xl bg-[rgba(250,247,242,0.98)] border border-[#DFD5C8] shadow-[0_24px_60px_rgba(44,34,30,0.3)] text-[#2C221E] overflow-hidden focus:outline-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E7DDD0]">
          <div>
            <h2 className="font-display text-lg font-bold leading-tight">Rooms &amp; Travel</h2>
            <p className="text-xs text-[#786353] mt-0.5">
              {allUnlocked
                ? 'All 4 rooms unlocked — jump freely between any room!'
                : `Spend ${ROOM_UNLOCK_DAYS} in-game days in your newest room to unlock the next one.`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rooms"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* All-unlocked celebration banner */}
        {allUnlocked && (
          <div className="mx-5 mt-4 px-3.5 py-2.5 rounded-xl bg-[#EAF3EC] border border-[#B9D5BF] text-[#2F6842] text-xs font-semibold flex items-center gap-2">
            <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>All rooms unlocked — jump anywhere you want! Each room keeps its own layout.</span>
          </div>
        )}

        {/* Special Always-Open Activity Location: Hamster Gym */}
        <div className="px-5 pt-4">
          {(() => {
            const gymSpec = ROOM_SPECS.gym;
            const isInGym = currentRoom === 'gym';
            return (
              <div
                className={`rounded-2xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                  isInGym
                    ? 'bg-[#FFFDF9] border-[#C97A2B] ring-1 ring-[#C97A2B]/30'
                    : 'bg-gradient-to-r from-[#F4F9F5] to-[#FFFDF8] border-[#BFD6C5]'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="w-11 h-11 rounded-xl bg-[#E3F1E7] border border-[#B9D5BF] flex items-center justify-center text-2xl shrink-0"
                    aria-hidden="true"
                  >
                    {gymSpec.emoji}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] uppercase tracking-wider font-bold text-[#2F6842]">
                        Special Location · Always Open
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#E3F1E7] text-[#2F6842] text-[10px] font-bold">
                        3D Track Builder
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#2C221E] mt-0.5">{gymSpec.name}</h3>
                    <p className="text-xs text-[#6B5749] mt-0.5 leading-relaxed">
                      {gymSpec.description}
                    </p>
                  </div>
                </div>
                <div className="flex justify-end shrink-0">
                  {isInGym ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FBEBD8] text-[#A4601E] text-xs font-semibold">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      Here
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onTravel('gym')}
                      className="px-4 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3C6849] text-white text-xs font-bold transition-colors whitespace-nowrap"
                    >
                      Enter Gym
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        {/* Room Cards */}
        <div className="p-5 overflow-y-auto cozy-scroll grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {ROOM_ORDER.map((roomId, idx) => {
            const spec = ROOM_SPECS[roomId];
            const isUnlocked = unlockedRooms.includes(roomId);
            const isCurrent = currentRoom === roomId;
            const isNewest = newest === roomId && !allUnlocked && nextLocked !== null;
            const pct = Math.min(100, Math.max(0, (daysInNewestRoom / ROOM_UNLOCK_DAYS) * 100));

            return (
              <div
                key={roomId}
                className={`rounded-2xl p-4 border flex flex-col justify-between gap-3 transition-colors ${
                  isCurrent
                    ? 'bg-[#FFFDF9] border-[#C97A2B] ring-1 ring-[#C97A2B]/30'
                    : isUnlocked
                    ? 'bg-[#FFFDF9] border-[#E6DCCF]'
                    : 'bg-[#F3ECE2]/75 border-[#E2D8CA] opacity-85'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-10 h-10 rounded-xl bg-[#EFE6D7] border border-[#DFD5C8] flex items-center justify-center text-xl shrink-0"
                        aria-hidden="true"
                      >
                        {spec.emoji}
                      </span>
                      <div className="min-w-0">
                        <div className="text-[10px] uppercase tracking-wider font-semibold text-[#8A7463]">
                          Room {idx + 1} {spec.outdoor ? '· Outdoors' : '· Indoors'}
                        </div>
                        <h3 className="text-sm font-bold text-[#2C221E] truncate">{spec.name}</h3>
                      </div>
                    </div>

                    {isCurrent ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FBEBD8] text-[#A4601E] text-[11px] font-semibold shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        Here
                      </span>
                    ) : !isUnlocked ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E8DFD2] text-[#786353] text-[11px] font-semibold shrink-0">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        Locked
                      </span>
                    ) : null}
                  </div>

                  <p className="text-xs text-[#6B5749] mt-2.5 leading-relaxed">{spec.description}</p>

                  {isNewest && nextLocked && (
                    <div className="mt-3 pt-2.5 border-t border-[#EFE7DA]">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-[#5E4B3E] mb-1">
                        <span>
                          Unlocking {ROOM_SPECS[nextLocked].emoji} {ROOM_SPECS[nextLocked].name}
                        </span>
                        <span className="font-mono-num">
                          {daysInNewestRoom.toFixed(1)} / {ROOM_UNLOCK_DAYS}d
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-[#EAE0D2] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#4A7C59] transition-[width] duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {!isCurrent && (
                        <p className="text-[11px] text-[#8C5A16] mt-1">
                          Travel here so your days count toward the next unlock!
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex justify-end pt-1">
                  {isCurrent ? (
                    <span className="text-xs font-semibold text-[#A4601E]">Current Room</span>
                  ) : isUnlocked ? (
                    <button
                      type="button"
                      onClick={() => onTravel(roomId)}
                      className="px-3.5 py-1.5 rounded-xl bg-[#4A7C59] hover:bg-[#3C6849] text-white text-xs font-semibold transition-colors"
                    >
                      Travel Here
                    </button>
                  ) : (
                    <span className="text-[11px] font-medium text-[#8A7463]">
                      {idx > 0
                        ? `Requires ${ROOM_UNLOCK_DAYS}d in ${ROOM_SPECS[ROOM_ORDER[idx - 1]].name}`
                        : 'Locked'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
