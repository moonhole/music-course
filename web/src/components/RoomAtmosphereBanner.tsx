import React from 'react';

interface RoomAtmosphereBannerProps {
  imageSrc: string;
  latinSubtitle: string;
  title: string;
  description: string;
  rightSlot?: React.ReactNode;
}

/**
 * Architectural conservatory room header strip connecting each interactive lab
 * directly back to its real 4K multi-plane cinema environment.
 */
export const RoomAtmosphereBanner: React.FC<RoomAtmosphereBannerProps> = ({
  imageSrc,
  latinSubtitle,
  title,
  description,
  rightSlot,
}) => {
  return (
    <div className="relative overflow-hidden rounded-xl border border-[#d4a853]/28 bg-[#16110d] shadow-[0_14px_38px_rgba(6,3,1,0.55)]">
      {/* Real 4K conservatory photography softly integrated */}
      <img
        src={imageSrc}
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-34"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(96deg, rgba(18,14,11,0.95) 0%, rgba(22,16,12,0.82) 52%, rgba(18,14,11,0.88) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-wrap items-end justify-between gap-5 px-6 py-6 sm:px-7">
        <div className="max-w-2xl space-y-1.5">
          <div className="font-latin text-xs font-medium tracking-[0.28em] text-[#d4a853] uppercase">
            {latinSubtitle}
          </div>
          <h2 className="font-display text-2xl font-bold tracking-wide text-[#f6efe2] sm:text-[1.75rem]">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-[#cfc2b0]">{description}</p>
        </div>

        {rightSlot && <div className="flex flex-wrap items-center gap-2.5">{rightSlot}</div>}
      </div>
    </div>
  );
};
