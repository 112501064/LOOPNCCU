export type CampusZone = 'downhill' | 'uphill' | 'dorms' | 'off_campus';

export type Language = 'zh' | 'en';

export type BiologicalSex = 'female' | 'male';

export type SexRestriction = 'none' | 'female' | 'male';

export interface CampusLocation {
  id: string;
  name: string;
  nameEn: string;
  zone: CampusZone;
  coordinates: { lat: number; lng: number };
  elevation: number; // in meters
  isFemaleDorm?: boolean;
}

export type PostCategory =
  | 'leftovers'   // 即時剩食
  | 'emergency'   // 緊急求救
  | 'lost_found'  // 失物招領
  | 'traffic'     // 交通共乘
  | 'marketplace' // 二手用品
  | 'rental'      // 租房轉租 (legacy)
  | 'tutor'       // 家教伴讀
  | 'skill'       // 技能教學 (legacy)
  | 'group_buy'   // 揪團
  | 'online_survey' // 線上互助／填問卷
  | 'other';      // 其他任務

export type EmergencySubcategory =
  | 'sanitary_pad'    // 衛生棉救援
  | 'needlework'      // 針線包借用
  | 'emergency_print' // 緊急列印救援
  | 'textbook_urgent' // 課本急借
  | 'sports_gear'     // 體育用品
  | 'mask_medical';   // 口罩救援

export type PostStatus =
  | 'draft'
  | 'open'
  | 'pending_accept'     // 接單申請中（待發布者審核）
  | 'in_progress'        // 進行中 & 1-on-1 聊天室開啟
  | 'pending_completion' // 一方確認結案
  | 'completed'          // 雙方確認結案
  | 'disputed'           // 申訴凍結中
  | 'cancelled'
  | 'closed'             // 名額歸零（已額滿）
  | 'expired'            // 已過期（可一鍵重新上架）
  | 'refunded';

export type PaymentMethod =
  | 'cash_meetup'  // 面交現金
  | 'pre_transfer' // 事前轉帳（街口支付 / 台灣 Pay / Line Pay）
  | 'jko_pay'      // 街口支付 (JKOPAY)
  | 'taiwan_pay'   // 台灣 Pay
  | 'line_pay'     // Line Pay
  | 'credit_card'  // 信用卡 / 學生金融卡
  | 'campus_points'// 平台點數
  | 'free_aid';    // 免費 / 純互助

export type PaymentDirection = 'creator_pays' | 'accepter_pays' | 'free';

export type MutualDirection = 'seeking_help' | 'offering_help';

export type TimeOption =
  | '15m'
  | '30m'
  | '1h'
  | '2h'
  | 'tonight'
  | 'tomorrow'
  | 'custom_time'
  | 'flexible';

export type ThemePreference = 'system' | 'light' | 'dark';

export type TipKey = 'map' | 'post' | 'chatRoom' | 'profile' | 'lobbyFolders' | 'categoryList';

export interface SeenTipsMap {
  map: boolean;
  post: boolean;
  chatRoom: boolean;
  profile: boolean;
}

export interface UserProfile {
  id: string;
  studentId: string;
  nccuEmail: string;
  name: string;
  nickname: string;
  realName: string;
  nameEn: string;
  biologicalSex?: BiologicalSex;
  isProfileSetup?: boolean;
  gender?: 'female' | 'male' | 'undisclosed' | 'other';
  avatar: string;
  department: string;
  departmentEn: string;
  year: string;
  majorGrade?: string;
  doubleMajors?: string[];
  minors?: string[];
  programs?: string[];
  dormLocation: string;
  dormLocationEn: string;
  zone: CampusZone;
  bio?: string;
  currentCoordinates: { lat: number; lng: number };
  isVerifiedStudent: boolean;
  trustScore: number;
  helpCount: number;
  completedTasks: number;
  disputeCount: number;
  maliciousReportCount?: number;
  moderationPenaltyPoints?: number;
  reportSuspendedUntil?: number;
  hasScooter: boolean;
  canTutorSubjects: string[];
  subscribedTags: string[];
  seenTips?: SeenTipsMap;
  autoCalendarSync?: boolean;
  bookmarkedTaskIds?: string[];
  blockedUsers?: string[];
  walletBalance: number;
  boundPaymentGateways: string[];
}

export interface UserBlockItem {
  id: string;
  blockerUid: string;
  blockedUid: string;
  blockedName?: string;
  createdAtMs?: number;
}

export interface LowScoreUserSummary {
  uid: string;
  nickname: string;
  realName?: string;
  nccuEmail: string;
  trustScore: number;
  violationCount: number;
  department?: string;
}

