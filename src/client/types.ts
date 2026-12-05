export type UserId = 'A' | 'B';

export type MediaVisibility = 'shared' | 'private';

export interface UserProfile {
  id: UserId;
  name: string;
  defaultName?: string;
  hasCustomNickname?: boolean;
  email: string;
  initial: string;
  badge: string;
  avatarBg: string;
  avatarUrl?: string | null;
  sessionExp?: number;
}

export interface AnniversaryConfig {
  startDateTime: string;
  nextTitle: string;
  nextDate: string;
}

export interface MoodEntry {
  emoji: string;
  label: string;
  updatedAt: number;
}

export interface MoodPresetItem {
  id: string;
  emoji: string;
  label: string;
}

export interface HeaderSloganItem {
  id: string;
  text: string;
  author?: UserId;
}

export type PolaroidPreviewItem = GalleryItem;

export interface WhisperItem {
  id: string;
  author: UserId;
  content: string;
  sealed: boolean;
  opened: boolean;
  openedAt: number | null;
  receivedBy: UserId[];
  createdAt: number;
}

export interface FoodItem {
  id: string;
  name: string;
  createdBy: UserId;
  createdAt: number;
}

export interface R2UsageSummary {
  thumbBytes: number;
  originalPhotoBytes: number;
  videoBytes: number;
  limitGb: number;
}

export type PushChannel = 'pushplus' | 'wecom';

export interface PushPrefs {
  whisper: boolean;
  mood: boolean;
  journal: boolean;
  gallery: boolean;
  bucket: boolean;
}

export interface PushConfig {
  channel: PushChannel;
  wechatEnabled: boolean;
  fcmEnabled: boolean;
  ntfyEnabled: boolean;
  prefs: PushPrefs;
}

export interface MomentsReadWatermark {
  lastSeenAt: number;
  seenIdsAtTimestamp: string[];
}

export interface BootstrapPayload {
  user: UserProfile;
  partner: UserProfile;
  users: Record<UserId, UserProfile>;
  isDevMock: boolean;
  siteUrl: string;
  r2BucketName: string;
  anniversary: AnniversaryConfig;
  headerSlogans?: HeaderSloganItem[];
  moods: Record<UserId, MoodEntry>;
  moodPresets: MoodPresetItem[];
  whispers: WhisperItem[];
  whispersTotal: number;
  foods: FoodItem[];
  r2Usage: R2UsageSummary;
  pushConfig: PushConfig;
  momentsCount: number;
  momentsUnreadCount: number;
  momentsReadWatermark: MomentsReadWatermark | null;
  galleryCount: number;
  timelineCount: number;
  bucketTotal: number;
  bucketDone: number;
  recentPolaroids: PolaroidPreviewItem[];
}

export interface MediaAttachment {
  id: string;
  mediaType: 'photo' | 'video';
  title: string;
  thumbUrl: string;
  originalUrl: string;
  thumbSizeBytes: number;
  originalSizeBytes: number;
  mimeType: string;
}

export interface MomentComment {
  id: string;
  author: UserId;
  content: string;
  createdAt: number;
}

export interface MomentItem {
  id: string;
  author: UserId;
  content: string;
  location: string;
  media: MediaAttachment[];
  likes: UserId[];
  comments: MomentComment[];
  createdAt: number;
}

export interface GalleryItem {
  id: string;
  author: UserId;
  mediaType: 'photo' | 'video';
  title: string;
  location: string;
  takenDate: string;
  thumbUrl: string | null;
  originalUrl: string;
  downloadUrl: string;
  thumbSizeBytes: number;
  originalSizeBytes: number;
  mimeType: string;
  durationSec: number | null;
  favorite: boolean;
  showInGallery: boolean;
  visibility: MediaVisibility;
  createdAt: number;
}

export interface TimelineItem {
  id: string;
  author: UserId;
  eventDate: string;
  monthGroup: string;
  title: string;
  description: string;
  tag: string;
  mediaId: string | null;
  createdAt: number;
}

export type BucketCategory = string;

export interface BucketCategoryItem {
  id: string;
  name: string;
}

export interface BucketItem {
  id: string;
  category: BucketCategory;
  title: string;
  done: boolean;
  doneDate: string | null;
  mediaId: string | null;
  createdBy: UserId;
  createdAt: number;
}

export type AppId = 'journal' | 'gallery' | 'timeline' | 'bucket' | 'settings';
