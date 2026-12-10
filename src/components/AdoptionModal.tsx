import React, { useState } from 'react';
import { HAMSTER_BREEDS } from '../game/catalog';
import { HamsterBreedId } from '../game/types';

interface AdoptionModalProps {
  selectedBreed: HamsterBreedId;
  initialName: string;
  onSelectBreed: (breed: HamsterBreedId) => void;
  onConfirmAdopt: (breed: HamsterBreedId, name: string) => void;
}

const BREED_ORDER: HamsterBreedId[] = ['syrian', 'winter_white', 'roborovski'];

export const AdoptionModal: React.FC<AdoptionModalProps> = ({
  selectedBreed,
  initialName,
  onSelectBreed,
  onConfirmAdopt,
}) => {
  const [name, setName] = useState(initialName || 'Mochi');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim() || 'Mochi';
    onConfirmAdopt(selectedBreed, cleaned);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center sm:justify-end p-3 sm:p-10 pointer-events-none">
      <form
        onSubmit={handleSubmit}
        className="pointer-events-auto w-full max-w-[390px] max-h-[54dvh] sm:max-h-[90dvh] overflow-y-auto cozy-scroll rounded-2xl bg-[rgba(250,247,242,0.96)] border border-[#DFD5C8] shadow-[0_20px_50px_rgba(44,34,30,0.18)] p-4 sm:p-6 text-[#2C221E]"
      >
        <p className="text-[11px] sm:text-xs font-medium text-[#7D6655] mb-0.5 sm:mb-1">
          Nibbles &amp; Nook · Cozy 3D Companion
        </p>
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#2C221E] leading-tight">
          Adopt your hamster
        </h1>
        <p className="hidden sm:block text-sm text-[#635144] mt-1.5 leading-relaxed">
          Preview each furry breed live in the sunlit room, then give your companion a name.
        </p>

        <div className="mt-3 sm:mt-5 space-y-1.5 sm:space-y-2.5">
          <span className="block text-xs font-semibold text-[#5C493C]">Choose breed</span>
          {BREED_ORDER.map((id) => {
            const spec = HAMSTER_BREEDS[id];
            const active = selectedBreed === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectBreed(id)}
                className={`w-full text-left rounded-xl p-2 sm:p-3 border transition-all flex items-center gap-2.5 sm:gap-3.5 ${
                  active
                    ? 'bg-[#FFFDF9] border-[#C97A2B] shadow-[0_2px_10px_rgba(201,122,43,0.14)]'
                    : 'bg-[#F4EEE4]/70 border-[#E4DACB] hover:border-[#C9B7A2]'
                }`}
              >
                <div
                  className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg border border-[#DFD5C8] shrink-0 overflow-hidden flex"
                  aria-hidden="true"
                >
                  <span className="flex-1 h-full" style={{ backgroundColor: spec.swatchHex[0] }} />
                  <span className="flex-1 h-full" style={{ backgroundColor: spec.swatchHex[1] }} />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-semibold text-[#2C221E]">{spec.name}</div>
                  <div className="text-[11px] sm:text-xs text-[#6E5A4C] leading-snug mt-0.5 truncate sm:whitespace-normal">
                    {spec.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 sm:mt-5">
          <label htmlFor="hamster-name-input" className="block text-xs font-semibold text-[#5C493C] mb-1 sm:mb-1.5">
            Name your hamster
          </label>
          <input
            id="hamster-name-input"
            type="text"
            maxLength={18}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Mochi, Biscuit, Pip..."
            className="w-full rounded-xl bg-white border border-[#D8CBB9] px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm font-medium text-[#2C221E] placeholder:text-[#A49282] focus:border-[#C97A2B]"
          />
        </div>

        <button
          type="submit"
          className="mt-3 sm:mt-5 w-full rounded-xl bg-[#C97A2B] hover:bg-[#AE651F] active:scale-[0.99] text-white font-semibold text-sm py-2.5 sm:py-3 px-5 transition-all whitespace-nowrap"
        >
          Adopt &amp; Enter Room
        </button>
      </form>
    </div>
  );
};