export interface PublicProfileItem {
  uid: string;
  nickname: string;
  avatar?: string;
  biologicalSex?: BiologicalSex;
  department: string;
  year: string;
  majorGrade?: string;
  doubleMajors?: string[];
  minors?: string[];
  programs?: string[];
  dormLocation?: string;
  zone?: CampusZone;
  bio?: string;
  canTutorSubjects?: string[];
  subscribedTags?: string[];
  trustScore: number;
  helpCount: number;
}

export interface RatingStats {
  avgRating: number | null;
  count: number;
}

export interface PostItem {
  id: string;
  creatorId: string;
  creatorName: string;
  creatorRealName?: string;
  creatorGender?: 'female' | 'male' | 'undisclosed' | 'other';
  creatorTrustScore: number;
  isCreatorAnonymous?: boolean;
  creatorAnonAlias?: string;
  isFemaleDormOnly?: boolean;
  sexRestriction?: SexRestriction;

  category: PostCategory;
  subcategory?: EmergencySubcategory;
  mutualDirection?: MutualDirection;
  tutorThreshold?: string;
  title: string;
  titleEn?: string;
  description: string;
  descriptionEn?: string;
  tags: string[];

  rewardAmount: number; // NTD (0 for free)
  isNegotiable?: boolean;
  paymentMethod: PaymentMethod;
  paymentDirection?: PaymentDirection;
  paymentNote?: string;
  payerRole?: 'creator' | 'fulfiller';
  payerMarkedPaid?: boolean;
  payeeConfirmedReceived?: boolean;
  escrowDeposit: number;

  // Multi-quota system (parent task quantity vs remainingQuantity)
  totalQuota?: number;
  remainingQuota?: number;
  claimedByUserIds?: string[];

  timeOption: TimeOption;
  remainingMinutes?: number;
  timeRemainingText?: string;

  status: PostStatus;
  imageUrl?: string;
  isOnline?: boolean;
  locationName: string;
  locationNameEn?: string;
  locationCoordinates: { lat: number; lng: number };
  meetingCoordinates?: { lat: number; lng: number };
  locationZone: CampusZone;

  femaleOnlyRecommended?: boolean;
  minTrustScoreRequired: number;

  applicantId?: string;
  applicantName?: string;
  applicantAvatar?: string;
  applicantTrustScore?: number;

  fulfillerId?: string;
  fulfillerName?: string;
  isFulfillerAnonymous?: boolean;
  fulfillerAnonAlias?: string;

  creatorConfirmedCompleted?: boolean;
  fulfillerConfirmedCompleted?: boolean;
  identityRevealStatus?:
    | 'none'
    | 'requested_by_creator'
    | 'requested_by_fulfiller'
    | 'mutual_revealed';

  createdAt: string;
  expiresAt: string;
  createdAtMs?: number;
  expireAtMs?: number;
  completedAt?: string;
  refundedAt?: string;
}

export interface ChatMessage {
  id: string;
  taskId: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  isAnonymous?: boolean;
  content: string;
  translatedContent?: string;
  timestamp: string;
  type: 'text' | 'image' | 'system' | 'identity_reveal_request';
}

export type DisputeCategory =
  | 'no_show'          // 放鳥未到
  | 'money_dispute'    // 金錢糾紛
  | 'harassment'       // 騷擾不當言論
  | 'impersonation'    // 假冒身分
  | 'malicious_cancel'   // 信用瑕疵 / 惡意棄單
  | 'fraud'              // 詐騙 / 不實商品
  | 'sex_change_request' // 生理性別異動申請
  | 'dangerous_items'
  | 'verbal_abuse'
  | 'sex_restriction_violation'
  | 'spam'
  | 'ai_moderation_appeal'
  | 'other';             // 其他

export type ReportStatus =
  | 'pending'
  | 'pending_review'
  | 'submitted'
  | 'frozen_escrow'
  | 'confirmed_violation'
  | 'dismissed'
  | 'malicious_report';

export interface ReportItem {
  id: string;
  orderId?: string;
  taskId: string;
  taskTitle?: string;
  reporterId: string;
  reporterEmail?: string;
  reporterName?: string;
  reportedUserId?: string;
  reportedUserName?: string;
  reasonCategory: DisputeCategory;
  description: string;
  evidenceUrl?: string;
  status: ReportStatus;
  aiSummary?: string;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAtMs?: number;
  createdAt: string;
  createdAtMs?: number;
}

export interface EscrowTransaction {
  id: string;
  postId: string;
  postTitle: string;
  payerId: string;
  payerName: string;
  payeeId?: string;
  payeeName?: string;
  amount: number;
  platformFee: number;
  netPayout: number;
  paymentMethod: PaymentMethod;
  gatewayTransactionId: string;
  status: 'held' | 'released' | 'refunded' | 'frozen_dispute';
  createdAt: string;
  updatedAt: string;
  refundReason?: string;
}

