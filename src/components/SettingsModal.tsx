import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock, Gauge, RotateCcw, Sparkles, Music, SkipForward, Volume2, VolumeX, X } from 'lucide-react';
import { DayDurationMinutes, GraphicsQualitySetting, QualityTier } from '../game/types';
import { cozyAudio } from '../game/audio';

interface SettingsModalProps {
  playtimeDays: number;
  dayDurationMinutes: DayDurationMinutes;
  graphicsQuality?: GraphicsQualitySetting;
  activeQualityTier?: QualityTier;
  detectedQualityTier?: QualityTier;
  autoCare: boolean;
  muted: boolean;
  storedFoodCount: number;
  doctorVisits?: number;
  onChangeDayDuration: (minutes: DayDurationMinutes) => void;
  onChangeGraphicsQuality?: (quality: GraphicsQualitySetting) => void;
  onToggleAutoCare: () => void;
  onToggleMute: () => void;
  onResetGame: () => void;
  onClose: () => void;
}

const SPEED_STOPS: DayDurationMinutes[] = [2, 5, 10];
const QUALITY_OPTIONS: Array<{ value: GraphicsQualitySetting; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Med' },
  { value: 'high', label: 'High' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  playtimeDays,
  dayDurationMinutes,
  graphicsQuality = 'auto',
  activeQualityTier = 'high',
  detectedQualityTier = 'high',
  autoCare,
  muted,
  storedFoodCount,
  doctorVisits = 0,
  onChangeDayDuration,
  onChangeGraphicsQuality,
  onToggleAutoCare,
  onToggleMute,
  onResetGame,
  onClose,
}) => {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [musicMuted, setMusicMuted] = useState(cozyAudio.isMusicMuted());
  const [trackTitle, setTrackTitle] = useState(cozyAudio.getTrackTitle());
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const sliderIndex = Math.max(0, SPEED_STOPS.indexOf(dayDurationMinutes));
  const currentDay = Math.floor(playtimeDays) + 1;

  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => {
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/25 p-4">
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Game Settings"
        className="w-full max-w-[430px] rounded-2xl bg-[rgba(250,247,242,0.98)] border border-[#DFD5C8] shadow-[0_22px_54px_rgba(44,34,30,0.28)] p-5 text-[#2C221E] focus:outline-none"
      >
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#E7DDD0]">
          <div>
            <h2 className="font-display text-lg font-bold leading-tight">Settings</h2>
            <p className="text-xs text-[#786353]">Time speed, playtime, audio &amp; save management</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6A5648] hover:bg-[#EDE4D8] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Playtime Counter */}
        <div className="mt-4 rounded-xl bg-[#F4EEE4] border border-[#E5DACB] px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CalendarDays className="w-4 h-4 text-[#C97A2B]" aria-hidden="true" />
            <div>
              <div className="text-xs font-semibold text-[#5C493C]">Playtime</div>
              <div className="text-[11px] text-[#7D6655]">
                House stash: {storedFoodCount}/4 · Vet visits: {doctorVisits}/3
              </div>
            </div>
          </div>
          <div className="text-right font-mono-num">
            <div className="text-sm font-bold text-[#2C221E]">Day {currentDay}</div>
            <div className="text-[11px] text-[#786353]">{playtimeDays.toFixed(1)} days</div>
          </div>
        </div>

        {/* Time Speed Slider (1 day per 2 / 5 / 10 minutes) */}
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-1.5">
            <label
              htmlFor="time-speed-slider"
              className="font-semibold text-[#5C493C] flex items-center gap-1.5"
            >
              <Clock className="w-3.5 h-3.5 text-[#C97A2B]" aria-hidden="true" />
              Day Length Speed
            </label>
            <span className="font-mono-num font-semibold text-[#8C5A16]">
              1 day / {dayDurationMinutes} min
            </span>
          </div>
          <input
            id="time-speed-slider"
            type="range"
            min={0}
            max={2}
            step={1}
            value={sliderIndex}
            onChange={(e) => {
              const idx = Number(e.target.value);
              const next = SPEED_STOPS[idx] ?? 5;
              onChangeDayDuration(next);
            }}
            className="w-full accent-[#C97A2B] cursor-pointer"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num text-[#786353]">
            <span>2 min (Fast)</span>
            <span>5 min (Cozy)</span>
            <span>10 min (Slow)</span>
          </div>
        </div>

        {/* Graphics Quality */}
        {onChangeGraphicsQuality && (
          <div className="mt-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-[#5C493C] flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-[#C97A2B]" aria-hidden="true" />
                Graphics Quality
              </span>
              <span className="font-mono-num text-[11px] font-semibold text-[#8C5A16] capitalize">
                {graphicsQuality === 'auto'
                  ? `Auto (${activeQualityTier}${activeQualityTier !== detectedQualityTier ? ` · hw ${detectedQualityTier}` : ''})`
                  : activeQualityTier}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Graphics Quality">
              {QUALITY_OPTIONS.map((opt) => {
                const selected = graphicsQuality === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onChangeGraphicsQuality(opt.value)}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      selected
                        ? 'bg-[#2C221E] text-[#FAF7F2]'
                        : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Toggles */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#5C493C] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#4A7C59]" aria-hidden="true" />
              Auto Care Mode
            </span>
            <button
              type="button"
              aria-pressed={autoCare}
              onClick={onToggleAutoCare}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                autoCare
                  ? 'bg-[#4A7C59] text-white hover:bg-[#3C6849]'
                  : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
              }`}
            >
              {autoCare ? 'Enabled' : 'Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#5C493C] flex items-center gap-1.5">
              {muted ? (
                <VolumeX className="w-3.5 h-3.5 text-[#6A5648]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-[#6A5648]" aria-hidden="true" />
              )}
              Cozy Sound Effects (all audio)
            </span>
            <button
              type="button"
              aria-pressed={!muted}
              onClick={onToggleMute}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                !muted
                  ? 'bg-[#2C221E] text-[#FAF7F2]'
                  : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
              }`}
            >
              {muted ? 'Muted' : 'On'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#5C493C] flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-[#6A5648]" aria-hidden="true" />
              Music: {trackTitle}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Next track"
                onClick={() => setTrackTitle(cozyAudio.nextTrack())}
                className="p-1.5 rounded-lg bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]"
              >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-pressed={!musicMuted}
                onClick={() => {
                  const next = !musicMuted;
                  cozyAudio.setMusicMuted(next);
                  setMusicMuted(next);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  !musicMuted
                    ? 'bg-[#2C221E] text-[#FAF7F2]'
                    : 'bg-[#EFE8DC] text-[#5B493D] hover:bg-[#E5DBCB]'
                }`}
              >
                {musicMuted ? 'Muted' : 'On'}
              </button>
            </div>
          </div>
        </div>

        {/* Reset Game Section */}
        <div className="mt-5 pt-4 border-t border-[#E7DDD0]">
          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              className="w-full px-4 py-2.5 rounded-xl bg-[#F6E6E4] hover:bg-[#EED3CF] text-[#9E322D] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Game
            </button>
          ) : (
            <div className="rounded-xl bg-[#FDF1EF] border border-[#E5B8B3] p-3 text-center">
              <p className="text-xs font-semibold text-[#8C2824]">
                Reset all room items, coins, playtime, and adopt a new hamster?
              </p>
              <div className="mt-2.5 flex items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setConfirmingReset(false);
                    onResetGame();
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-[#C4514B] hover:bg-[#A63D38] text-white text-xs font-semibold transition-colors"
                >
                  Yes, Reset Game
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingReset(false)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#EFE8DC] hover:bg-[#E4DACB] text-[#2C221E] text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
