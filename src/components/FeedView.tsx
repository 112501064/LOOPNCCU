import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  PostItem,
  UserProfile,
  Language,
  CampusZone,
  SexRestriction,
} from '../types';
import { CleanTaskCard } from './CleanTaskCard';
import { CampusMapView } from './CampusMapView';
import { MiniTaskFolder } from './MiniTaskFolder';
import { ContextualFeatureTip } from './ContextualFeatureTip';
import {
  calculateHaversineDistanceMeters,
  localizeLocationName,
  isFemaleDormLocationName,
  isMaleDormLocationName,
  Coordinates,
} from '../utils/lbs';
import {
  normalizeToPrimaryCategory,
  PrimaryTaskCategory,
  EIGHT_TASK_CATEGORIES,
  getCategoryMeta,
} from '../utils/categories';
import { getCachedTranslation, isPostExpired } from '../utils/formatters';
import { getEffectiveMutualDirection } from '../config/appConfig';
import { I18N } from '../data/i18n';
import {
  GLASS_SEGMENTED_BAR,
  GLASS_SEGMENTED_PILL_ACTIVE,
  HIGH_CONTRAST_BUTTON,
  LIQUID_GLASS_CARD,
} from '../utils/glass';
import { triggerHaptic } from '../utils/haptics';
import {
  ArrowLeft,
  Bookmark,
  Car,
  Clock,
  Globe,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutGrid,
  MapPin,
  Pin,
  RotateCcw,
  Search,
  SearchCheck,
  Share2,
  ShoppingBag,
  Siren,
  Users,
  X,
} from 'lucide-react';

interface FeedViewProps {
  posts: PostItem[];
  currentUser: UserProfile;
  nowMs?: number;
  onSelectPost: (post: PostItem) => void;
  onUpdateLocation: (
    coords: Coordinates,
    areaLabel: string,
    zone: CampusZone,
    silent?: boolean
  ) => void;
  underReviewTaskIds?: Set<string>;
  myActiveOrderTaskIds?: Set<string>;
  blockedPeerUids?: Set<string>;
  bookmarkedTaskIds?: string[];
  onToggleBookmark?: (postId: string) => void;
  onActiveCategoryChange?: (cat: 'menu' | 'all' | PrimaryTaskCategory) => void;
  mode?: 'tasks' | 'locations';
  lang: Language;
}

type CategoryViewSelection = 'menu' | 'all' | PrimaryTaskCategory;
type DirectionFilter = 'all' | 'seeking_help' | 'offering_help';
type FeedDisplayMode = 'grid' | 'timeline';

function getCategoryLineIcon(cat: PrimaryTaskCategory): React.ReactNode {
  const cls = 'w-[18px] h-[18px] text-[#334155] dark:text-neutral-200';
  switch (cat) {
    case 'leftovers':
      return <Share2 className={cls} strokeWidth={1.75} />;
    case 'emergency':
      return <Siren className={cls} strokeWidth={1.75} />;
    case 'lost_found':
      return <SearchCheck className={cls} strokeWidth={1.75} />;
    case 'marketplace':
      return <ShoppingBag className={cls} strokeWidth={1.75} />;
    case 'traffic':
      return <Car className={cls} strokeWidth={1.75} />;
    case 'group_buy':
      return <Users className={cls} strokeWidth={1.75} />;
    case 'tutor':
      return <GraduationCap className={cls} strokeWidth={1.75} />;
    case 'online_survey':
      return <Globe className={cls} strokeWidth={1.75} />;
    case 'other':
      return <Layers className={cls} strokeWidth={1.75} />;
  }
}

