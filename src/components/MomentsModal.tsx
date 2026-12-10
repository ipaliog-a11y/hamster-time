import React from 'react';
import { BookOpen, CheckCircle2, Coins, Download, Lock, Sparkles, X } from 'lucide-react';
import { HAMSTER_MOMENTS, HamsterMomentSpec } from '../game/moments';

export interface CapturedPhotoState {
  dataUrl: string;
  hamsterName: string;
  matchedMoments: HamsterMomentSpec[];
  newlyUnlocked: HamsterMomentSpec[];
  coinsEarned: number;
  capturedAtLabel: string;
}

interface PolaroidPreviewModalProps {
  photo: CapturedPhotoState;
  onClose: () => void;
  onOpenJournal: () => void;
}

export const PolaroidPreviewModal: React.FC<PolaroidPreviewModalProps> = ({
  photo,
  onClose,
  onOpenJournal,
}) => {
  const handleDownload = () => {
    const link = document.createElement('a');
    const slug = photo.hamsterName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'hamster';
    link.href = photo.dataUrl;
    link.download = `${slug}-moment.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const primaryMoment = photo.newlyUnlocked[0] ?? photo.matchedMoments[0] ?? null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Captured hamster photo"
    >
      <div className="relative w-full max-w-[420px] rounded-2xl bg-[#FFFDF9] border border-[#E2D6C6] shadow-[0_24px_60px_rgba(44,34,30,0.34)] p-4 text-[#2C221E]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo preview"
          className="absolute top-3 right-3 p-1.5 rounded-full bg-[#F3ECE1] hover:bg-[#E7DCCB] text-[#5E4B3E] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Polaroid Frame */}
        <div className="rounded-xl bg-white border border-[#EAE0D2] p-2.5 pb-4 shadow-inner">
          <div className="overflow-hidden rounded-lg bg-[#2C221E] aspect-[4/3]">
            <img
              src={photo.dataUrl}
              alt={`${photo.hamsterName} snapshot`}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="mt-3 px-1 flex items-center justify-between gap-2">
            <div>
              <div className="font-display text-base font-bold text-[#2C221E] leading-tight">
                {primaryMoment ? `${primaryMoment.emoji} ${primaryMoment.title}` : `${photo.hamsterName}'s Cozy Moment`}
              </div>
              <div className="text-[11px] text-[#7D6857] mt-0.5">
                {photo.hamsterName} · {photo.capturedAtLabel}
              </div>
            </div>
            {photo.coinsEarned > 0 && (
              <div className="px-2.5 py-1 rounded-full bg-[#FFF3D8] border border-[#E5C17B] text-[#8A5A12] text-xs font-bold flex items-center gap-1 shrink-0">
                <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                <span>+{photo.coinsEarned}</span>
              </div>
            )}
          </div>
        </div>

        {/* Newly Unlocked or Matched Moment Chips */}
        {photo.newlyUnlocked.length > 0 ? (
          <div className="mt-3 rounded-xl bg-[#EEF6EF] border border-[#C5DEC8] px-3 py-2 text-xs text-[#2E593B]">
            <div className="font-semibold flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                New Moment{photo.newlyUnlocked.length > 1 ? 's' : ''} Discovered!
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {photo.newlyUnlocked.map((m) => (
                <span
                  key={m.id}
                  className="px-2 py-0.5 rounded-full bg-white/90 border border-[#C5DEC8] text-[11px] font-semibold"
                >
                  {m.emoji} {m.title}
                </span>
              ))}
            </div>
          </div>
        ) : photo.matchedMoments.length > 0 ? (
          <div className="mt-3 rounded-xl bg-[#F6EFE4] border border-[#E4D7C5] px-3 py-2 text-[11px] text-[#6B5749]">
            Captured pose:{' '}
            <span className="font-semibold text-[#2C221E]">
              {photo.matchedMoments.map((m) => `${m.emoji} ${m.title}`).join(', ')}
            </span>{' '}
            (already in journal)
          </div>
        ) : (
          <div className="mt-3 rounded-xl bg-[#F6EFE4] border border-[#E4D7C5] px-3 py-2 text-[11px] text-[#6B5749]">
            Adorable portrait! Snap special poses like Pancake, Meerkat, or Sand Roll to unlock Journal rewards.
          </div>
        )}

        {/* Actions */}
        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="flex-1 py-2 px-3 rounded-xl bg-[#2C221E] hover:bg-[#40322C] text-[#FAF7F2] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Save PNG</span>
          </button>
          <button
            type="button"
            onClick={onOpenJournal}
            className="flex-1 py-2 px-3 rounded-xl bg-[#EFE8DC] hover:bg-[#E5DBCB] text-[#2C221E] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5 text-[#8C6239]" aria-hidden="true" />
            <span>Moments Journal</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface MomentsJournalModalProps {
  hamsterName: string;
  unlockedMoments: string[];
  onClose: () => void;
}

export const MomentsJournalModal: React.FC<MomentsJournalModalProps> = ({
  hamsterName,
  unlockedMoments,
  onClose,
}) => {
  const unlockedSet = new Set(unlockedMoments);
  const total = HAMSTER_MOMENTS.length;
  const count = HAMSTER_MOMENTS.filter((m) => unlockedSet.has(m.id)).length;
  const pct = Math.round((count / Math.max(1, total)) * 100);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Hamster Moments Journal"
    >
      <div className="relative w-full max-w-[560px] max-h-[84vh] flex flex-col rounded-2xl bg-[#FAF7F2] border border-[#DFD5C8] shadow-[0_24px_60px_rgba(44,34,30,0.34)] text-[#2C221E] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E7DDD0] bg-[#FFFDF9] flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold leading-tight flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#C97A2B]" aria-hidden="true" />
              <span>{hamsterName}&apos;s Moments Journal</span>
            </h2>
            <p className="text-xs text-[#786353] mt-0.5">
              Use the Photo button to capture candid hamster behaviors and earn Sunflower Coins.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Moments Journal"
            className="p-1.5 rounded-full bg-[#EFE8DC] hover:bg-[#E4DACB] text-[#5E4B3E] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="px-5 py-3 bg-[#F5EFE6] border-b border-[#E7DDD0]">
          <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
            <span className="text-[#5E4B3E]">Discovery Progress</span>
            <span className="font-mono-num text-[#2C221E]">
              {count} / {total} ({pct}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#E4DACB] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#4A7C59] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Moments Grid */}
        <div className="p-4 overflow-y-auto cozy-scroll grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {HAMSTER_MOMENTS.map((moment) => {
            const isUnlocked = unlockedSet.has(moment.id);
            return (
              <div
                key={moment.id}
                className={`rounded-xl p-3 border transition-colors ${
                  isUnlocked
                    ? 'bg-[#FFFDF9] border-[#C6DFCA] shadow-[0_2px_10px_rgba(74,124,89,0.08)]'
                    : 'bg-[#F4EEE4]/75 border-dashed border-[#D8CCB9]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`text-xl leading-none select-none ${isUnlocked ? '' : 'grayscale opacity-50'}`}
                      aria-hidden="true"
                    >
                      {moment.emoji}
                    </span>
                    <div className="font-display text-sm font-bold truncate">
                      {isUnlocked ? moment.title : '???'}
                    </div>
                  </div>
                  {isUnlocked ? (
                    <CheckCircle2 className="w-4 h-4 text-[#4A7C59] shrink-0" aria-label="Discovered" />
                  ) : (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#EFE7D8] text-[#8A5A12] text-[10px] font-bold shrink-0">
                      <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                      +{moment.rewardCoins}
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-[#6E5A4B]">
                  {moment.hint}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
