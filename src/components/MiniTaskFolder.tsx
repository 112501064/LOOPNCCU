import React from 'react';
import { Language } from '../types';

export interface MiniTaskFolderProps {
  id: string;
  label: string;
  count: number;
  isSelected: boolean;
  /** Exact category color from src/utils/categories.ts (macaronDotColor); softened via color-mix */
  categoryColor: string;
  /** Monochrome 18px Lucide line icon centered above the category label */
  icon?: React.ReactNode;
  /** Optional subtle unread indicator */
  hasUnread?: boolean;
  /** iOS home-screen reorder edit mode state */
  isEditing?: boolean;
  /** Currently dragged folder state */
  isDragging?: boolean;
  /** Stagger index for organic jiggle timing */
  jiggleIndex?: number;
  lang: Language;
  onClick: () => void;
  onPointerDown?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerMove?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerUp?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onPointerCancel?: (e: React.PointerEvent<HTMLButtonElement>) => void;
  onContextMenu?: (e: React.MouseEvent<HTMLButtonElement>) => void;
}

/**
 * Continuous-curve SVG macOS / iOS native folder backplate with a smooth top-left tab ear
 * (~42% width rising cleanly above the right shoulder) and rounded outer corners.
 */
const FolderBackplateSvg: React.FC = () => (
  <svg
    viewBox="0 0 100 76"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="pointer-events-none absolute inset-0 w-full h-full drop-shadow-[0_2px_6px_rgba(148,163,184,0.16)]"
  >
    <path
      d="M 1.5,16 Q 1.5,2.5 14,2.5 L 36,2.5 Q 41.5,2.5 45,7 Q 48.5,11 54,11 L 88,11 Q 98.5,11 98.5,22 L 98.5,64 Q 98.5,74 88,74 L 12,74 Q 1.5,74 1.5,64 Z"
      className="fill-[rgba(241,245,249,0.88)] dark:fill-white/[0.09] stroke-white/95 dark:stroke-white/15"
      strokeWidth="1.2"
      vectorEffect="non-scaling-stroke"
    />
  </svg>
);