export const FeedView: React.FC<FeedViewProps> = ({
  posts,
  currentUser,
  nowMs = Date.now(),
  onSelectPost,
  onUpdateLocation,
  underReviewTaskIds,
  myActiveOrderTaskIds,
  blockedPeerUids,
  bookmarkedTaskIds = [],
  onToggleBookmark,
  onActiveCategoryChange,
  mode = 'tasks',
  lang,
}) => {
  const t = I18N[lang];

  const seenStorageKey = `nccu_loop_seen_tasks_${currentUser.id}`;
  const folderOrderStorageKey = `loop_nccu_folder_order_${currentUser.id}`;
  const pinnedStorageKey = `loop_nccu_pinned_tasks_${currentUser.id}`;
  const lobbyGuideSeenKey = `loop_nccu_guide_lobby_folders_seen_${currentUser.id}`;
  const categoryGuideSeenKey = `loop_nccu_guide_category_list_seen_${currentUser.id}`;

  const [lobbyGuideSeen, setLobbyGuideSeen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(lobbyGuideSeenKey) === 'true';
    } catch {
      return false;
    }
  });
  const [categoryGuideSeen, setCategoryGuideSeen] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(categoryGuideSeenKey) === 'true';
    } catch {
      return false;
    }
  });
  const [manualGuideKey, setManualGuideKey] = useState<'lobbyFolders' | 'categoryList' | null>(null);

  useEffect(() => {
    try {
      setLobbyGuideSeen(window.localStorage.getItem(lobbyGuideSeenKey) === 'true');
    } catch {
      setLobbyGuideSeen(false);
    }
  }, [lobbyGuideSeenKey]);

  useEffect(() => {
    try {
      setCategoryGuideSeen(window.localStorage.getItem(categoryGuideSeenKey) === 'true');
    } catch {
      setCategoryGuideSeen(false);
    }
  }, [categoryGuideSeenKey]);

  const handleDismissGuideTip = (key: string) => {
    setManualGuideKey(null);
    if (key === 'lobbyFolders') {
      setLobbyGuideSeen(true);
      try {
        window.localStorage.setItem(lobbyGuideSeenKey, 'true');
      } catch {
        // Ignore storage errors
      }
    } else if (key === 'categoryList') {
      setCategoryGuideSeen(true);
      try {
        window.localStorage.setItem(categoryGuideSeenKey, 'true');
      } catch {
        // Ignore storage errors
      }
    }
  };

  const [seenTaskIds, setSeenTaskIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(seenStorageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  // User-customizable task folder order (persisted per UID in localStorage)
  const [folderOrder, setFolderOrder] = useState<PrimaryTaskCategory[]>(() => {
    const defaultOrder = EIGHT_TASK_CATEGORIES.map((c) => c.id);
    try {
      const raw = window.localStorage.getItem(folderOrderStorageKey);
      if (!raw) return defaultOrder;
      const parsed = JSON.parse(raw) as string[];
      if (!Array.isArray(parsed)) return defaultOrder;
      const validIds = new Set<string>(defaultOrder);
      const filtered = parsed.filter((id): id is PrimaryTaskCategory => validIds.has(id));
      const missing = defaultOrder.filter((id) => !filtered.includes(id));
      return [...filtered, ...missing];
    } catch {
      return defaultOrder;
    }
  });

  useEffect(() => {
    const defaultOrder = EIGHT_TASK_CATEGORIES.map((c) => c.id);
    try {
      const raw = window.localStorage.getItem(folderOrderStorageKey);
      if (!raw) {
        setFolderOrder(defaultOrder);
        return;
      }
      const parsed = JSON.parse(raw) as string[];
      if (!Array.isArray(parsed)) {
        setFolderOrder(defaultOrder);
        return;
      }
      const validIds = new Set<string>(defaultOrder);
      const filtered = parsed.filter((id): id is PrimaryTaskCategory => validIds.has(id));
      const missing = defaultOrder.filter((id) => !filtered.includes(id));
      setFolderOrder([...filtered, ...missing]);
    } catch {
      setFolderOrder(defaultOrder);
    }
  }, [folderOrderStorageKey]);

  const orderedCategories = useMemo(() => {
    const map = new Map(EIGHT_TASK_CATEGORIES.map((c) => [c.id, c]));
    return folderOrder
      .map((id) => map.get(id))
      .filter((c): c is (typeof EIGHT_TASK_CATEGORIES)[number] => Boolean(c));
  }, [folderOrder]);

  // iOS home-screen follow-finger floating drag-and-drop state
  const [isEditingOrder, setIsEditingOrder] = useState<boolean>(false);
  const [draggingFolderId, setDraggingFolderId] = useState<PrimaryTaskCategory | null>(null);
  const [dragCloneRect, setDragCloneRect] = useState<{
    id: PrimaryTaskCategory;
    width: number;
    height: number;
    initialLeft: number;
    initialTop: number;
  } | null>(null);
  const [isSnappingClone, setIsSnappingClone] = useState<boolean>(false);

  const longPressTimerRef = useRef<number | null>(null);
  const snapTimerRef = useRef<number | null>(null);
  const pressStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const activeDragIdRef = useRef<PrimaryTaskCategory | null>(null);
  const cloneElRef = useRef<HTMLDivElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);
  const lastSwapAtRef = useRef<number>(0);

  const clearLongPressTimer = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearLongPressTimer();
      if (snapTimerRef.current !== null) {
        window.clearTimeout(snapTimerRef.current);
      }
    };
  }, []);

  const persistFolderOrder = (nextOrder: PrimaryTaskCategory[]) => {
    try {
      window.localStorage.setItem(folderOrderStorageKey, JSON.stringify(nextOrder));
    } catch {
      // Ignore storage errors
    }
  };

  const applyCloneTransform = (left: number, top: number, scale: number, animate = false) => {
    const el = cloneElRef.current;
    if (!el) return;
    el.style.transition = animate
      ? 'transform 180ms cubic-bezier(0.2, 0.8, 0.2, 1), opacity 180ms ease'
      : 'none';
    el.style.transform = `translate3d(${left}px, ${top}px, 0) scale(${scale})`;
  };

  const startActiveDrag = (
    catId: PrimaryTaskCategory,
    slotEl: HTMLElement,
    clientX: number,
    clientY: number
  ) => {
    const rect = slotEl.getBoundingClientRect();
    dragOffsetRef.current = {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
    activeDragIdRef.current = catId;
    setIsSnappingClone(false);
    setDragCloneRect({
      id: catId,
      width: rect.width,
      height: rect.height,
      initialLeft: rect.left,
      initialTop: rect.top,
    });
    setDraggingFolderId(catId);
    suppressNextClickRef.current = true;
  };

  const handleFolderPointerDown = (
    catId: PrimaryTaskCategory,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (snapTimerRef.current !== null) return;

    const slotEl = (e.currentTarget.closest('[data-folder-slot-id]') as HTMLElement) || e.currentTarget;
    pressStartPosRef.current = { x: e.clientX, y: e.clientY };

    if (isEditingOrder) {
      e.preventDefault();
      startActiveDrag(catId, slotEl, e.clientX, e.clientY);
      return;
    }

    clearLongPressTimer();
    const startX = e.clientX;
    const startY = e.clientY;
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      triggerHaptic('success');
      setIsEditingOrder(true);
      startActiveDrag(catId, slotEl, startX, startY);
    }, 450);
  };

  const handleFolderPointerMovePreDrag = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (longPressTimerRef.current !== null && pressStartPosRef.current) {
      const dx = Math.abs(e.clientX - pressStartPosRef.current.x);
      const dy = Math.abs(e.clientY - pressStartPosRef.current.y);
      if (dx > 10 || dy > 10) {
        clearLongPressTimer();
      }
    }
  };

  const handleFolderPointerCancelPreDrag = () => {
    if (!activeDragIdRef.current) {
      clearLongPressTimer();
      pressStartPosRef.current = null;
    }
  };

  // Global 60fps follow-finger drag & snap-to-slot listeners
  useEffect(() => {
    if (!draggingFolderId) return;

    const handleWindowMove = (e: PointerEvent) => {
      const draggedId = activeDragIdRef.current;
      if (!draggedId) return;

      const left = e.clientX - dragOffsetRef.current.x;
      const top = e.clientY - dragOffsetRef.current.y;
      applyCloneTransform(left, top, 1.08, false);

      // Throttle swap checks slightly to let layout animations settle smoothly
      const now = performance.now();
      if (now - lastSwapAtRef.current < 110) return;

      const container = gridContainerRef.current;
      if (!container) return;

      const slotEls = Array.from(
        container.querySelectorAll<HTMLElement>('[data-folder-slot-id]')
      );

      let hoveredTargetId: PrimaryTaskCategory | null = null;
      for (const el of slotEls) {
        const id = el.dataset.folderSlotId;
        if (!id || id === 'all' || id === draggedId) continue;
        const r = el.getBoundingClientRect();
        if (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top &&
          e.clientY <= r.bottom
        ) {
          hoveredTargetId = id as PrimaryTaskCategory;
          break;
        }
      }

      if (!hoveredTargetId) return;
      lastSwapAtRef.current = now;

      setFolderOrder((prev) => {
        const fromIdx = prev.indexOf(draggedId);
        const toIdx = prev.indexOf(hoveredTargetId!);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        triggerHaptic('tick');
        persistFolderOrder(next);
        return next;
      });
    };

    const handleWindowTouchMove = (e: TouchEvent) => {
      if (activeDragIdRef.current) {
        e.preventDefault();
      }
    };

    const handleWindowUp = () => {
      const draggedId = activeDragIdRef.current;
      clearLongPressTimer();
      pressStartPosRef.current = null;
      if (!draggedId) return;

      activeDragIdRef.current = null;
      setIsSnappingClone(true);

      const targetSlot = gridContainerRef.current?.querySelector<HTMLElement>(
        `[data-folder-slot-id="${draggedId}"]`
      );
      if (targetSlot) {
        const targetRect = targetSlot.getBoundingClientRect();
        applyCloneTransform(targetRect.left, targetRect.top, 1, true);
      }

      if (snapTimerRef.current !== null) {
        window.clearTimeout(snapTimerRef.current);
      }
      snapTimerRef.current = window.setTimeout(() => {
        snapTimerRef.current = null;
        setDraggingFolderId(null);
        setDragCloneRect(null);
        setIsSnappingClone(false);
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 40);
      }, 180);
    };

    window.addEventListener('pointermove', handleWindowMove, { passive: true });
    window.addEventListener('touchmove', handleWindowTouchMove, { passive: false });
    window.addEventListener('pointerup', handleWindowUp);
    window.addEventListener('pointercancel', handleWindowUp);

    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('touchmove', handleWindowTouchMove);
      window.removeEventListener('pointerup', handleWindowUp);
      window.removeEventListener('pointercancel', handleWindowUp);
    };
  }, [draggingFolderId, folderOrderStorageKey]);

  // Bookmark & auto pin-to-top persistence (scoped per UID in localStorage)
  const [localPinnedIds, setLocalPinnedIds] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem(pinnedStorageKey);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(pinnedStorageKey);
      setLocalPinnedIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setLocalPinnedIds([]);
    }
  }, [pinnedStorageKey]);

  const effectivePinnedIds = useMemo(() => {
    return Array.from(new Set([...localPinnedIds, ...bookmarkedTaskIds]));
  }, [localPinnedIds, bookmarkedTaskIds]);

  const handleTogglePinBookmark = (postId: string) => {
    setLocalPinnedIds((prev) => {
      const exists = prev.includes(postId);
      const next = exists ? prev.filter((id) => id !== postId) : [postId, ...prev];
      try {
        window.localStorage.setItem(pinnedStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
    onToggleBookmark?.(postId);
  };

  const [selectedCategory, setSelectedCategory] = useState<CategoryViewSelection>('menu');
  const [directionFilter, setDirectionFilter] = useState<DirectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<'latest' | 'closest'>('latest');
  const [displayMode, setDisplayMode] = useState<FeedDisplayMode>('grid');

  useEffect(() => {
    if (mode === 'tasks') {
      onActiveCategoryChange?.(selectedCategory);
    } else {
      onActiveCategoryChange?.('menu');
    }
  }, [selectedCategory, mode, onActiveCategoryChange]);

  // Base visible posts (respecting strict biological sex isolation & bidirectional user blocking, excluding drafts)
  const allVisiblePosts = useMemo(() => {
    return posts.filter((p) => {
      if (p.status === 'draft') {
        return false;
      }
      if (p.creatorId !== currentUser.id && blockedPeerUids?.has(p.creatorId)) {
        return false;
      }
      const effSex: SexRestriction =
        p.sexRestriction ??
        (p.isFemaleDormOnly || isFemaleDormLocationName(p.locationName)
          ? 'female'
          : isMaleDormLocationName(p.locationName)
            ? 'male'
            : 'none');
      if (p.creatorId !== currentUser.id) {
        if (effSex === 'female' && currentUser.biologicalSex !== 'female') {
          return false;
        }
        if (effSex === 'male' && currentUser.biologicalSex !== 'male') {
          return false;
        }
      }
      return true;
    });
  }, [posts, currentUser.id, currentUser.biologicalSex, blockedPeerUids]);

  const visibleOpenPosts = useMemo(() => {
    return allVisiblePosts.filter((p) => {
      const isPausedByReview = Boolean(underReviewTaskIds?.has(p.id));
      const isDelisted =
        isPostExpired(p, nowMs, isPausedByReview) ||
        p.status === 'completed' ||
        p.status === 'closed' ||
        p.status === 'refunded' ||
        p.status === 'cancelled' ||
        (p.remainingQuota !== undefined && p.remainingQuota <= 0);
      return !isDelisted;
    });
  }, [allVisiblePosts, underReviewTaskIds, nowMs]);

  // Keep optional prop reference cleanly acknowledged for backward compatibility
  void myActiveOrderTaskIds;

  // Live counts & unread counts per category
  const seenSet = useMemo(() => new Set(seenTaskIds), [seenTaskIds]);

  const categoryStats = useMemo(() => {
    const total: Record<PrimaryTaskCategory, number> = {
      leftovers: 0,
      emergency: 0,
      lost_found: 0,
      marketplace: 0,
      traffic: 0,
      group_buy: 0,
      tutor: 0,
      online_survey: 0,
      other: 0,
    };
    const unread: Record<PrimaryTaskCategory, number> = {
      leftovers: 0,
      emergency: 0,
      lost_found: 0,
      marketplace: 0,
      traffic: 0,
      group_buy: 0,
      tutor: 0,
      online_survey: 0,
      other: 0,
    };
    visibleOpenPosts.forEach((p) => {
      const norm = normalizeToPrimaryCategory(p.category);
      total[norm] += 1;
      if (!seenSet.has(p.id)) {
        unread[norm] += 1;
      }
    });
    const totalUnread = visibleOpenPosts.filter((p) => !seenSet.has(p.id)).length;
    return { total, unread, totalUnread };
  }, [visibleOpenPosts, seenSet]);

  // Hoisted above early returns to keep React hook count invariant across menu <-> category transitions
  const postsWithDistance = useMemo(() => {
    const searchTerms = searchQuery
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const filtered = allVisiblePosts.filter((p) => {
      if (selectedCategory !== 'all' && selectedCategory !== 'menu') {
        if (normalizeToPrimaryCategory(p.category) !== selectedCategory) {
          return false;
        }
      }

      if (directionFilter !== 'all') {
        if (getEffectiveMutualDirection(p) !== directionFilter) {
          return false;
        }
      }

      if (searchTerms.length > 0) {
        const haystack = [
          p.title,
          p.titleEn || '',
          getCachedTranslation(p.title) || '',
          p.description,
          p.descriptionEn || '',
          getCachedTranslation(p.description) || '',
          p.locationName,
          p.locationNameEn || '',
          localizeLocationName(p.locationName, 'en', p.locationNameEn),
          ...p.tags,
        ]
          .join(' ')
          .toLowerCase();

        if (!searchTerms.every((term) => haystack.includes(term))) {
          return false;
        }
      }

      return true;
    });

    const mapped = filtered.map((p) => {
      const isPausedByReview = Boolean(underReviewTaskIds?.has(p.id));
      const isExpired = isPostExpired(p, nowMs, isPausedByReview);
      const isCompleted =
        p.status === 'completed' ||
        p.status === 'closed' ||
        p.status === 'refunded' ||
        p.status === 'cancelled' ||
        (p.remainingQuota !== undefined && p.remainingQuota <= 0);
      const statusPriority = isCompleted ? 2 : isExpired ? 1 : 0;
      const isOnlineTask = p.category === 'online_survey' || Boolean(p.isOnline);
      return {
        ...p,
        isExpired,
        isCompleted,
        statusPriority,
        distanceMeters: isOnlineTask
          ? 0
          : calculateHaversineDistanceMeters(
              currentUser.currentCoordinates,
              p.locationCoordinates
            ),
      };
    });

    const pinnedOrderMap = new Map<string, number>();
    effectivePinnedIds.forEach((id, idx) => pinnedOrderMap.set(id, idx));

    mapped.sort((a, b) => {
      const aPinIdx = pinnedOrderMap.get(a.id);
      const bPinIdx = pinnedOrderMap.get(b.id);
      const aIsPinned = aPinIdx !== undefined;
      const bIsPinned = bPinIdx !== undefined;
      if (aIsPinned !== bIsPinned) {
        return aIsPinned ? -1 : 1;
      }
      if (aIsPinned && bIsPinned && aPinIdx !== bPinIdx) {
        return aPinIdx - bPinIdx;
      }
      if (a.statusPriority !== b.statusPriority) {
        return a.statusPriority - b.statusPriority;
      }
      if (sortBy === 'closest') {
        return a.distanceMeters - b.distanceMeters;
      }
      return (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0);
    });

    return mapped;
  }, [
    allVisiblePosts,
    selectedCategory,
    directionFilter,
    searchQuery,
    underReviewTaskIds,
    nowMs,
    currentUser.currentCoordinates,
    sortBy,
    effectivePinnedIds,
  ]);

  const timelineGroups = useMemo(() => {
    const weekdayNamesZh = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
    const weekdayNamesEn = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

    const nowDate = new Date(nowMs);
    const todayStart = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();
    const tomorrowStart = todayStart + 86400000;

    type TimelineEntry = {
      post: (typeof postsWithDistance)[number];
      sortTs: number;
      timeText: string;
      isUrgent: boolean;
      urgentText: string;
    };

    type TimelineGroup = {
      dateKey: string;
      daySortOrder: number;
      isToday: boolean;
      isTomorrow: boolean;
      isAnytime: boolean;
      eyebrowLabel: string;
      dayNum: string;
      weekdayLabel: string;
      shortDateText: string;
      items: TimelineEntry[];
    };

    const groupMap = new Map<string, TimelineGroup>();
    const anytimeItems: TimelineEntry[] = [];

    const formatClock = (ts: number) => {
      const dt = new Date(ts);
      const hh = String(dt.getHours()).padStart(2, '0');
      const mm = String(dt.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    };

    postsWithDistance.forEach((post) => {
      const hasDeadline = typeof post.expireAtMs === 'number' && Number.isFinite(post.expireAtMs) && post.expireAtMs > 0;
      const hasCreated = typeof post.createdAtMs === 'number' && Number.isFinite(post.createdAtMs) && post.createdAtMs > 0;
      const targetTs = hasDeadline ? post.expireAtMs! : hasCreated ? post.createdAtMs! : null;

      if (targetTs === null) {
        anytimeItems.push({
          post,
          sortTs: Number.MAX_SAFE_INTEGER,
          timeText: lang === 'zh' ? '隨時' : 'Any',
          isUrgent: false,
          urgentText: '',
        });
        return;
      }

      const d = new Date(targetTs);
      const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const y = d.getFullYear();
      const mNum = d.getMonth() + 1;
      const m = String(mNum).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const isToday = dayStart === todayStart;
      const isTomorrow = dayStart === tomorrowStart;
      const weekdayLabel =
        lang === 'zh' ? weekdayNamesZh[d.getDay()] : weekdayNamesEn[d.getDay()];

      if (!groupMap.has(key)) {
        const eyebrowLabel = isToday
          ? lang === 'zh'
            ? '今天'
            : 'TODAY'
          : isTomorrow
            ? lang === 'zh'
              ? '明天'
              : 'TMR'
            : weekdayLabel;

        groupMap.set(key, {
          dateKey: key,
          daySortOrder: dayStart,
          isToday,
          isTomorrow,
          isAnytime: false,
          eyebrowLabel,
          dayNum: String(d.getDate()),
          weekdayLabel,
          shortDateText: `${mNum}/${d.getDate()}`,
          items: [],
        });
      }

      const minsLeft = hasDeadline ? Math.ceil((targetTs - nowMs) / 60000) : Infinity;
      const isUrgent = hasDeadline && minsLeft > 0 && minsLeft <= 120;
      const urgentText = isUrgent
        ? lang === 'zh'
          ? `剩 ${minsLeft} 分鐘`
          : `${minsLeft}m left`
        : '';

      groupMap.get(key)!.items.push({
        post,
        sortTs: targetTs,
        timeText: hasDeadline
          ? lang === 'zh'
            ? `${formatClock(targetTs)} 截止`
            : `Due ${formatClock(targetTs)}`
          : formatClock(targetTs),
        isUrgent,
        urgentText,
      });
    });

    // Sort dated groups chronologically nearest -> farthest; inside each day sort earliest -> latest
    const sortedGroups = Array.from(groupMap.values())
      .sort((a, b) => a.daySortOrder - b.daySortOrder)
      .map((g) => ({
        ...g,
        items: g.items.sort((a, b) => a.sortTs - b.sortTs),
      }));

    if (anytimeItems.length > 0) {
      sortedGroups.push({
        dateKey: 'anytime',
        daySortOrder: Number.MAX_SAFE_INTEGER,
        isToday: false,
        isTomorrow: false,
        isAnytime: true,
        eyebrowLabel: lang === 'zh' ? '彈性' : 'FLEX',
        dayNum: '∞',
        weekdayLabel: lang === 'zh' ? '隨時' : 'Anytime',
        shortDateText: lang === 'zh' ? '彈性時間' : 'Anytime',
        items: anytimeItems,
      });
    }

    return sortedGroups;
  }, [postsWithDistance, nowMs, lang]);

  const markCategoryAsSeen = (cat: 'all' | PrimaryTaskCategory) => {
    const idsToMark = visibleOpenPosts
      .filter((p) => cat === 'all' || normalizeToPrimaryCategory(p.category) === cat)
      .map((p) => p.id);
    if (idsToMark.length === 0) return;
    setSeenTaskIds((prev) => {
      const next = Array.from(new Set([...prev, ...idsToMark])).slice(-500);
      try {
        window.localStorage.setItem(seenStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleOpenCategory = (cat: 'all' | PrimaryTaskCategory) => {
    triggerHaptic('light');
    markCategoryAsSeen(cat);
    setSelectedCategory(cat);
  };

  if (mode === 'locations') {
    return (
      <CampusMapView
        posts={visibleOpenPosts}
        currentUser={currentUser}
        nowMs={nowMs}
        underReviewTaskIds={underReviewTaskIds}
        blockedPeerUids={blockedPeerUids}
        onSelectPost={onSelectPost}
        onUpdateLocation={onUpdateLocation}
        lang={lang}
      />
    );
  }

  // Tier 1: iOS Liquid Glass Mini Task Folders Grid (All Tasks + User-Ordered Categories)
  if (selectedCategory === 'menu') {
    const activeCloneCat =
      dragCloneRect !== null
        ? orderedCategories.find((c) => c.id === dragCloneRect.id) ?? null
        : null;

    return (
      <div className="space-y-3 pb-24 pt-1">
        {isEditingOrder ? (
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-medium text-slate-500 dark:text-neutral-400">
              {lang === 'zh' ? '拖曳資料夾調整順序' : 'Drag folders to reorder'}
            </span>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setIsEditingOrder(false);
                setDraggingFolderId(null);
                setDragCloneRect(null);
              }}
              className="min-h-[34px] px-4 rounded-full text-xs font-bold bg-white/80 dark:bg-white/15 backdrop-blur-md border border-white/95 dark:border-white/25 text-slate-900 dark:text-white shadow-[0_6px_18px_rgba(15,23,42,0.08)] cursor-pointer active:scale-95 transition-transform"
            >
              {lang === 'zh' ? '完成排序' : 'Done'}
            </button>
          </div>
        ) : (
          <div className="flex items-center justify-end px-1 -mb-1">
            <button
              type="button"
              aria-label={lang === 'zh' ? '任務大廳功能說明' : 'Explore Tasks guide'}
              onClick={() => {
                triggerHaptic('light');
                setManualGuideKey('lobbyFolders');
              }}
              className="w-8 h-8 rounded-full bg-white/60 dark:bg-white/[0.06] backdrop-blur-md border border-white/80 dark:border-white/12 text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer active:scale-95"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        )}

        <div
          ref={gridContainerRef}
          className={`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5 px-1 ${
            draggingFolderId ? 'touch-none select-none' : ''
          }`}
        >
          <div data-folder-slot-id="all">
            <MiniTaskFolder
              id="all"
              label={lang === 'zh' ? '全部任務' : 'All Tasks'}
              count={visibleOpenPosts.length}
              isSelected={false}
              categoryColor="#94A3B8"
              icon={
                <LayoutGrid
                  className="w-[18px] h-[18px] text-[#334155] dark:text-neutral-200"
                  strokeWidth={1.75}
                />
              }
              hasUnread={categoryStats.totalUnread > 0}
              lang={lang}
              onClick={() => {
                if (isEditingOrder) return;
                handleOpenCategory('all');
              }}
            />
          </div>

          {orderedCategories.map((cat, idx) => {
            const totalCount = categoryStats.total[cat.id];
            const unreadCount = categoryStats.unread[cat.id];
            const isSlotDragging = draggingFolderId === cat.id;

            return (
              <motion.div
                key={cat.id}
                layout
                transition={{
                  duration: 0.22,
                  ease: [0.2, 0.8, 0.2, 1],
                }}
                data-folder-slot-id={cat.id}
              >
                {isSlotDragging ? (
                  <div
                    aria-hidden="true"
                    className="w-full h-[106px] sm:h-[112px] rounded-[18px] border-2 border-dashed border-slate-300/85 dark:border-white/25 bg-slate-100/45 dark:bg-white/[0.04] backdrop-blur-sm transition-colors"
                  />
                ) : (
                  <MiniTaskFolder
                    id={cat.id}
                    label={lang === 'zh' ? cat.labelZh : cat.labelEn}
                    count={totalCount}
                    isSelected={false}
                    categoryColor={cat.macaronDotColor}
                    icon={getCategoryLineIcon(cat.id)}
                    hasUnread={unreadCount > 0}
                    isEditing={isEditingOrder}
                    isDragging={false}
                    jiggleIndex={idx}
                    lang={lang}
                    onPointerDown={(e) => handleFolderPointerDown(cat.id, e)}
                    onPointerMove={handleFolderPointerMovePreDrag}
                    onPointerUp={handleFolderPointerCancelPreDrag}
                    onPointerCancel={handleFolderPointerCancelPreDrag}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={() => {
                      if (isEditingOrder || suppressNextClickRef.current) return;
                      handleOpenCategory(cat.id);
                    }}
                  />
                )}
              </motion.div>
            );
          })}
        </div>

        {/* 1:1 Follow-Finger Floating Drag Clone Portal */}
        {dragCloneRect &&
          activeCloneCat &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              ref={cloneElRef}
              aria-hidden="true"
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: `${dragCloneRect.width}px`,
                height: `${dragCloneRect.height}px`,
                transform: `translate3d(${dragCloneRect.initialLeft}px, ${dragCloneRect.initialTop}px, 0) scale(${isSnappingClone ? 1 : 1.08})`,
                transformOrigin: 'top left',
                zIndex: 9999,
                pointerEvents: 'none',
                willChange: 'transform',
              }}
            >
              <MiniTaskFolder
                id={`${activeCloneCat.id}-clone`}
                label={lang === 'zh' ? activeCloneCat.labelZh : activeCloneCat.labelEn}
                count={categoryStats.total[activeCloneCat.id]}
                isSelected={true}
                categoryColor={activeCloneCat.macaronDotColor}
                icon={getCategoryLineIcon(activeCloneCat.id)}
                isDragging={true}
                lang={lang}
                onClick={() => undefined}
              />
            </div>,
            document.body
          )}

        <ContextualFeatureTip
          tipKey={manualGuideKey === 'lobbyFolders' || !lobbyGuideSeen ? 'lobbyFolders' : null}
          lang={lang}
          onDismiss={handleDismissGuideTip}
        />
      </div>
    );
  }

  // Tier 2: Drill-down Category Task List
  const hasActiveFilters = searchQuery.trim().length > 0 || directionFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setDirectionFilter('all');
  };

  return (
    <div className="space-y-3 pb-24">
      {/* Top Icon-Only Return + Category Switcher + View Mode & Sort */}
      <div className="flex items-center justify-between gap-2 pt-[max(env(safe-area-inset-top),4px)]">
        <button
          type="button"
          aria-label={lang === 'zh' ? '返回分類選單' : 'Back to Categories'}
          onClick={() => {
            setSelectedCategory('menu');
            setSearchQuery('');
            setDirectionFilter('all');
          }}
          className="w-10 h-10 rounded-full bg-white/55 dark:bg-white/[0.08] backdrop-blur-xl border border-white/75 dark:border-white/15 hover:bg-white/80 dark:hover:bg-white/[0.14] text-slate-700 dark:text-neutral-200 inline-flex items-center justify-center cursor-pointer shrink-0 transition-colors shadow-2xs"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>

        {/* Compact Horizontally Scrollable Liquid Glass Category Pills */}
        <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto py-1 px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => handleOpenCategory('all')}
            className={`min-h-[36px] px-3 rounded-full text-xs font-bold border backdrop-blur-md inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all cursor-pointer active:scale-[0.96] ${
              selectedCategory === 'all'
                ? 'bg-slate-200/70 dark:bg-white/18 border-white/95 dark:border-white/30 text-slate-900 dark:text-white shadow-[0_4px_14px_rgba(148,163,184,0.28)]'
                : 'bg-white/65 dark:bg-white/[0.06] border-white/80 dark:border-white/12 text-slate-600 dark:text-neutral-300 hover:bg-white/85 dark:hover:bg-white/[0.12]'
            }`}
          >
            <span>{lang === 'zh' ? '全部' : 'All'}</span>
            <span className="text-[10px] font-mono tabular-nums opacity-70">
              {visibleOpenPosts.length}
            </span>
          </button>

          {orderedCategories.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const totalCount = categoryStats.total[cat.id];
            const softBg = `color-mix(in srgb, ${cat.macaronDotColor} 22%, rgba(255,255,255,0.88))`;
            const softBorder = `color-mix(in srgb, ${cat.macaronDotColor} 52%, rgba(255,255,255,0.9))`;
            const softShadow = `color-mix(in srgb, ${cat.macaronDotColor} 30%, transparent)`;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleOpenCategory(cat.id)}
                className={`min-h-[36px] px-3 rounded-full text-xs font-bold border backdrop-blur-md inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-all cursor-pointer active:scale-[0.96] ${
                  isSelected
                    ? 'text-slate-900 dark:text-slate-950'
                    : 'bg-white/65 dark:bg-white/[0.06] border-white/80 dark:border-white/12 text-slate-600 dark:text-neutral-300 hover:bg-white/85 dark:hover:bg-white/[0.12]'
                }`}
                style={
                  isSelected
                    ? {
                        backgroundColor: softBg,
                        borderColor: softBorder,
                        boxShadow: `0 4px 14px ${softShadow}`,
                      }
                    : undefined
                }
              >
                <span
                  aria-hidden="true"
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${cat.macaronDotColor} 78%, #FFFFFF)`,
                  }}
                />
                <span>{lang === 'zh' ? cat.labelZh : cat.labelEn}</span>
                <span className="text-[10px] font-mono tabular-nums opacity-70">
                  {totalCount}
                </span>
              </button>
            );
          })}
        </div>

        {/* View Toggle (Always shows TARGET view icon/label) */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setDisplayMode((prev) => (prev === 'grid' ? 'timeline' : 'grid'));
          }}
          title={
            displayMode === 'timeline'
              ? lang === 'zh'
                ? '切換回卡片檢視'
                : 'Switch to Grid View'
              : lang === 'zh'
                ? '切換為時間軸動態列表'
                : 'Switch to Timeline View'
          }
          className={`min-h-[40px] px-2.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 transition-all cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.96] ${
            displayMode === 'timeline'
              ? `${HIGH_CONTRAST_BUTTON} border-transparent`
              : 'bg-white/50 dark:bg-white/[0.06] backdrop-blur-xl border-white/75 dark:border-white/12 text-slate-700 dark:text-neutral-200 hover:bg-white/75 dark:hover:bg-white/[0.12]'
          }`}
        >
          {displayMode === 'timeline' ? (
            <>
              <LayoutGrid className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'zh' ? '卡片' : 'Grid'}</span>
            </>
          ) : (
            <>
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">{lang === 'zh' ? '時間軸' : 'Timeline'}</span>
            </>
          )}
        </button>

        {/* Sort Toggle */}
        {displayMode === 'grid' && (
          <button
            type="button"
            onClick={() => setSortBy((prev) => (prev === 'latest' ? 'closest' : 'latest'))}
            className="min-h-[40px] px-3 rounded-xl bg-white/50 dark:bg-white/[0.06] backdrop-blur-xl border border-white/75 dark:border-white/12 text-xs font-semibold text-slate-700 dark:text-neutral-200 hover:bg-white/75 dark:hover:bg-white/[0.12] transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
          >
            {sortBy === 'latest' ? t.pillLatest : t.pillClosest}
          </button>
        )}

        {/* Guide Help Button */}
        <button
          type="button"
          aria-label={lang === 'zh' ? '瀏覽與篩選功能說明' : 'Browse & Sort guide'}
          onClick={() => {
            triggerHaptic('light');
            setManualGuideKey('categoryList');
          }}
          className="w-9 h-9 rounded-full bg-white/55 dark:bg-white/[0.06] backdrop-blur-md border border-white/75 dark:border-white/12 text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-white inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 active:scale-95"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>

      {/* Keyword Search Input */}
      <div className="relative flex items-center">
        <Search className="w-4 h-4 text-slate-400 dark:text-neutral-500 absolute left-3.5 pointer-events-none z-10" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={
            lang === 'zh'
              ? '搜尋任務標題、內容或政大地標...'
              : 'Search tasks, details, or NCCU landmarks...'
          }
          className="w-full min-h-[44px] bg-white/50 dark:bg-white/[0.06] backdrop-blur-xl border border-white/75 dark:border-white/12 focus:border-slate-900/40 dark:focus:border-white/40 rounded-2xl pl-10 pr-10 py-2.5 text-xs sm:text-sm text-slate-900 dark:text-neutral-50 placeholder:text-slate-400 dark:placeholder:text-neutral-500 shadow-2xs focus:outline-none transition-colors"
        />
        {searchQuery.length > 0 && (
          <button
            type="button"
            aria-label={lang === 'zh' ? '清除搜尋' : 'Clear search'}
            onClick={() => setSearchQuery('')}
            className="absolute right-2 w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-white/70 dark:hover:text-neutral-200 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* 100%-Width Segmented Filter Bar: 全部 / 對方求助 / 對方提供 */}
      <div className={`w-full grid grid-cols-3 gap-1 p-1 rounded-2xl ${GLASS_SEGMENTED_BAR}`}>
        {(
          [
            { id: 'all' as const, zh: '全部', en: 'All' },
            { id: 'seeking_help' as const, zh: '對方求助', en: 'Seeking Help' },
            { id: 'offering_help' as const, zh: '對方提供', en: 'Offering' },
          ] as const
        ).map((tab) => {
          const active = directionFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDirectionFilter(tab.id)}
              className={`min-h-[36px] px-2 py-1.5 rounded-xl text-xs whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? GLASS_SEGMENTED_PILL_ACTIVE
                  : 'font-semibold text-slate-500 dark:text-neutral-400 hover:text-slate-800 dark:hover:text-neutral-200 border border-transparent'
              }`}
            >
              {lang === 'zh' ? tab.zh : tab.en}
            </button>
          );
        })}
      </div>

      {/* Filtered Task Cards (Grid or Chronological Sticky Date Rail) */}
      {postsWithDistance.length === 0 ? (
        <div className={`relative overflow-hidden rounded-2xl p-8 text-center space-y-3 text-xs text-slate-500 dark:text-neutral-400 ${LIQUID_GLASS_CARD}`}>
          <p className="font-bold text-sm text-slate-800 dark:text-neutral-100">
            {hasActiveFilters
              ? lang === 'zh'
                ? '找不到符合條件的任務'
                : 'No matching tasks'
              : lang === 'zh'
                ? '此分類目前暫無開放中的任務'
                : 'No live tasks in this category right now.'}
          </p>
          <div className="pt-1 flex items-center justify-center">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className={`min-h-[40px] px-4 py-2 rounded-full font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">
                  {lang === 'zh' ? '重置篩選' : 'Reset Filters'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setSelectedCategory('menu')}
                className={`min-h-[40px] px-4 py-2 rounded-full font-bold inline-flex items-center gap-1.5 cursor-pointer transition-all ${HIGH_CONTRAST_BUTTON}`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span className="whitespace-nowrap">
                  {lang === 'zh' ? '返回分類選單' : 'Back to Categories'}
                </span>
              </button>
            )}
          </div>
        </div>
      ) : displayMode === 'timeline' ? (
        <div className="space-y-6 pb-4">
          {timelineGroups.map((group) => (
            <section
              key={group.dateKey}
              className="flex items-start gap-2.5 sm:gap-3"
              aria-label={group.isAnytime ? group.shortDateText : `${group.eyebrowLabel} ${group.shortDateText}`}
            >
              {/* Left Sticky Date Rail (iOS Calendar Push-Out Physics) */}
              <div className="sticky top-[64px] z-10 w-[58px] self-start shrink-0 flex flex-col items-center pt-1 pb-2 text-center select-none">
                <span
                  className={`text-[10px] font-bold tracking-wide leading-none mb-1 ${
                    group.isToday
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-500 dark:text-neutral-400'
                  }`}
                >
                  {group.eyebrowLabel}
                </span>

                <span
                  className={`min-w-[38px] h-[38px] px-1.5 rounded-full inline-flex items-center justify-center font-mono tabular-nums text-xl font-extrabold leading-none transition-colors ${
                    group.isToday
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 shadow-[0_6px_16px_rgba(15,23,42,0.18)]'
                      : group.isAnytime
                        ? 'bg-white/75 dark:bg-white/[0.08] border border-white/85 dark:border-white/15 text-slate-600 dark:text-neutral-300 text-base'
                        : 'text-slate-900 dark:text-neutral-50'
                  }`}
                >
                  {group.isAnytime ? <Clock className="w-4 h-4" strokeWidth={2} /> : group.dayNum}
                </span>

                <span className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mt-1 leading-none">
                  {group.isToday || group.isTomorrow || group.isAnytime
                    ? group.weekdayLabel
                    : group.shortDateText}
                </span>
              </div>

              {/* Right Chronological Task Column with Vertical Guide Line & Dots */}
              <div className="relative flex-1 min-w-0 pl-4 space-y-2.5">
                {/* Continuous Hairline Vertical Guide */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[4px] top-4 bottom-4 w-[1.5px] rounded-full bg-slate-200/85 dark:bg-white/12"
                />

                {group.items.map(({ post, timeText, isUrgent, urgentText }) => {
                  const dotColor = getCategoryMeta(post.category).macaronDotColor;
                  const isBookmarked = effectivePinnedIds.includes(post.id);
                  const isOnlineTask = post.category === 'online_survey' || Boolean(post.isOnline);
                  const displayTitle =
                    lang === 'en'
                      ? post.titleEn || getCachedTranslation(post.title) || post.title
                      : post.title;
                  const displayLocation =
                    lang === 'en'
                      ? post.locationNameEn || localizeLocationName(post.locationName, 'en')
                      : localizeLocationName(post.locationName, 'zh');
                  const isExpired = isPostExpired(post, nowMs, Boolean(underReviewTaskIds?.has(post.id)));
                  const isCompleted =
                    post.status === 'completed' ||
                    post.status === 'closed' ||
                    post.status === 'cancelled';

                  return (
                    <div key={post.id} className="relative">
                      {/* Timeline Node Dot (Red glow for urgent <= 2h, pastel category tint otherwise) */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute -left-[16px] top-[18px] w-2.5 h-2.5 rounded-full ring-[2px] ring-[#F8FAFC] dark:ring-[#121316] transition-shadow ${
                          isUrgent
                            ? 'bg-rose-500 shadow-[0_0_0_4px_rgba(244,63,94,0.22)]'
                            : ''
                        }`}
                        style={
                          isUrgent
                            ? undefined
                            : {
                                backgroundColor: `color-mix(in srgb, ${dotColor} 78%, #FFFFFF)`,
                              }
                        }
                      />

                      {/* Compact Scannable Timeline Card */}
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectPost(post)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectPost(post);
                          }
                        }}
                        className={`relative rounded-2xl px-3.5 py-3 cursor-pointer transition-all active:scale-[0.99] space-y-1.5 ${
                          isCompleted
                            ? 'opacity-40'
                            : isExpired
                              ? 'opacity-45'
                              : 'opacity-100'
                        } ${
                          isUrgent
                            ? 'bg-rose-50/45 dark:bg-rose-500/[0.08] border border-rose-300/75 dark:border-rose-400/40 backdrop-blur-xl shadow-[0_6px_18px_rgba(244,63,94,0.08)]'
                            : `${LIQUID_GLASS_CARD} hover:border-slate-900/20 dark:hover:border-white/30`
                        }`}
                      >
                        {/* Row 1: Concrete Deadline / Urgent Countdown + Optional Pinned + Bookmark */}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                            {isUrgent ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums leading-none">
                                <span>{urgentText}</span>
                                <span className="font-mono font-semibold text-rose-500/80 dark:text-rose-300/80">
                                  ({timeText})
                                </span>
                              </span>
                            ) : (
                              <span className="text-[11px] font-mono font-semibold text-slate-500 dark:text-neutral-400 tabular-nums leading-none">
                                {timeText}
                              </span>
                            )}
                            {isBookmarked && (
                              <span className="px-1.5 py-0.5 rounded-md bg-amber-50/90 dark:bg-amber-500/18 text-amber-700 dark:text-amber-300 border border-amber-300/70 dark:border-amber-400/35 font-bold text-[10px] inline-flex items-center gap-0.5 shrink-0 leading-none">
                                <Pin className="w-2.5 h-2.5 fill-amber-500 text-amber-500" />
                                <span>{lang === 'zh' ? '已置頂' : 'Pinned'}</span>
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerHaptic('light');
                              handleTogglePinBookmark(post.id);
                            }}
                            aria-label={
                              isBookmarked
                                ? lang === 'zh'
                                  ? '取消收藏置頂'
                                  : 'Unpin task'
                                : lang === 'zh'
                                  ? '收藏並置頂'
                                  : 'Bookmark & pin task'
                            }
                            className="p-1 -my-1 -mr-1 rounded-full hover:bg-black/5 dark:hover:bg-white/10 active:scale-125 transition-transform duration-150 cursor-pointer shrink-0"
                          >
                            <Bookmark
                              className={`w-4 h-4 transition-colors ${
                                isBookmarked
                                  ? 'fill-[#F59E0B] text-[#F59E0B]'
                                  : 'text-slate-400 dark:text-slate-500 hover:text-amber-500 dark:hover:text-amber-400'
                              }`}
                            />
                          </button>
                        </div>

                        {/* Row 2: Task Title */}
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 line-clamp-2 leading-snug">
                          {displayTitle}
                        </h3>

                        {/* Row 3: Location + Reward */}
                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          {isOnlineTask ? (
                            <span className="inline-flex items-center gap-1 min-w-0 text-[11px] text-slate-600 dark:text-neutral-300 font-medium">
                              <Globe className="w-3 h-3 text-slate-400 dark:text-neutral-400 shrink-0" />
                              <span className="truncate">{lang === 'zh' ? '線上進行' : 'Online'}</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 min-w-0 text-[11px] text-slate-600 dark:text-neutral-300 font-medium">
                              <MapPin className="w-3 h-3 text-slate-400 dark:text-neutral-400 shrink-0" />
                              <span className="truncate">{displayLocation}</span>
                            </span>
                          )}

                          <span className="shrink-0">
                            {post.rewardAmount === 0 ? (
                              <span className="font-bold text-slate-700 dark:text-neutral-200 bg-white/60 dark:bg-white/[0.1] border border-white/75 dark:border-white/15 px-2 py-0.5 rounded-lg text-[11px] whitespace-nowrap">
                                {t.free}
                              </span>
                            ) : (
                              <span className="font-mono font-extrabold text-slate-900 dark:text-slate-50 text-xs sm:text-sm tabular-nums whitespace-nowrap">
                                NT$ {post.rewardAmount}
                              </span>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {postsWithDistance.map((post) => (
            <CleanTaskCard
              key={post.id}
              post={post}
              currentUser={currentUser}
              nowMs={nowMs}
              isPausedByReview={Boolean(underReviewTaskIds?.has(post.id))}
              showCategoryBadge={selectedCategory === 'all'}
              isBookmarked={effectivePinnedIds.includes(post.id)}
              onToggleBookmark={handleTogglePinBookmark}
              onClick={() => onSelectPost(post)}
              lang={lang}
            />
          ))}
        </div>
      )}

      <ContextualFeatureTip
        tipKey={manualGuideKey === 'categoryList' || !categoryGuideSeen ? 'categoryList' : null}
        lang={lang}
        onDismiss={handleDismissGuideTip}
      />
    </div>
  );
};
