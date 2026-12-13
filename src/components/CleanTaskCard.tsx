import React from 'react';
import {
  PostItem,
  UserProfile,
  Language,
  SexRestriction,
} from '../types';
import {
  calculateHaversineDistanceMeters,
  formatDistance,
  isFemaleDormLocationName,
  isMaleDormLocationName,
  resolveLandmarkCoordinates,
} from '../utils/lbs';
import { formatRemainingMinutes, getLiveRemainingMinutes, isPostExpired } from '../utils/formatters';
import { getCategoryLabel, getCategoryMeta } from '../utils/categories';
import {
  useAutoTranslateText,
  useAutoTranslateLocation,
} from '../hooks/useAutoTranslate';
import { I18N } from '../data/i18n';
import { LIQUID_GLASS_CARD } from '../utils/glass';
import { triggerHaptic } from '../utils/haptics';
import { MapPin, Clock, Users, Lock, Bookmark, Globe, Pin } from 'lucide-react';

interface CleanTaskCardProps {
  post: PostItem;
  currentUser: UserProfile;
  nowMs?: number;
  isPausedByReview?: boolean;
  showCategoryBadge?: boolean;
  isBookmarked?: boolean;
  onToggleBookmark?: (postId: string) => void;
  onClick: () => void;
  lang: Language;
}

