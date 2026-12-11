import React from 'react';
import { CatalogItem } from '../game/types';

interface ItemThumbnailProps {
  item: CatalogItem;
  size?: number;
}

/**
 * Artisanal handcrafted SVG thumbnails for treats, toys, furniture, and wallpapers.
 */
export const ItemThumbnail: React.FC<ItemThumbnailProps> = ({ item, size = 48 }) => {
  const c1 = item.accentHex;
  const c2 = item.secondaryHex;

  if (item.category === 'wallpaper') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" className="rounded-md border border-[#DFD5C8] shrink-0">
        <rect width="48" height="48" fill={c1} />
        {item.wallpaperStyle === 'sage_stripe' && (
          <>
            <rect x="6" y="0" width="8" height="48" fill={c2} />
            <rect x="22" y="0" width="8" height="48" fill={c2} />
            <rect x="38" y="0" width="8" height="48" fill={c2} />
          </>
        )}
        {item.wallpaperStyle === 'honey_gingham' && (
          <>
            <rect x="0" y="8" width="48" height="10" fill={c2} fillOpacity="0.6" />
            <rect x="0" y="30" width="48" height="10" fill={c2} fillOpacity="0.6" />
            <rect x="8" y="0" width="10" height="48" fill={c2} fillOpacity="0.6" />
            <rect x="30" y="0" width="10" height="48" fill={c2} fillOpacity="0.6" />
          </>
        )}
        {item.wallpaperStyle === 'starry_dusk' && (
          <>
            <circle cx="14" cy="14" r="3" fill={c2} />
            <circle cx="34" cy="11" r="2" fill={c2} />
            <circle cx="26" cy="28" r="2.5" fill={c2} />
            <circle cx="12" cy="36" r="1.8" fill={c2} />
            <circle cx="37" cy="35" r="2.2" fill={c2} />
          </>
        )}
        {item.wallpaperStyle === 'terracotta_arch' && (
          <>
            <path d="M4 44 V26 A10 10 0 0 1 24 26 V44 Z" fill={c2} />
            <path d="M24 44 V26 A10 10 0 0 1 44 26 V44 Z" fill={c2} fillOpacity="0.72" />
          </>
        )}
        {item.wallpaperStyle === 'cedar_slats' && (
          <>
            {[4, 12, 20, 28, 36, 44].map((x) => (
              <line key={x} x1={x} y1="0" x2={x} y2="48" stroke={c2} strokeWidth="2.5" />
            ))}
          </>
        )}
        {item.wallpaperStyle === 'oat_linen' && (
          <path d="M0 12 H48 M0 24 H48 M0 36 H48 M12 0 V48 M24 0 V48 M36 0 V48" stroke={c2} strokeWidth="1" opacity="0.55" />
        )}
        {item.wallpaperStyle === 'kitchen_tile' && (
          <>
            <rect width="48" height="20" fill="#E4EAE0" />
            <rect y="20" width="48" height="3" fill="#B07D4F" />
            <path d="M0 30 H48 M0 39 H48 M16 23 V30 M36 23 V30 M8 30 V39 M28 30 V39 M16 39 V48 M36 39 V48" stroke={c2} strokeWidth="1.2" />
          </>
        )}
        {item.wallpaperStyle === 'classroom_mint' && (
          <>
            <rect y="30" width="48" height="18" fill="#B8895A" />
            <rect y="29" width="48" height="3" fill={c2} />
            {[6, 14, 22, 30, 38, 44].map((x) => (
              <line key={x} x1={x} y1="32" x2={x} y2="48" stroke="#8F643D" strokeWidth="1.2" />
            ))}
          </>
        )}
      </svg>
    );
  }

  if (item.category === 'floor') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" className="rounded-md border border-[#DFD5C8] shrink-0">
        <rect width="48" height="48" fill={c1} />
        {(item.floorStyle === 'warm_oak' || item.floorStyle === 'smoked_walnut') && (
          <>
            <line x1="0" y1="12" x2="48" y2="12" stroke={c2} strokeWidth="1.4" />
            <line x1="0" y1="24" x2="48" y2="24" stroke={c2} strokeWidth="1.4" />
            <line x1="0" y1="36" x2="48" y2="36" stroke={c2} strokeWidth="1.4" />
            <line x1="18" y1="0" x2="18" y2="12" stroke={c2} strokeWidth="1.4" />
            <line x1="34" y1="12" x2="34" y2="24" stroke={c2} strokeWidth="1.4" />
            <line x1="14" y1="24" x2="14" y2="36" stroke={c2} strokeWidth="1.4" />
            <line x1="30" y1="36" x2="30" y2="48" stroke={c2} strokeWidth="1.4" />
          </>
        )}
        {item.floorStyle === 'birch_herringbone' && (
          <path
            d="M0 12 L12 0 M0 24 L24 0 M0 36 L36 0 M0 48 L48 0 M12 48 L48 12 M24 48 L48 24 M36 48 L48 36 M0 12 L12 24 M12 0 L24 12 M24 12 L36 24 M12 24 L24 36 M36 24 L48 36"
            stroke={c2}
            strokeWidth="1.3"
            opacity="0.7"
          />
        )}
        {item.floorStyle === 'terracotta_tile' && (
          <>
            <rect width="48" height="48" fill={c2} />
            {[2, 18, 34].map((x) =>
              [2, 18, 34].map((y) => (
                <rect key={`${x}-${y}`} x={x} y={y} width="12" height="12" rx="1" fill={c1} />
              ))
            )}
          </>
        )}
        {item.floorStyle === 'tatami_weave' && (
          <>
            <rect x="2" y="2" width="20" height="44" fill={c1} stroke={c2} strokeWidth="3" />
            <rect x="26" y="2" width="20" height="20" fill={c1} stroke={c2} strokeWidth="3" />
            <rect x="26" y="26" width="20" height="20" fill={c1} stroke={c2} strokeWidth="3" />
          </>
        )}
        {(item.floorStyle === 'sage_checker' || item.floorStyle === 'kitchen_checker') && (
          <>
            {[0, 16, 32].map((x, ix) =>
              [0, 16, 32].map((y, iy) => (
                <rect
                  key={`${x}-${y}`}
                  x={x}
                  y={y}
                  width="16"
                  height="16"
                  fill={(ix + iy) % 2 === 0 ? c1 : c2}
                />
              ))
            )}
          </>
        )}
        {item.floorStyle === 'park_grass' && (
          <>
            <circle cx="14" cy="14" r="2" fill="#FAF8F0" />
            <circle cx="34" cy="22" r="2" fill="#F6D96B" />
            <circle cx="20" cy="36" r="2" fill="#FAF8F0" />
            <path d="M10 26 L12 20 M28 12 L30 7 M36 38 L38 32" stroke={c2} strokeWidth="1.6" strokeLinecap="round" />
          </>
        )}
        {item.floorStyle === 'school_linoleum' && (
          <>
            <line x1="24" y1="0" x2="24" y2="48" stroke="#B8B0A2" strokeWidth="1.2" />
            <line x1="0" y1="24" x2="48" y2="24" stroke="#B8B0A2" strokeWidth="1.2" />
            <circle cx="12" cy="12" r="1.8" fill="#D48A6A" />
            <circle cx="34" cy="14" r="1.6" fill="#6D929B" />
            <circle cx="15" cy="34" r="1.7" fill="#8BA682" />
            <circle cx="36" cy="35" r="1.8" fill="#D8B65C" />
          </>
        )}
      </svg>
    );
  }

  if (item.category === 'wall_art') {
    return (
      <svg width={size} height={size} viewBox="0 0 48 48" className="rounded-md bg-[#F4EEE4] border border-[#DFD5C8] shrink-0">
        <rect x="4" y="8" width="40" height="32" rx="2" fill="#A5754A" />
        <rect x="7" y="11" width="34" height="26" fill="#FAF5EC" />
        {item.wallArtStyle === 'sun_hills' && (
          <>
            <rect x="10" y="14" width="28" height="20" fill="#F5E5CF" />
            <circle cx="29" cy="21" r="4.5" fill={c1} />
            <path d="M10 34 Q20 22 38 30 V34 Z" fill={c2} />
          </>
        )}
        {item.wallArtStyle === 'botanical_fern' && (
          <>
            <rect x="10" y="14" width="28" height="20" fill={c2} />
            <path d="M23 33 Q24 23 26 16" stroke={c1} strokeWidth="1.6" fill="none" />
            <ellipse cx="20" cy="27" rx="3.2" ry="1.8" fill={c1} transform="rotate(-25 20 27)" />
            <ellipse cx="28" cy="25" rx="3.2" ry="1.8" fill={c1} transform="rotate(25 28 25)" />
            <ellipse cx="21" cy="21" rx="3" ry="1.6" fill={c1} transform="rotate(-20 21 21)" />
            <ellipse cx="28" cy="19" rx="2.8" ry="1.5" fill={c1} transform="rotate(20 28 19)" />
          </>
        )}
        {item.wallArtStyle === 'starry_moon' && (
          <>
            <rect x="10" y="14" width="28" height="20" fill={c1} />
            <circle cx="23" cy="24" r="5" fill={c2} />
            <circle cx="25" cy="23" r="4.2" fill={c1} />
            <circle cx="15" cy="19" r="1.2" fill={c2} />
            <circle cx="33" cy="20" r="1.3" fill={c2} />
            <circle cx="31" cy="29" r="1" fill={c2} />
          </>
        )}
        {item.wallArtStyle === 'hamster_folk' && (
          <>
            <rect x="10" y="14" width="28" height="20" fill="#F4E5CE" />
            <ellipse cx="24" cy="27" rx="6" ry="6.5" fill={c2} />
            <circle cx="19.5" cy="21.5" r="2.2" fill={c2} />
            <circle cx="28.5" cy="21.5" r="2.2" fill={c2} />
            <ellipse cx="24" cy="28" rx="4" ry="4.2" fill="#FAF2E4" />
            <circle cx="22" cy="24.5" r="0.9" fill="#241B17" />
            <circle cx="26" cy="24.5" r="0.9" fill="#241B17" />
            <circle cx="31" cy="29" r="3" fill={c1} />
          </>
        )}
        {item.wallArtStyle === 'indigo_waves' && (
          <>
            <rect x="10" y="14" width="28" height="20" fill={c2} />
            <circle cx="30" cy="19" r="3.2" fill="#E2A673" />
            <path d="M10 27 Q17 23 24 27 T38 27 V34 H10 Z" fill="#6F90AA" />
            <path d="M10 30 Q17 27 24 30 T38 30 V34 H10 Z" fill={c1} />
          </>
        )}
        {item.wallArtStyle === 'terracotta_geo' && (
          <>
            <rect x="10" y="14" width="28" height="20" fill="#EFE3D1" />
            <path d="M13 34 V26 A6 6 0 0 1 25 26 V34 Z" fill={c1} />
            <circle cx="29" cy="22" r="4.5" fill={c2} />
            <rect x="26" y="29" width="9" height="4" fill="#DDA75D" />
          </>
        )}
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      className="rounded-md bg-[#F4EEE4] border border-[#E5DCCE] shrink-0"
    >
      {item.id === 'sunflower_seed' && (
        <g transform="translate(24 24)">
          <ellipse cx="0" cy="0" rx="8" ry="14" fill={c1} transform="rotate(-18)" />
          <ellipse cx="-1" cy="0" rx="2.5" ry="11" fill={c2} transform="rotate(-18)" />
        </g>
      )}
      {item.id === 'carrot_coin' && (
        <g transform="translate(24 24)">
          <circle cx="0" cy="1" r="13" fill={c1} />
          <circle cx="0" cy="1" r="6.5" fill="#F29E56" />
          <path d="M-4 -11 Q0 -17 4 -11" stroke={c2} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'strawberry_slice' && (
        <g transform="translate(24 25)">
          <path d="M-11 -6 Q0 -11 11 -6 Q9 10 0 14 Q-9 10 -11 -6 Z" fill={c1} />
          <path d="M-8 -8 L0 -4 L8 -8 L4 -12 L0 -10 L-4 -12 Z" fill={c2} />
          <circle cx="-4" cy="1" r="1.1" fill="#FCE7C8" />
          <circle cx="3" cy="2" r="1.1" fill="#FCE7C8" />
          <circle cx="0" cy="7" r="1.1" fill="#FCE7C8" />
        </g>
      )}
      {item.id === 'yogurt_drop' && (
        <g transform="translate(24 26)">
          <path d="M-11 6 Q-11 -4 0 -13 Q11 -4 11 6 Q11 12 0 12 Q-11 12 -11 6 Z" fill={c1} stroke={c2} strokeWidth="1.5" />
        </g>
      )}
      {item.id === 'honey_biscuit' && (
        <g transform="translate(24 24)">
          <rect x="-12" y="-12" width="24" height="24" rx="6" fill={c1} />
          <rect x="-7" y="-7" width="14" height="14" rx="3.5" fill={c2} />
          <circle cx="-3" cy="-2" r="1.2" fill={c1} />
          <circle cx="3" cy="2" r="1.2" fill={c1} />
        </g>
      )}
      {item.id === 'cheese_cube' && (
        <g transform="translate(24 25)">
          <polygon points="-13,3 0,-11 13,-3 0,11" fill={c1} stroke={c2} strokeWidth="1.5" />
          <circle cx="-2" cy="-1" r="2.2" fill={c2} />
          <circle cx="5" cy="2" r="1.6" fill={c2} />
        </g>
      )}
      {item.id === 'picnic_berry' && (
        <g transform="translate(24 25)">
          <circle cx="0" cy="1" r="11" fill={c1} />
          <path d="M-4 -9 L0 -6 L4 -9 L2 -13 L-2 -13 Z" fill={c2} />
          <circle cx="-3.5" cy="-2" r="2" fill="#9098DF" opacity="0.65" />
        </g>
      )}
      {item.id === 'teachers_apple' && (
        <g transform="translate(24 25)">
          <path d="M-11 -4 Q0 -12 11 -4 Q12 10 0 13 Q-12 10 -11 -4 Z" fill={c1} />
          <path d="M-7 -2 Q0 -8 7 -2 Q8 7 0 9 Q-8 7 -7 -2 Z" fill={c2} />
          <line x1="0" y1="-8" x2="2" y2="-14" stroke="#6E4B2E" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'cedar_wheel' && (
        <g>
          <path d="M13 40 L24 22 L35 40" stroke="#7D5436" strokeWidth="3" fill="none" />
          <circle cx="24" cy="21" r="14" fill="none" stroke={c1} strokeWidth="4.2" />
          <circle cx="24" cy="21" r="3" fill="#D4A84E" />
          <line x1="10" y1="40" x2="38" y2="40" stroke="#7D5436" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'play_ball' && (
        <g>
          <circle cx="24" cy="24" r="13" fill={c1} />
          <path d="M12 24 Q24 15 36 24" stroke={c2} strokeWidth="3" fill="none" />
          <path d="M24 11 Q31 24 24 37" stroke="#D4A84E" strokeWidth="2.5" fill="none" />
        </g>
      )}
      {item.id === 'cork_tunnel' && (
        <g>
          <rect x="8" y="16" width="32" height="18" rx="9" fill={c1} />
          <ellipse cx="36" cy="25" rx="5" ry="9" fill="#4E3829" />
          <circle cx="18" cy="16" r="3.5" fill={c2} />
          <circle cx="24" cy="15" r="3" fill={c2} />
        </g>
      )}
      {item.id === 'wooden_seesaw' && (
        <g>
          <polygon points="24,25 18,37 30,37" fill={c2} />
          <line x1="8" y1="29" x2="40" y2="19" stroke={c1} strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'climbing_bridge' && (
        <g>
          <path d="M8 35 Q24 9 40 35" stroke={c1} strokeWidth="5" fill="none" strokeLinecap="round" />
          <path d="M13 33 Q24 16 35 33" stroke={c2} strokeWidth="2.5" fill="none" strokeDasharray="3 3" />
        </g>
      )}
      {item.id === 'rect_carpet' && (
        <g>
          <rect x="8" y="13" width="32" height="22" rx="1.5" fill={c2} stroke={c1} strokeWidth="2" />
          <path d="M16 24 L24 17 L32 24 L24 31 Z" fill="none" stroke={c1} strokeWidth="2" />
          <line x1="5" y1="16" x2="8" y2="16" stroke="#C4B39D" strokeWidth="1.5" />
          <line x1="5" y1="24" x2="8" y2="24" stroke="#C4B39D" strokeWidth="1.5" />
          <line x1="5" y1="32" x2="8" y2="32" stroke="#C4B39D" strokeWidth="1.5" />
          <line x1="40" y1="16" x2="43" y2="16" stroke="#C4B39D" strokeWidth="1.5" />
          <line x1="40" y1="24" x2="43" y2="24" stroke="#C4B39D" strokeWidth="1.5" />
          <line x1="40" y1="32" x2="43" y2="32" stroke="#C4B39D" strokeWidth="1.5" />
        </g>
      )}
      {item.id === 'cozy_sofa' && (
        <g>
          <rect x="8" y="17" width="32" height="14" rx="4" fill={c1} />
          <rect x="11" y="25" width="26" height="8" rx="2" fill="#8FB095" />
          <rect x="7" y="22" width="5" height="12" rx="2.5" fill={c1} />
          <rect x="36" y="22" width="5" height="12" rx="2.5" fill={c1} />
          <rect x="9" y="33" width="30" height="3" fill={c2} />
          <line x1="12" y1="36" x2="11" y2="40" stroke={c2} strokeWidth="2.4" strokeLinecap="round" />
          <line x1="36" y1="36" x2="37" y2="40" stroke={c2} strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'coffee_table' && (
        <g>
          <rect x="8" y="21" width="32" height="4.5" rx="1.5" fill={c1} />
          <rect x="12" y="31" width="24" height="2.5" rx="1" fill="#8C623D" />
          <line x1="12" y1="25" x2="10" y2="38" stroke="#7D5436" strokeWidth="2.4" strokeLinecap="round" />
          <line x1="36" y1="25" x2="38" y2="38" stroke="#7D5436" strokeWidth="2.4" strokeLinecap="round" />
          <rect x="28" y="15" width="5" height="6" rx="1" fill="#628578" />
          <rect x="13" y="18" width="9" height="3" rx="0.8" fill="#C46F52" />
        </g>
      )}
      {item.id === 'record_console' && (
        <g>
          <rect x="8" y="20" width="32" height="15" rx="2" fill={c1} />
          <rect x="11" y="23" width="11" height="9" rx="1" fill="#EFE5D5" />
          <rect x="25" y="23" width="3" height="9" fill="#C9684B" />
          <rect x="29" y="23" width="3" height="9" fill="#547D8F" />
          <rect x="33" y="23" width="3" height="9" fill={c2} />
          <rect x="11" y="15" width="14" height="5" rx="1" fill="#4E3524" />
          <line x1="12" y1="35" x2="10" y2="40" stroke={c2} strokeWidth="2.2" strokeLinecap="round" />
          <line x1="36" y1="35" x2="38" y2="40" stroke={c2} strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'wooden_loft' && (
        <g>
          <rect x="10" y="18" width="28" height="4" rx="1" fill={c1} />
          <rect x="13" y="15" width="22" height="3.5" rx="1" fill={c2} />
          <line x1="12" y1="12" x2="12" y2="39" stroke={c1} strokeWidth="2.8" />
          <line x1="36" y1="12" x2="36" y2="39" stroke={c1} strokeWidth="2.8" />
          <line x1="12" y1="13" x2="36" y2="13" stroke="#7D5436" strokeWidth="2" />
          <path d="M22 22 L34 39" stroke="#8C623D" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'hideout_bed' && (
        <g>
          <path d="M10 38 V23 A14 14 0 0 1 38 23 V38 Z" fill={c1} />
          <path d="M18 38 V28 A6 6 0 0 1 30 28 V38 Z" fill="#5A3F2B" />
          <ellipse cx="24" cy="36" rx="7" ry="3" fill={c2} />
        </g>
      )}
      {item.id === 'plush_donut_bed' && (
        <g>
          <ellipse cx="24" cy="27" rx="16" ry="11" fill={c1} />
          <ellipse cx="24" cy="26" rx="10" ry="6" fill={c2} />
          <circle cx="24" cy="36" r="2.2" fill={c2} />
        </g>
      )}
      {item.id === 'mushroom_house' && (
        <g>
          <rect x="14" y="23" width="20" height="15" rx="3" fill={c2} />
          <path d="M19 38 V29 A5 5 0 0 1 29 29 V38 Z" fill="#6E4A2F" />
          <path d="M8 25 C8 12 40 12 40 25 Z" fill={c1} />
          <circle cx="17" cy="18" r="2.6" fill="#FFFBF2" />
          <circle cx="26" cy="15" r="2.2" fill="#FFFBF2" />
          <circle cx="32" cy="20" r="2.4" fill="#FFFBF2" />
        </g>
      )}
      {item.id === 'cedar_cabin' && (
        <g>
          <rect x="11" y="21" width="26" height="17" rx="1.5" fill={c1} />
          <polygon points="8,22 24,9 40,22" fill={c2} />
          <rect x="19" y="27" width="10" height="11" rx="2" fill="#4A3121" />
          <rect x="30" y="11" width="4" height="7" fill="#5B3B25" />
        </g>
      )}
      {item.id === 'canopy_bed' && (
        <g>
          <rect x="10" y="12" width="28" height="4" rx="1.5" fill={c2} />
          <line x1="12" y1="15" x2="12" y2="38" stroke="#6E4A2F" strokeWidth="2.5" />
          <line x1="36" y1="15" x2="36" y2="38" stroke="#6E4A2F" strokeWidth="2.5" />
          <rect x="12" y="28" width="24" height="6" rx="2" fill={c1} />
          <rect x="13" y="25" width="8" height="4" rx="1.5" fill={c2} />
        </g>
      )}
      {item.id === 'water_station' && (
        <g>
          <rect x="14" y="36" width="20" height="4" rx="2" fill={c2} />
          <rect x="18" y="11" width="12" height="20" rx="3" fill={c1} />
          <rect x="19" y="9" width="10" height="4" rx="1" fill="#D4A84E" />
          <line x1="24" y1="31" x2="27" y2="36" stroke="#D4A84E" strokeWidth="2" />
        </g>
      )}
      {item.id === 'food_bowl' && (
        <g>
          <ellipse cx="24" cy="24" rx="13" ry="5" fill={c2} />
          <path d="M11 24 Q13 36 24 36 Q35 36 37 24 Z" fill={c1} />
          <circle cx="21" cy="23" r="2" fill="#C99449" />
          <circle cx="26" cy="22" r="2" fill="#C99449" />
        </g>
      )}
      {item.id === 'floor_lamp' && (
        <g>
          <polygon points="16,22 32,22 29,11 19,11" fill={c2} stroke={c1} strokeWidth="1.5" />
          <line x1="24" y1="22" x2="24" y2="38" stroke={c1} strokeWidth="2.5" />
          <ellipse cx="24" cy="39" rx="8" ry="2.5" fill="#7D5436" />
        </g>
      )}
      {item.id === 'woven_rug' && (
        <g>
          <ellipse cx="24" cy="25" rx="16" ry="12" fill={c1} />
          <ellipse cx="24" cy="25" rx="11" ry="8" fill={c2} />
          <ellipse cx="24" cy="25" rx="6" ry="4.5" fill="#8BA28B" />
        </g>
      )}
      {item.id === 'monstera_plant' && (
        <g>
          <polygon points="17,27 31,27 29,39 19,39" fill={c2} />
          <ellipse cx="18" cy="19" rx="6" ry="4" fill={c1} transform="rotate(-30 18 19)" />
          <ellipse cx="30" cy="19" rx="6" ry="4" fill={c1} transform="rotate(30 30 19)" />
          <ellipse cx="24" cy="14" rx="5" ry="7" fill="#3F6A48" />
        </g>
      )}
      {item.id === 'mini_bookshelf' && (
        <g>
          <rect x="11" y="10" width="26" height="29" rx="2" fill={c1} />
          <rect x="14" y="14" width="4" height="10" fill={c2} />
          <rect x="19" y="15" width="4" height="9" fill="#C99B48" />
          <rect x="24" y="13" width="4" height="11" fill="#B85D4C" />
          <rect x="14" y="27" width="5" height="9" fill="#6D8C6A" />
          <rect x="20" y="28" width="4" height="8" fill="#D1875C" />
        </g>
      )}
      {item.id === 'cushion_pouf' && (
        <g>
          <ellipse cx="24" cy="27" rx="14" ry="10" fill={c1} />
          <line x1="11" y1="27" x2="37" y2="27" stroke={c2} strokeWidth="2" />
          <circle cx="24" cy="20" r="2.5" fill="#A5754A" />
        </g>
      )}
      {item.id === 'fairy_lantern' && (
        <g>
          <rect x="15" y="16" width="18" height="21" rx="2" fill={c2} />
          <rect x="18" y="19" width="12" height="15" rx="1.5" fill={c1} />
          <polygon points="14,16 34,16 24,9" fill={c2} />
        </g>
      )}
      {item.id === 'kaykit_armchair' && (
        <g>
          <rect x="11" y="14" width="26" height="16" rx="4" fill={c1} />
          <rect x="8" y="22" width="6" height="14" rx="2" fill={c1} />
          <rect x="34" y="22" width="6" height="14" rx="2" fill={c1} />
          <rect x="14" y="25" width="20" height="11" rx="2" fill={c1} />
          <rect x="17" y="19" width="10" height="8" rx="2" fill={c2} transform="rotate(-8 22 23)" />
          <rect x="12" y="36" width="3" height="4" fill="#6F4C35" />
          <rect x="33" y="36" width="3" height="4" fill="#6F4C35" />
        </g>
      )}
      {item.id === 'kaykit_cactus' && (
        <g>
          <polygon points="16,28 32,28 30,39 18,39" fill={c2} />
          <rect x="21" y="11" width="6" height="18" rx="3" fill={c1} />
          <path d="M21 21 H16 A2 2 0 0 1 14 19 V15" stroke={c1} strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M27 19 H32 A2 2 0 0 0 34 17 V14" stroke={c1} strokeWidth="4" strokeLinecap="round" fill="none" />
        </g>
      )}
      {item.id === 'kaykit_table_lamp' && (
        <g>
          <polygon points="14,25 34,25 30,13 18,13" fill={c1} stroke={c2} strokeWidth="1.4" />
          <rect x="22" y="25" width="4" height="10" fill={c2} />
          <ellipse cx="24" cy="36" rx="8" ry="3" fill={c2} />
        </g>
      )}
      {item.id === 'kaykit_cabinet' && (
        <g>
          <rect x="11" y="16" width="26" height="22" rx="2" fill={c1} />
          <rect x="14" y="20" width="9" height="14" rx="1" fill={c2} fillOpacity="0.45" />
          <rect x="25" y="20" width="9" height="14" rx="1" fill={c2} fillOpacity="0.45" />
          <circle cx="21" cy="27" r="1.2" fill="#5A3D29" />
          <circle cx="27" cy="27" r="1.2" fill="#5A3D29" />
          <rect x="16" y="11" width="6" height="5" rx="1" fill="#6D8C6A" />
          <circle cx="30" cy="13" r="3" fill={c2} />
        </g>
      )}
      {item.id === 'kaykit_bed' && (
        <g>
          <rect x="8" y="16" width="5" height="22" rx="1.5" fill={c2} />
          <rect x="35" y="23" width="5" height="15" rx="1.5" fill={c2} />
          <rect x="12" y="24" width="24" height="10" rx="2" fill={c1} />
          <rect x="13" y="20" width="8" height="5" rx="2" fill="#FAF4E8" />
        </g>
      )}
      {item.id === 'kaykit_carrot_crate' && (
        <g>
          <ellipse cx="18" cy="18" rx="4" ry="7" fill={c1} transform="rotate(-18 18 18)" />
          <ellipse cx="25" cy="17" rx="4" ry="7" fill={c1} />
          <ellipse cx="31" cy="18" rx="4" ry="7" fill={c1} transform="rotate(18 31 18)" />
          <circle cx="25" cy="11" r="2.5" fill="#5E8F4E" />
          <rect x="10" y="21" width="28" height="17" rx="2" fill={c2} />
          <line x1="10" y1="27" x2="38" y2="27" stroke="#6E4B2E" strokeWidth="1.5" />
          <line x1="10" y1="33" x2="38" y2="33" stroke="#6E4B2E" strokeWidth="1.5" />
        </g>
      )}
      {item.id === 'kaykit_lettuce_crate' && (
        <g>
          <circle cx="18" cy="19" r="6" fill={c1} />
          <circle cx="25" cy="16" r="6.5" fill="#7DAE68" />
          <circle cx="31" cy="19" r="5.5" fill={c1} />
          <rect x="10" y="21" width="28" height="17" rx="2" fill={c2} />
          <line x1="10" y1="27" x2="38" y2="27" stroke="#6E4B2E" strokeWidth="1.5" />
          <line x1="10" y1="33" x2="38" y2="33" stroke="#6E4B2E" strokeWidth="1.5" />
        </g>
      )}
      {item.id === 'kaykit_treat_jar' && (
        <g>
          <rect x="15" y="16" width="18" height="22" rx="4" fill={c1} fillOpacity="0.65" stroke={c1} strokeWidth="1.5" />
          <rect x="17" y="11" width="14" height="5" rx="1.5" fill={c2} />
          <circle cx="21" cy="31" r="2.2" fill="#6F4C35" />
          <circle cx="26" cy="32" r="2.2" fill="#D49A48" />
          <circle cx="24" cy="27" r="2" fill="#6F4C35" />
        </g>
      )}
      {item.id === 'kaykit_cafe_table' && (
        <g>
          <ellipse cx="24" cy="21" rx="14" ry="5" fill={c1} />
          <rect x="22" y="24" width="4" height="13" fill="#7A5234" />
          <ellipse cx="24" cy="37" rx="8" ry="2.5" fill="#7A5234" />
          <rect x="19" y="15" width="5" height="5" rx="1" fill={c2} />
          <circle cx="29" cy="19" r="2.5" fill={c2} />
        </g>
      )}
      {item.id === 'kaykit_kitchen_stool' && (
        <g>
          <ellipse cx="24" cy="20" rx="11" ry="4" fill={c1} />
          <line x1="17" y1="23" x2="14" y2="38" stroke={c2} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="31" y1="23" x2="34" y2="38" stroke={c2} strokeWidth="2.8" strokeLinecap="round" />
          <line x1="16" y1="31" x2="32" y2="31" stroke={c2} strokeWidth="2" />
        </g>
      )}
      {item.id === 'mini_fridge' && (
        <g>
          <rect x="13" y="9" width="22" height="30" rx="3" fill={c1} />
          <line x1="13" y1="20" x2="35" y2="20" stroke="#E3E7EA" strokeWidth="1.8" />
          <line x1="17" y1="24" x2="17" y2="32" stroke="#E3E7EA" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      )}
      {item.id === 'toy_stove' && (
        <g>
          <rect x="10" y="15" width="28" height="24" rx="2" fill={c1} />
          <rect x="10" y="13" width="28" height="4" fill="#FAF5EB" />
          <rect x="15" y="23" width="18" height="11" rx="1.5" fill={c2} />
          <circle cx="15" cy="19" r="1.4" fill="#D4A84E" />
          <circle cx="21" cy="19" r="1.4" fill="#D4A84E" />
          <circle cx="27" cy="19" r="1.4" fill="#D4A84E" />
          <circle cx="33" cy="19" r="1.4" fill="#D4A84E" />
        </g>
      )}
      {item.id === 'counter_sink' && (
        <g>
          <rect x="8" y="19" width="32" height="19" rx="2" fill={c1} />
          <rect x="7" y="17" width="34" height="4" rx="1" fill="#B88454" />
          <rect x="12" y="18" width="12" height="6" rx="1" fill={c2} />
          <path d="M18 17 V12 Q18 9 21 12" stroke="#D4A84E" strokeWidth="2" fill="none" />
        </g>
      )}
      {item.id === 'teacup_hideout' && (
        <g>
          <ellipse cx="24" cy="36" rx="14" ry="3.5" fill={c2} stroke="#D4A84E" strokeWidth="1.2" />
          <path d="M13 18 H34 L31 33 Q24 36 16 33 Z" fill={c1} />
          <path d="M33 21 Q39 21 38 26 Q38 30 32 30" stroke={c2} strokeWidth="2.4" fill="none" />
        </g>
      )}
      {item.id === 'fruit_bowl_table' && (
        <g>
          <rect x="22" y="27" width="4" height="11" fill={c1} />
          <ellipse cx="24" cy="38" rx="9" ry="2.5" fill="#8C5C36" />
          <ellipse cx="24" cy="26" rx="13" ry="3.5" fill={c1} />
          <circle cx="20" cy="21" r="3" fill={c2} />
          <circle cx="27" cy="21" r="3" fill="#7BB66E" />
          <circle cx="24" cy="19" r="2.8" fill="#F2C14E" />
        </g>
      )}
      {item.id === 'rolling_pin_chew' && (
        <g>
          <rect x="11" y="23" width="26" height="8" rx="3" fill={c1} />
          <rect x="6" y="25" width="6" height="4" rx="1.5" fill="#C95B48" />
          <rect x="36" y="25" width="6" height="4" rx="1.5" fill="#C95B48" />
          <line x1="19" y1="22" x2="19" y2="32" stroke="#E5B85B" strokeWidth="2.5" />
          <line x1="29" y1="22" x2="29" y2="32" stroke="#88AB75" strokeWidth="2.5" />
        </g>
      )}
      {item.id === 'mini_slide' && (
        <g>
          <rect x="10" y="13" width="10" height="24" rx="1" fill={c2} />
          <path d="M19 16 L38 35 L33 37 L16 20 Z" fill={c1} />
          <line x1="10" y1="21" x2="16" y2="21" stroke="#DFC7A5" strokeWidth="2" />
          <line x1="10" y1="28" x2="16" y2="28" stroke="#DFC7A5" strokeWidth="2" />
        </g>
      )}
      {item.id === 'swing_set' && (
        <g>
          <path d="M10 38 L16 12 H32 L38 38" stroke={c2} strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <line x1="16" y1="12" x2="32" y2="12" stroke={c1} strokeWidth="3" />
          <line x1="21" y1="12" x2="21" y2="29" stroke="#D6C2A3" strokeWidth="1.5" />
          <line x1="27" y1="12" x2="27" y2="29" stroke="#D6C2A3" strokeWidth="1.5" />
          <rect x="18" y="29" width="12" height="3.5" rx="1" fill={c2} />
        </g>
      )}
      {item.id === 'sandbox' && (
        <g>
          <rect x="9" y="21" width="30" height="15" rx="2" fill={c2} />
          <rect x="12" y="20" width="24" height="9" rx="1" fill={c1} />
          <polygon points="15,24 20,16 25,24" fill="#D9B982" />
          <rect x="28" y="18" width="5" height="6" rx="1" fill="#D95D4E" />
        </g>
      )}
      {item.id === 'merry_go_round' && (
        <g>
          <ellipse cx="24" cy="31" rx="15" ry="5" fill={c1} />
          <ellipse cx="24" cy="30" rx="10" ry="3.2" fill={c2} />
          <line x1="24" y1="15" x2="24" y2="30" stroke="#D4A84E" strokeWidth="2.4" />
          <path d="M14 29 Q18 17 24 24 Q30 17 34 29" stroke="#FAF6EE" strokeWidth="2" fill="none" />
        </g>
      )}
      {item.id === 'hopscotch_mat' && (
        <g>
          <rect x="14" y="7" width="20" height="34" rx="2" fill={c1} />
          <rect x="19" y="10" width="10" height="7" rx="1" fill={c2} />
          <rect x="16" y="19" width="7" height="7" rx="1" fill="#E8998D" />
          <rect x="25" y="19" width="7" height="7" rx="1" fill="#9CC5A1" />
          <rect x="19" y="28" width="10" height="8" rx="1" fill={c2} />
        </g>
      )}
      {item.id === 'park_bench' && (
        <g>
          <rect x="10" y="16" width="28" height="10" rx="1.5" fill={c1} />
          <rect x="8" y="26" width="32" height="5" rx="1.5" fill="#C29060" />
          <line x1="12" y1="31" x2="12" y2="38" stroke={c2} strokeWidth="2.5" />
          <line x1="36" y1="31" x2="36" y2="38" stroke={c2} strokeWidth="2.5" />
        </g>
      )}
      {item.id === 'school_desk' && (
        <g>
          <rect x="10" y="18" width="28" height="5" rx="1.5" fill={c1} />
          <rect x="13" y="23" width="22" height="5" fill={c2} />
          <line x1="14" y1="28" x2="14" y2="38" stroke={c2} strokeWidth="2.5" />
          <line x1="34" y1="28" x2="34" y2="38" stroke={c2} strokeWidth="2.5" />
        </g>
      )}
      {item.id === 'easel_chalkboard' && (
        <g>
          <line x1="14" y1="38" x2="21" y2="11" stroke={c2} strokeWidth="2.2" />
          <line x1="34" y1="38" x2="27" y2="11" stroke={c2} strokeWidth="2.2" />
          <rect x="12" y="13" width="24" height="17" rx="1.5" fill={c1} stroke={c2} strokeWidth="2" />
          <line x1="16" y1="19" x2="26" y2="19" stroke="#FAF8F0" strokeWidth="1.5" />
          <line x1="16" y1="24" x2="29" y2="24" stroke="#F4D35E" strokeWidth="1.5" />
        </g>
      )}
      {item.id === 'spinning_globe' && (
        <g>
          <circle cx="24" cy="24" r="13" fill={c1} />
          <ellipse cx="20" cy="21" rx="4.5" ry="6" fill={c2} />
          <ellipse cx="29" cy="26" rx="4" ry="4.5" fill={c2} />
          <circle cx="24" cy="24" r="13.5" fill="none" stroke="#D4A84E" strokeWidth="1.6" />
        </g>
      )}
      {item.id === 'pencil_cup_hideout' && (
        <g>
          <rect x="16" y="10" width="4" height="14" fill={c2} />
          <rect x="22" y="8" width="4" height="16" fill="#5B9AC4" />
          <rect x="28" y="11" width="4" height="13" fill="#6EA887" />
          <rect x="13" y="20" width="22" height="18" rx="3" fill={c1} />
          <path d="M20 38 V30 A4 4 0 0 1 28 30 V38 Z" fill="#FAF3E6" />
        </g>
      )}
      {item.id === 'book_stack_stairs' && (
        <g>
          <rect x="10" y="31" width="28" height="6" rx="1.5" fill={c1} />
          <rect x="12" y="25" width="24" height="6" rx="1.5" fill={c2} />
          <rect x="14" y="19" width="20" height="6" rx="1.5" fill="#587A5A" />
          <rect x="16" y="13" width="16" height="6" rx="1.5" fill="#C89648" />
        </g>
      )}
      {item.id === 'abacus' && (
        <g>
          <rect x="11" y="12" width="26" height="25" rx="2" fill="none" stroke={c1} strokeWidth="3" />
          {[19, 25, 31].map((y, idx) => (
            <g key={y}>
              <line x1="12" y1={y} x2="36" y2={y} stroke="#D4A84E" strokeWidth="1.4" />
              <circle cx={16 + idx * 2} cy={y} r="2.2" fill={c2} />
              <circle cx={21 + idx * 2} cy={y} r="2.2" fill="#E6B84D" />
              <circle cx={31} cy={y} r="2.2" fill="#6EA887" />
            </g>
          ))}
        </g>
      )}
    </svg>
  );
};
