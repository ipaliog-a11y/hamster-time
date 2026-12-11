import React, { useState } from 'react';
import { FolderOpen, Save, Sparkles, Trash2, Trophy, X } from 'lucide-react';
import { GYM_MAX_SAVED_TRACKS, GYM_PRESET_TRACKS } from '../game/gymTrack';
import { GymTrackPiece, SavedGymTrack } from '../game/types';

interface GymTracksModalProps {
  savedTracks: SavedGymTrack[];
  activeSavedTrackId: string | null;
  currentPieceCount: number;
  onSaveTrack: (name: string, overwriteId?: string) => void;
  onLoadTrack: (pieces: GymTrackPiece[], savedId: string | null, label: string) => void;
  onDeleteTrack: (id: string) => void;
  onClose: () => void;
}

export const GymTracksModal: React.FC<GymTracksModalProps> = ({
  savedTracks,
  activeSavedTrackId,
  currentPieceCount,
  onSaveTrack,
  onLoadTrack,
  onDeleteTrack,
  onClose,
}) => {
  const activeSaved = savedTracks.find((t) => t.id === activeSavedTrackId) ?? null;
  const [nameInput, setNameInput] = useState(activeSaved?.name ?? '');

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    onSaveTrack(trimmed);
    setNameInput('');
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Saved Gym Tracks"
        onClick={(e) => e.stopPropagation()}
        className="w-[min(560px,95vw)] max-h-[85dvh] flex flex-col rounded-2xl bg-[rgba(250,247,242,0.98)] border border-[#DFD5C8] shadow-[0_24px_60px_rgba(44,34,30,0.3)] text-[#2C221E] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#E7DDD0]">
          <div>
            <h2 className="font-display text-lg font-bold leading-tight">
              Gym Tracks &amp; Presets
            </h2>
            <p className="text-xs text-[#786353] mt-0.5">
              Save up to {GYM_MAX_SAVED_TRACKS} custom 3D courses or load a built-in arena.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Tracks"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto cozy-scroll space-y-5">
          {/* Save Current Track Form */}
          <div className="rounded-xl bg-[#FFFDF9] border border-[#E6DCCF] p-3.5">
            <div className="text-xs font-bold text-[#2C221E] mb-2">
              Save Current Track ({currentPieceCount} pieces)
            </div>
            <form onSubmit={handleSaveNew} className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                maxLength={32}
                placeholder="e.g. Turbo Sky Loop"
                className="flex-1 min-w-[160px] px-3 py-1.5 rounded-xl bg-[#FAF6EE] border border-[#DDD1C0] text-xs text-[#2C221E] focus:outline-none focus:border-[#4A7C59]"
              />
              <button
                type="submit"
                disabled={!nameInput.trim() || savedTracks.length >= GYM_MAX_SAVED_TRACKS}
                className="px-3.5 py-1.5 rounded-xl bg-[#4A7C59] hover:bg-[#3C6849] disabled:opacity-45 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                Save New
              </button>
              {activeSaved && (
                <button
                  type="button"
                  onClick={() => onSaveTrack(nameInput.trim() || activeSaved.name, activeSaved.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#C97A2B] hover:bg-[#AF661E] text-white text-xs font-semibold transition-colors"
                >
                  Update “{activeSaved.name}”
                </button>
              )}
            </form>
          </div>

          {/* Saved Tracks List */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#786353] mb-2 flex items-center gap-1.5">
              <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
              Your Saved Tracks ({savedTracks.length}/{GYM_MAX_SAVED_TRACKS})
            </h3>
            {savedTracks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DCCFBE] p-4 text-center text-xs text-[#786353]">
                No saved tracks yet. Name your current course above and click Save New!
              </div>
            ) : (
              <div className="space-y-2">
                {savedTracks.map((track) => {
                  const isActive = track.id === activeSavedTrackId;
                  return (
                    <div
                      key={track.id}
                      className={`rounded-xl p-3 border flex items-center justify-between gap-3 ${
                        isActive
                          ? 'bg-[#FFFDF9] border-[#4A7C59] ring-1 ring-[#4A7C59]/25'
                          : 'bg-[#FFFDF9] border-[#E6DCCF]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-[#2C221E] truncate">
                          {track.name}
                        </div>
                        <div className="text-[11px] text-[#786353] flex items-center gap-2 mt-0.5">
                          <span>{track.pieces.length} pieces</span>
                          {track.bestTimeSec !== undefined && (
                            <span className="inline-flex items-center gap-1 text-[#A4601E] font-semibold font-mono-num">
                              <Trophy className="w-3 h-3" aria-hidden="true" />
                              Best {track.bestTimeSec.toFixed(2)}s
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLoadTrack(track.pieces, track.id, track.name)}
                          className="px-3 py-1.5 rounded-lg bg-[#4A7C59] hover:bg-[#3C6849] text-white text-xs font-semibold transition-colors"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTrack(track.id)}
                          aria-label={`Delete ${track.name}`}
                          className="p-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#FCE5E5] text-[#6B5749] hover:text-[#A83236] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Built-in Presets */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#786353] mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Built-in Arena Presets
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {GYM_PRESET_TRACKS.map((preset) => (
                <div
                  key={preset.id}
                  className="rounded-xl bg-[#FFFDF9] border border-[#E6DCCF] p-3 flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="text-xs font-bold text-[#2C221E]">{preset.name}</div>
                    <p className="text-[11px] text-[#786353] mt-1 leading-snug">
                      {preset.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLoadTrack(preset.pieces, null, preset.name)}
                    className="w-full py-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] text-xs font-semibold text-[#2C221E] transition-colors"
                  >
                    Load Preset
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