export const MiniTaskFolder: React.FC<MiniTaskFolderProps> = ({
  id,
  label,
  count,
  isSelected,
  categoryColor,
  icon,
  hasUnread = false,
  isEditing = false,
  isDragging = false,
  jiggleIndex = 0,
  lang,
  onClick,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onContextMenu,
}) => {
  const hasItems = count > 0;
  // Soften the exact existing category color into a gentle pastel tint (100% same hue, lower saturation)
  const softPastelColor = `color-mix(in srgb, ${categoryColor} 58%, #FFFFFF)`;
  const softGlowWash = `color-mix(in srgb, ${categoryColor} 16%, transparent)`;
  const softShadowTint = `color-mix(in srgb, ${categoryColor} 32%, transparent)`;

  return (
    <button
      type="button"
      data-folder-id={id}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onContextMenu={onContextMenu}
      aria-pressed={isSelected}
      style={
        isEditing && !isDragging
          ? { animationDelay: `${(jiggleIndex % 5) * -0.06}s` }
          : undefined
      }
      className={`group relative w-full h-[106px] sm:h-[112px] cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/80 transition-transform duration-200 select-none ${
        isEditing ? 'touch-none' : ''
      } ${
        isDragging
          ? 'z-30 scale-[1.06] cursor-grabbing'
          : isEditing
            ? 'folder-jiggle cursor-grab'
            : 'active:scale-[0.96]'
      }`}
    >
      {/* Layer 0: True Continuous-Curve SVG Folder Backplate with Top-Left Tab Ear */}
      <FolderBackplateSvg />

      {/* Layer 1: Secondary Subtle White Inner Sheet for Stacked Paper Depth */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-[12px] right-[14px] top-[11px] h-[28px] rounded-t-[10px] bg-white/85 dark:bg-white/15 border border-white/95 dark:border-white/20 shadow-[0_1px_3px_rgba(15,23,42,0.05)] transition-transform duration-[420ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          isSelected || isDragging
            ? '-translate-y-[8px] -rotate-[1.2deg]'
            : 'group-hover:-translate-y-[3px] group-hover:-rotate-[0.6deg]'
        }`}
      />

      {/* Layer 2: Soft Pastel Peeking Inner Paper Card (~5px exposed above front cover; floats -6px on select) */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute left-[8px] right-[8px] top-[16px] h-[30px] rounded-t-[12px] border border-white/75 dark:border-white/25 transition-transform duration-[420ms] ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
          isSelected || isDragging ? '-translate-y-[6px]' : 'group-hover:-translate-y-[3px]'
        }`}
        style={{
          backgroundColor: softPastelColor,
          boxShadow:
            isSelected || isDragging
              ? `0 -4px 12px ${softShadowTint}`
              : `0 -1px 5px ${softShadowTint}`,
        }}
      >
        <span className="absolute top-[3.5px] left-2.5 right-2.5 h-[1.5px] rounded-full bg-white/60" />
      </span>

      {/* Layer 3: Frosted White Liquid Glass Front Cover */}
      <span
        className="relative z-10 mt-[22px] w-full h-[84px] sm:h-[90px] rounded-[18px] px-3 flex flex-col items-center justify-center gap-1 bg-white/80 dark:bg-[#1C1F26]/78 backdrop-blur-md border border-white/90 dark:border-white/15 transition-all duration-300 overflow-hidden"
        style={{
          boxShadow: isDragging
            ? `0 18px 34px rgba(15,23,42,0.16), 0 8px 20px ${softShadowTint}, inset 0 1px 0 rgba(255,255,255,0.98)`
            : isSelected
              ? `0 8px 22px ${softShadowTint}, 0 3px 10px rgba(15,23,42,0.05), inset 0 1px 0 rgba(255,255,255,0.95)`
              : '0 6px 18px rgba(148,163,184,0.14), inset 0 1px 0 rgba(255,255,255,0.92)',
        }}
      >
        {/* Ultra-soft Pastel Wash Overlay when Selected / Hovered */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
            isSelected || isDragging ? 'opacity-100' : 'opacity-0 group-hover:opacity-55'
          }`}
          style={{
            background: `linear-gradient(180deg, ${softGlowWash} 0%, transparent 100%)`,
          }}
        />

        {/* Crisp 1px Specular Top Highlight */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-3 top-0 h-[1px] bg-gradient-to-r from-transparent via-white to-transparent dark:via-white/30"
        />

        {/* Top-Right Circular/Capsule Count Badge (Embedded number, 22px min) */}
        <span
          className={`pointer-events-none absolute top-[8px] right-[8px] min-w-[22px] h-[22px] px-1.5 rounded-full inline-flex items-center justify-center text-[11px] font-mono font-bold tabular-nums leading-none ring-[1.5px] ring-white/95 dark:ring-[#1C1F26] transition-all ${
            hasItems
              ? 'text-slate-800 dark:text-slate-900 shadow-[0_2px_8px_rgba(15,23,42,0.08)]'
              : 'bg-slate-200/75 dark:bg-white/12 text-slate-400 dark:text-neutral-400'
          }`}
          style={
            hasItems
              ? {
                  backgroundColor: softPastelColor,
                  boxShadow: `0 2px 10px ${softShadowTint}`,
                }
              : undefined
          }
        >
          {count}
          {hasUnread && hasItems && (
            <span className="sr-only">{lang === 'zh' ? '有新任務' : 'New tasks'}</span>
          )}
        </span>

        {/* Monochrome Minimalist Line Icon (18px, strokeWidth 1.75, #334155) */}
        {icon && (
          <span
            aria-hidden="true"
            className="relative z-10 text-[#334155] dark:text-neutral-200 flex items-center justify-center shrink-0 pt-1"
          >
            {icon}
          </span>
        )}

        {/* Clean Centered Category Name */}
        <span className="relative z-10 text-[12px] sm:text-[13px] font-bold text-[#1E293B] dark:text-neutral-50 tracking-tight text-center leading-tight truncate max-w-full">
          {label}
        </span>
      </span>
    </button>
  );
};
