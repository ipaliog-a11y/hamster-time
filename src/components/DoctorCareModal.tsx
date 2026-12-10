import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Droplets,
  Heart,
  Home,
  RotateCcw,
  Sparkles,
  Stethoscope,
  Utensils,
} from 'lucide-react';
import {
  MAX_ALLOWED_DOCTOR_VISITS,
  formatCountdown,
  formatNeglectMetricLabel,
  getDoctorWaitSeconds,
  requiresGameResetForVisit,
} from '../game/sickness';
import { NeglectMetric, SicknessPhase } from '../game/types';

interface DoctorCareModalProps {
  hamsterName: string;
  phase: SicknessPhase;
  sickReason: NeglectMetric | null;
  doctorVisits: number;
  doctorReturnAtMs: number | null;
  onCallDoctor: () => void;
  onBringHome: () => void;
  onResetGame: () => void;
}

export const DoctorCareModal: React.FC<DoctorCareModalProps> = ({
  hamsterName,
  phase,
  sickReason,
  doctorVisits,
  doctorReturnAtMs,
  onCallDoctor,
  onBringHome,
  onResetGame,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (phase !== 'waiting_room' || doctorReturnAtMs === null) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [phase, doctorReturnAtMs]);

  if (phase === 'none') return null;

  // Non-blocking banner while the 3D cute ambulance drives in, boards the hamster, and drives off
  if (phase === 'ambulance_pickup') {
    return (
      <div
        role="status"
        className="fixed top-5 left-1/2 -translate-x-1/2 z-40 pointer-events-none flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#E2B4B0] shadow-[0_12px_30px_rgba(44,34,30,0.18)] text-[#2C221E]"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-[#D64541] animate-pulse" aria-hidden="true" />
        <Stethoscope className="w-4 h-4 text-[#C4514B]" aria-hidden="true" />
        <span className="text-xs sm:text-sm font-semibold">
          Ambulance is picking up {hamsterName} for the vet…
        </span>
      </div>
    );
  }

  // Prompt to Call Doctor to continue
  if (phase === 'sick') {
    const upcomingVisit = doctorVisits + 1;
    const isFinalResetVisit = requiresGameResetForVisit(upcomingVisit);
    const waitSeconds = getDoctorWaitSeconds(upcomingVisit);
    const metricLabel = formatNeglectMetricLabel(sickReason);

    return (
      <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/30 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${hamsterName} is sick`}
          className="w-full max-w-[430px] rounded-2xl bg-[rgba(250,247,242,0.98)] border border-[#E5C4BF] shadow-[0_24px_60px_rgba(44,34,30,0.3)] p-6 text-[#2C221E]"
        >
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#FCECEB] border border-[#E8B8B4] flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5 text-[#C4514B]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FCECEB] text-[#A83832] text-[11px] font-bold">
                <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                {isFinalResetVisit
                  ? '4th Sickness · Reset Required'
                  : `Doctor Visit ${upcomingVisit} of ${MAX_ALLOWED_DOCTOR_VISITS}`}
              </div>
              <h2 className="mt-1.5 font-display text-xl font-bold leading-tight">
                {hamsterName} got sick!
              </h2>
              <p className="mt-1 text-xs text-[#6B5749] leading-relaxed">
                {metricLabel} stayed at <span className="font-bold text-[#A83832]">0%</span> for
                more than 2 days. Call the hamster doctor to continue.
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl bg-[#F5EFE6] border border-[#E6DACB] p-3.5 space-y-2 text-xs text-[#554336]">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Emergency Vet Fee</span>
              <span className="font-mono-num font-bold text-[#A83832]">Coins set to 0</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-semibold">
                {isFinalResetVisit ? 'Clinic Outcome' : 'Waiting Room Time'}
              </span>
              <span className="font-mono-num font-bold text-[#2C221E]">
                {isFinalResetVisit
                  ? 'Must reset game'
                  : waitSeconds === 30
                  ? '30 seconds'
                  : waitSeconds === 60
                  ? '1 minute'
                  : '2 minutes'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onCallDoctor}
            className="mt-5 w-full px-4 py-3 rounded-xl bg-[#C4514B] hover:bg-[#AE403A] active:scale-[0.99] text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Stethoscope className="w-4 h-4" aria-hidden="true" />
            Call Doctor
          </button>
        </div>
      </div>
    );
  }

  // Waiting Room Card (after ambulance drives off)
  const mustReset = requiresGameResetForVisit(doctorVisits);
  const totalWaitSeconds = getDoctorWaitSeconds(doctorVisits) ?? 0;
  const remainingSeconds =
    !mustReset && doctorReturnAtMs !== null
      ? Math.max(0, (doctorReturnAtMs - nowMs) / 1000)
      : 0;
  const isReady = !mustReset && remainingSeconds <= 0;
  const progressPct =
    totalWaitSeconds > 0
      ? Math.min(100, Math.max(0, ((totalWaitSeconds - remainingSeconds) / totalWaitSeconds) * 100))
      : 100;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 p-4 overflow-y-auto">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Vet Waiting Room"
        className="w-full max-w-[470px] rounded-2xl bg-[rgba(250,247,242,0.98)] border border-[#DFD5C8] shadow-[0_24px_60px_rgba(44,34,30,0.3)] p-6 text-[#2C221E]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-[#E7DDD0]">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#EAF4EE] border border-[#C3DEC9] flex items-center justify-center shrink-0">
              <Stethoscope className="w-5 h-5 text-[#3B734E]" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                Vet Waiting Room
              </h2>
              <p className="text-xs text-[#786353]">
                {mustReset
                  ? `${hamsterName} is resting safely at the sanctuary`
                  : isReady
                  ? `${hamsterName} is feeling much better!`
                  : `Dr. Whiskers is treating ${hamsterName}…`}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-bold font-mono-num ${
              mustReset
                ? 'bg-[#FCECEB] text-[#A83832]'
                : doctorVisits >= MAX_ALLOWED_DOCTOR_VISITS
                ? 'bg-[#FFF3DF] text-[#9A5B13]'
                : 'bg-[#EAF4EE] text-[#2F6842]'
            }`}
          >
            {mustReset
              ? 'Visit 4 / 3'
              : `Visit ${doctorVisits} / ${MAX_ALLOWED_DOCTOR_VISITS}`}
          </span>
        </div>

        {/* Countdown Timer OR 4th-Visit Reset Notice */}
        {mustReset ? (
          <div className="mt-4 rounded-xl bg-[#FDF1EF] border border-[#E5B8B3] p-4">
            <div className="flex items-center gap-2 text-xs font-bold text-[#9E322D]">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              Maximum Doctor Visits Exceeded (4th Sickness)
            </div>
            <p className="mt-1.5 text-xs text-[#6E3430] leading-relaxed">
              You are allowed up to 3 doctor visits. Because {hamsterName} got sick a 4th time,
              the clinic is keeping {hamsterName} for long-term recovery. Reset the game to adopt
              a new hamster and start fresh.
            </p>
          </div>
        ) : (
          <div className="mt-4 rounded-xl bg-[#F4EEE4] border border-[#E5DACB] p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#5C493C]">
                <Clock className="w-4 h-4 text-[#C97A2B]" aria-hidden="true" />
                <span>{isReady ? 'Treatment Complete!' : 'Time Remaining'}</span>
              </div>
              <span className="font-mono-num text-lg font-bold text-[#2C221E]">
                {formatCountdown(remainingSeconds)}
              </span>
            </div>
            <div className="mt-2.5 h-2 w-full rounded-full bg-[#E4DACB] overflow-hidden">
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${progressPct}%`,
                  backgroundColor: isReady ? '#4A7C59' : '#C97A2B',
                }}
              />
            </div>
            {doctorVisits === MAX_ALLOWED_DOCTOR_VISITS && (
              <p className="mt-2 text-[11px] font-semibold text-[#9A5B13]">
                Heads up: this is your 3rd and final allowed doctor visit. A 4th sickness will require resetting the game!
              </p>
            )}
          </div>
        )}

        {/* Pet Care Guide */}
        <div className="mt-4">
          <h3 className="text-xs font-bold uppercase tracking-wide text-[#786353]">
            How to Take Good Care of Your Hamster
          </h3>
          <ul className="mt-2.5 space-y-2 text-xs text-[#4B3B31]">
            <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F4ED] border border-[#EAE0D2] p-2.5">
              <Utensils className="w-4 h-4 text-[#C97A2B] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-[#2C221E]">Keep Hunger above 0%:</strong> Long-press the
                Food Bowl to refill it, or toss free treats from your Bag &amp; Shop.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F4ED] border border-[#EAE0D2] p-2.5">
              <Droplets className="w-4 h-4 text-[#4A7FA7] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-[#2C221E]">Keep Thirst above 0%:</strong> Watch the Water
                Tank droplet badge and long-press the tank whenever it runs low.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F4ED] border border-[#EAE0D2] p-2.5">
              <Heart className="w-4 h-4 text-[#C4514B] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-[#2C221E]">Keep Happiness above 0%:</strong> Pet your
                hamster, play mini-games, and long-press the bed to clean it when dirty.
              </span>
            </li>
            <li className="flex items-start gap-2.5 rounded-xl bg-[#F8F4ED] border border-[#EAE0D2] p-2.5">
              <Sparkles className="w-4 h-4 text-[#4A7C59] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong className="text-[#2C221E]">Never leave any stat at 0% for 2+ days:</strong>{' '}
                Each sickness resets your coins to 0. Stepping away? Enable{' '}
                <strong className="text-[#2C221E]">Auto Care</strong> in Settings.
              </span>
            </li>
          </ul>
        </div>

        {/* Footer Action */}
        <div className="mt-5">
          {mustReset ? (
            <button
              type="button"
              onClick={onResetGame}
              className="w-full px-4 py-3 rounded-xl bg-[#C4514B] hover:bg-[#AE403A] text-white text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reset Game
            </button>
          ) : (
            <button
              type="button"
              disabled={!isReady}
              onClick={onBringHome}
              className={`w-full px-4 py-3 rounded-xl text-sm font-bold shadow-sm flex items-center justify-center gap-2 transition-colors ${
                isReady
                  ? 'bg-[#4A7C59] hover:bg-[#3B6849] text-white cursor-pointer'
                  : 'bg-[#E8DFD2] text-[#8B7666] cursor-not-allowed'
              }`}
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              {isReady
                ? `Bring ${hamsterName} Home`
                : `Waiting for Dr. Whiskers (${formatCountdown(remainingSeconds)})`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
