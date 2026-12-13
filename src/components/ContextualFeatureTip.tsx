import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  MapPin,
  Navigation,
  Lock,
  Plus,
  SlidersHorizontal,
  Package,
  ShieldCheck,
  MessageCircle,
  MoreHorizontal,
  CalendarPlus,
  Unlock,
  User,
  Star,
  ClipboardList,
  Folder,
  Hand,
  ArrowUpDown,
  Clock,
  Bookmark,
} from 'lucide-react';
import { Language, TipKey } from '../types';
import {
  BRIGHT_MODAL_CARD,
  GLASS_MODAL_BACKDROP,
  HIGH_CONTRAST_BUTTON,
  IRIDESCENT_MODAL_FRAME,
  SPRING_PHYSICS,
  TACTILE_SPRING,
} from '../utils/glass';
import { triggerHaptic } from '../utils/haptics';

interface ContextualFeatureTipProps {
  tipKey: TipKey | null;
  lang: Language;
  onDismiss: (tipKey: TipKey) => void;
}

interface TipBullet {
  Icon: React.ComponentType<{ className?: string }>;
  zh: string;
  en: string;
}

interface TipCopy {
  TitleIcon: React.ComponentType<{ className?: string }>;
  titleZh: string;
  titleEn: string;
  bullets: TipBullet[];
  containerPositionClass: string;
  pointerClass?: string;
}

const TIP_CONTENT: Record<TipKey, TipCopy> = {
  map: {
    TitleIcon: MapPin,
    titleZh: '地點（校園地圖）',
    titleEn: 'Campus Map',
    bullets: [
      {
        Icon: Navigation,
        zh: '開啟定位，即時查看政大周邊互助距離',
        en: 'Enable location to see real-time distances around NCCU',
      },
      {
        Icon: MapPin,
        zh: '點擊地圖上的玻璃氣泡，預覽任務詳情',
        en: 'Tap any glass map pin to preview task details',
      },
      {
        Icon: Lock,
        zh: '宿舍任務自動依生理性別過濾，安全隱私',
        en: 'Dorm tasks auto-filter by biological sex for privacy',
      },
    ],
    containerPositionClass: 'items-end justify-center pb-24 px-4 sm:pb-28',
  },
  post: {
    TitleIcon: Plus,
    titleZh: '發布任務',
    titleEn: 'Post Task',
    bullets: [
      {
        Icon: SlidersHorizontal,
        zh: '滑動上方輪盤，快速切換 8 大任務分類',
        en: 'Spin the wheel above to switch 8 task categories',
      },
      {
        Icon: Package,
        zh: '支援多份數設定，領取後自動扣減名額',
        en: 'Set multi-portion quotas that deduct automatically',
      },
      {
        Icon: ShieldCheck,
        zh: '勾選限生理女／生理男接單，自動啟用實名保護',
        en: 'Sex-restricted tasks auto-enable Real-ID protection',
      },
    ],
    containerPositionClass: 'items-start justify-center pt-28 sm:pt-32 px-4',
  },
  chatRoom: {
    TitleIcon: MessageCircle,
    titleZh: '聊天室',
    titleEn: 'Chat Room',
    bullets: [
      {
        Icon: MoreHorizontal,
        zh: '所有工具（任務內容、對方檔案）皆收在右上角',
        en: 'Task details and peer profiles live in top-right menu',
      },
      {
        Icon: CalendarPlus,
        zh: '一鍵將面交時間與政大地標匯入 Google 行事曆',
        en: 'Add meetup time & landmark to Phone or Google Calendar',
      },
      {
        Icon: Unlock,
        zh: '日常匿名互動，雙方皆同意才揭露真實身分',
        en: 'Stay anonymous until both parties agree to reveal IDs',
      },
    ],
    containerPositionClass: 'items-start justify-end pt-16 sm:pt-20 px-4',
    pointerClass:
      'absolute -top-2 right-5 w-3.5 h-3.5 rotate-45 bg-white/80 dark:bg-[#1E2025]/90 backdrop-blur-xl border-l border-t border-white/60 dark:border-white/15',
  },
  profile: {
    TitleIcon: User,
    titleZh: '個人主頁',
    titleEn: 'Profile',
    bullets: [
      {
        Icon: Star,
        zh: '點擊「信任指數」或「星等」查看歷史評價明細',
        en: 'Tap Trust Score or Star Rating to view review history',
      },
      {
        Icon: ClipboardList,
        zh: '所有發布與接單紀錄統一收整於「我的任務管理」',
        en: 'All posted & claimed orders are organized in My Tasks',
      },
      {
        Icon: MessageCircle,
        zh: '遇到問題可隨時透過「意見回饋」聯繫 AI 客服與管理員',
        en: 'Reach the AI assistant or admins anytime via Feedback',
      },
    ],
    containerPositionClass: 'items-start justify-center pt-44 sm:pt-48 px-4',
  },
  lobbyFolders: {
    TitleIcon: Folder,
    titleZh: '探索任務大廳',
    titleEn: 'Explore Tasks',
    bullets: [
      {
        Icon: Folder,
        zh: '點選分類資料夾：點擊任一任務類型資料夾，快速篩選感興趣的校園互助需求。',
        en: 'Tap any category folder to browse matching campus tasks',
      },
      {
        Icon: Hand,
        zh: '長按拖曳自訂順序：長按任一資料夾並拖曳移動，將最常用的任務類型排到最前面。',
        en: 'Long-press and drag folders to reorder your favorite categories',
      },
    ],
    containerPositionClass: 'items-center justify-center px-4',
  },
  categoryList: {
    TitleIcon: ArrowUpDown,
    titleZh: '瀏覽與篩選任務',
    titleEn: 'Browse & Sort Tasks',
    bullets: [
      {
        Icon: ArrowUpDown,
        zh: '一般列表排序：在一般列表模式下，可自由切換「最新發佈」或「由近到遠」排序任務。',
        en: 'Switch between Newest or Nearest sorting in standard list view',
      },
      {
        Icon: Clock,
        zh: '切換時間軸動態模式：點擊右上角視圖切換按鈕，可切換至「時間軸模式」掌握任務截止時序（在時間軸模式下可再點回列表模式）。',
        en: 'Tap the top-right toggle to switch between Standard List and Deadline Timeline view',
      },
      {
        Icon: Bookmark,
        zh: '收藏任務自動置頂：點擊任務卡片右上角書籤圖標，即可收藏並將該任務自動置頂於列表最上方。',
        en: 'Tap the bookmark icon on any card to pin favorite tasks to the top',
      },
    ],
    containerPositionClass: 'items-center justify-center px-4',
  },
};