export const CleanTaskCard: React.FC<CleanTaskCardProps> = ({
  post,
  currentUser,
  nowMs = Date.now(),
  isPausedByReview = false,
  showCategoryBadge = true,
  isBookmarked = false,
  onToggleBookmark,
  onClick,
  lang,
}) => {
  const t = I18N[lang];

  const distanceMeters = calculateHaversineDistanceMeters(
    currentUser.currentCoordinates,
    post.locationCoordinates ?? resolveLandmarkCoordinates(post.locationName)
  );
  const formattedDist = formatDistance(distanceMeters);
  const displayLocation = useAutoTranslateLocation(
    post.locationName,
    lang,
    post.locationNameEn
  );
  const displayTitle = useAutoTranslateText(post.title, lang, post.titleEn);

  const isEmergency = post.category === 'emergency';
  const isOnlineTask = post.category === 'online_survey' || Boolean(post.isOnline);

  const effSex: SexRestriction =
    post.sexRestriction ??
    (post.isFemaleDormOnly || isFemaleDormLocationName(post.locationName)
      ? 'female'
      : isMaleDormLocationName(post.locationName)
        ? 'male'
        : 'none');
  const isSexRestricted = effSex === 'female' || effSex === 'male';

  const isExpired = isPostExpired(post, nowMs, isPausedByReview);
  const isCompleted = post.status === 'completed' || post.status === 'closed' || post.status === 'cancelled';
  const statusOpacityClass = isCompleted
    ? 'opacity-40'
    : isExpired
      ? 'opacity-45'
      : 'opacity-100';

  const liveMins = getLiveRemainingMinutes(post, nowMs);
  const displayTime = isPausedByReview
    ? lang === 'zh'
      ? '暫停開放'
      : 'Paused'
    : liveMins !== undefined
      ? formatRemainingMinutes(liveMins, lang)
      : post.timeRemainingText || post.expiresAt;
  const remainingSpots = post.remainingQuota ?? post.totalQuota ?? 1;
  const categoryMeta = getCategoryMeta(post.category);

  return (
    <div
      onClick={onClick}
      className={`relative overflow-hidden rounded-2xl p-4 hover:border-slate-900/20 dark:hover:border-white/30 transition-all cursor-pointer flex flex-col justify-between space-y-3 active:scale-[0.99] ${statusOpacityClass} ${LIQUID_GLASS_CARD} ${
        isEmergency
          ? 'ring-1 ring-rose-300/60 dark:ring-rose-500/30'
          : ''
      }`}
    >
      {/* Top Bar: Optional Pinned / Category / Dorm badges + Status Badge + Bookmark Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 flex-wrap text-[11px] min-w-0">
          {isBookmarked && (
            <span className="px-2 py-0.5 rounded-lg bg-amber-50/90 dark:bg-amber-500/18 text-amber-700 dark:text-amber-300 border border-amber-300/70 dark:border-amber-400/35 font-bold text-[10px] inline-flex items-center gap-1 shrink-0">
              <Pin className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
              <span>{lang === 'zh' ? '已置頂' : 'Pinned'}</span>
            </span>
          )}
          {showCategoryBadge && (
            <span
              className={`px-2 py-0.5 rounded-lg font-bold font-mono inline-flex items-center gap-1.5 ${categoryMeta.badgeClass}`}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0"
                style={{ backgroundColor: categoryMeta.macaronDotColor }}
                aria-hidden="true"
              />
              <span>{getCategoryLabel(post.category, lang)}</span>
            </span>
          )}
          {isExpired && !isCompleted && (
            <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-500/40 font-bold text-[10px]">
              {lang === 'zh' ? '已過期' : 'Expired'}
            </span>
          )}
          {isCompleted && (
            <span className="px-2 py-0.5 rounded-lg bg-slate-500/20 text-slate-700 dark:text-slate-300 border border-slate-300/60 dark:border-slate-500/40 font-bold text-[10px]">
              {lang === 'zh' ? '已完成' : 'Completed'}
            </span>
          )}
          {isSexRestricted && (
            <span className="px-2 py-0.5 rounded-lg bg-white/60 dark:bg-white/[0.08] text-slate-800 dark:text-neutral-100 font-semibold border border-white/75 dark:border-white/12 inline-flex items-center gap-1">
              <Lock className="w-2.5 h-2.5 text-slate-600 dark:text-neutral-300" />
              <span>
                {isFemaleDormLocationName(post.locationName) ||
                isMaleDormLocationName(post.locationName) ||
                post.locationName.includes('宿舍') ||
                post.locationName.includes('廁所')
                  ? lang === 'zh'
                    ? '限定宿舍／廁所'
                    : 'Dorm / Restroom'
                  : effSex === 'female'
                    ? lang === 'zh'
                      ? '限定生理女'
                      : 'Bio Female Only'
                    : lang === 'zh'
                      ? '限定生理男'
                      : 'Bio Male Only'}
              </span>
            </span>
          )}
        </div>

        {onToggleBookmark && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('light');
              onToggleBookmark(post.id);
            }}
            aria-label={isBookmarked ? (lang === 'zh' ? '取消收藏置頂' : 'Unpin task') : (lang === 'zh' ? '收藏並置頂' : 'Bookmark & pin task')}
            className="p-1 -mr-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 active:scale-125 transition-transform duration-150 cursor-pointer shrink-0"
          >
            <Bookmark
              className={`w-4 h-4 transition-colors ${
                isBookmarked
                  ? 'fill-[#F59E0B] text-[#F59E0B]'
                  : 'text-slate-400 dark:text-slate-500 hover:text-amber-500 dark:hover:text-amber-400'
              }`}
            />
          </button>
        )}
      </div>

      {/* Item 1: Task Title */}
      <div>
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 line-clamp-2 leading-snug">
          {displayTitle}
        </h3>
      </div>

      {/* Items 2, 3, 4, 5: Landmark · Countdown · Remaining Spots · Price */}
      <div className="pt-2.5 border-t border-slate-200/50 dark:border-white/10 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 font-mono min-w-0 flex-wrap">
          {/* Item 4: Landmark Location or Online Badge */}
          {isOnlineTask ? (
            <span className="inline-flex items-center gap-1 min-w-0 text-slate-800 dark:text-neutral-100 font-semibold">
              <Globe className="w-3 h-3 text-slate-500 dark:text-neutral-400 shrink-0" />
              <span>{lang === 'zh' ? '線上進行' : 'Online'}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 min-w-0">
              <MapPin className="w-3 h-3 text-slate-500 dark:text-neutral-400 shrink-0" />
              <span className="truncate max-w-[100px]">{displayLocation}</span>
              <span className="text-slate-800 dark:text-neutral-100 font-semibold tabular-nums">
                {formattedDist}
              </span>
            </span>
          )}

          <span className="text-slate-300 dark:text-slate-600">·</span>

          {/* Item 2: Remaining Countdown */}
          <span className="inline-flex items-center gap-1 tabular-nums">
            <Clock className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
            <span>{displayTime}</span>
          </span>

          <span className="text-slate-300 dark:text-slate-600">·</span>

          {/* Item 5: Remaining Spots (single-number badge) */}
          <span className="inline-flex items-center gap-1 tabular-nums text-slate-700 dark:text-slate-200 font-semibold">
            <Users className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
            <span>
              {remainingSpots > 0
                ? remainingSpots
                : lang === 'zh'
                  ? '額滿'
                  : 'Full'}
            </span>
          </span>
        </div>

        {/* Item 3: Price / Free */}
        <div className="text-right shrink-0">
          {post.rewardAmount === 0 ? (
            <span className="font-bold text-slate-800 dark:text-neutral-100 bg-white/60 dark:bg-white/[0.1] border border-white/75 dark:border-white/15 px-2.5 py-0.5 rounded-lg text-xs whitespace-nowrap">
              {t.free}
            </span>
          ) : (
            <span className="font-mono font-extrabold text-slate-900 dark:text-slate-50 text-sm tabular-nums whitespace-nowrap">
              NT$ {post.rewardAmount}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