export type OrderStatus =
  | 'pending_approval'
  | 'pending_confirm'
  | 'in_progress'
  | 'under_review'
  | 'reported'
  | 'terminated_violation'
  | 'completed'
  | 'disputed'
  | 'cancelled';

export interface OrderItem {
  id: string;
  taskId: string;
  taskCategory?: PostCategory;
  taskTitle: string;
  taskTitleEn?: string;
  taskLocation: string;
  taskLocationEn?: string;
  taskPrice: number;
  paymentMethod: PaymentMethod;
  paymentDirection?: PaymentDirection;
  paymentNote?: string;
  payerRole?: 'creator' | 'fulfiller';
  taskExpireAt?: number;
  isFemaleDormOnly?: boolean;
  sexRestriction?: SexRestriction;
  creatorUid: string;
  creatorName: string;
  creatorRealName?: string;
  creatorEmail?: string;
  creatorAnonymous: boolean;
  creatorAnonAlias?: string;
  accepterUid: string;
  accepterName: string;
  accepterRealName?: string;
  accepterAnonymous: boolean;
  accepterAnonAlias?: string;
  status: OrderStatus;
  preReportStatus?: OrderStatus;
  creatorPaidConfirmed: boolean;
  accepterPaidConfirmed: boolean;
  creatorDoneConfirmed: boolean;
  accepterDoneConfirmed: boolean;
  revealCreator: boolean;
  revealAccepter: boolean;
  completedAtMs?: number;
  disputeReason?: string;
  disputedByUid?: string;
  reportedByUid?: string;
  reportedTargetUid?: string;
  frozenAtMs?: number;
  canNoFaultCancel?: boolean;
  safetyCheckResumed?: boolean;
  noFaultCancelledByUid?: string;
  cancelRequestedByUid?: string;
  cancelRequestedAtMs?: number;
  creatorReportDismissed?: boolean;
  accepterReportDismissed?: boolean;
  lastMessageText?: string;
  lastMessageSenderUid?: string;
  lastMessageAtMs?: number;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export type NotificationType =
  | 'violation_confirmed'
  | 'report_resolved'
  | 'malicious_report_warning'
  | 'system'
  | 'admin_report'
  | 'keyword_match';

export type NotificationCategoryTab = 'sent' | 'received' | 'system';

export type NotificationSubCategory =
  | 'applications'
  | 'reports_feedback'
  | 'new_applications'
  | 'application_results'
  | 'credit_score'
  | 'reviews_tasks';

export interface NotificationItem {
  id: string;
  recipientUid: string;
  type: NotificationType;
  categoryTab?: NotificationCategoryTab;
  subCategory?: NotificationSubCategory;
  title: string;
  message: string;
  orderId?: string;
  taskId?: string;
  reportId?: string;
  eventId?: string;
  pushedAt?: number;
  read: boolean;
  createdAtMs?: number;
}

export interface OrderMessage {
  id: string;
  text: string;
  imageUrl?: string;
  senderUid: string;
  senderName: string;
  createdAtMs?: number;
  timestampText?: string;
}

export interface ReviewItem {
  id: string;
  orderId: string;
  taskId: string;
  taskTitle?: string;
  taskCategory: PostCategory;
  paymentDirection?: PaymentDirection;
  reviewerUid: string;
  reviewerName: string;
  revieweeUid: string;
  rating: number;
  tags: string[];
  comment: string;
  photoUrl?: string;
  scoreDelta: number;
  createdAtMs?: number;
}

export type FeedbackCategory =
  | 'bug_report'
  | 'sex_change'
  | 'suggestion'
  | 'appeal'
  | 'review_appeal';

export type FeedbackStatus = 'pending' | 'in_progress' | 'resolved';

export interface FeedbackItem {
  id: string;
  uid: string;
  email: string;
  nickname: string;
  category: FeedbackCategory;
  content: string;
  penaltyPoints?: number;
  appealRestored?: boolean;
  reviewId?: string;
  orderId?: string;
  reportId?: string;
  penaltyEventId?: string;
  evidenceUrl?: string;
  status: FeedbackStatus;
  adminReply?: string;
  reviewedBy?: string;
  reviewedAtMs?: number;
  createdAt?: string;
  createdAtMs?: number;
  updatedAtMs?: number;
}

export interface ModerationPenaltyItem {
  id: string;
  uid: string;
  reason: string;
  contextLabel: string;
  points: number;
  appealed: boolean;
  appealFeedbackId?: string;
  restored: boolean;
  createdAtMs: number;
  updatedAtMs?: number;
}