export const ContextualFeatureTip: React.FC<ContextualFeatureTipProps> = ({
  tipKey,
  lang,
  onDismiss,
}) => {
  useEffect(() => {
    if (!tipKey) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss(tipKey);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [tipKey, onDismiss]);

  const copy = tipKey ? TIP_CONTENT[tipKey] : null;
  const title = copy ? (lang === 'zh' ? copy.titleZh : copy.titleEn) : '';
  const buttonLabel = lang === 'zh' ? '我知道了' : 'Got it';
  const TitleIcon = copy?.TitleIcon;

  return (
    <AnimatePresence>
      {tipKey && copy && (
        <motion.div
          key={tipKey}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => onDismiss(tipKey)}
          className={`fixed inset-0 z-[1200] flex ${copy.containerPositionClass} ${GLASS_MODAL_BACKDROP}`}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            transition={SPRING_PHYSICS}
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-xs sm:max-w-sm text-slate-900 dark:text-neutral-50 rounded-3xl p-5 space-y-4 overflow-visible ${BRIGHT_MODAL_CARD} ${IRIDESCENT_MODAL_FRAME}`}
          >
            {copy.pointerClass && <span aria-hidden="true" className={copy.pointerClass} />}

            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-neutral-50 tracking-tight text-balance flex items-center gap-2">
                {TitleIcon && <TitleIcon className="w-4 h-4 text-slate-800 dark:text-neutral-100 shrink-0" />}
                <span>{title}</span>
              </h3>

              <ul className="space-y-2.5">
                {copy.bullets.map((item, idx) => {
                  const BulletIcon = item.Icon;
                  return (
                    <li
                      key={idx}
                      className="flex items-start gap-2.5 text-[12.5px] text-slate-700 dark:text-neutral-200 leading-snug"
                    >
                      <span
                        aria-hidden="true"
                        className="shrink-0 w-5 h-5 rounded-md bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/15 flex items-center justify-center mt-0.5"
                      >
                        <BulletIcon className="w-3.5 h-3.5 text-slate-700 dark:text-neutral-200" />
                      </span>
                      <span className="flex-1">{lang === 'zh' ? item.zh : item.en}</span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              transition={TACTILE_SPRING}
              onClick={() => {
                triggerHaptic('light');
                onDismiss(tipKey);
              }}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-full text-sm font-semibold transition-colors cursor-pointer ${HIGH_CONTRAST_BUTTON}`}
            >
              {buttonLabel}
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
