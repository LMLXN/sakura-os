import {
  resolveUserNicknameProfile,
  type UserNicknamesConfig
} from '../shared/userNickname';

export type UserId = 'A' | 'B';

export type { UserNicknamesConfig };

export type MediaVisibility = 'shared' | 'private';

export interface AuthUser {
  id: UserId;
  name: string;
  defaultName: string;
  hasCustomNickname: boolean;
  email: string;
  initial: string;
  badge: string;
  avatarBg: string;
  avatarUrl?: string | null;
  sessionExp?: number;
}

export interface UserAvatarEntry {
  key: string;
  mimeType: string;
  updatedAt: number;
}

export type UserAvatarsConfig = Partial<Record<UserId, UserAvatarEntry>>;

export interface AnniversaryConfig {
  startDateTime: string;
  nextTitle: string;
  nextDate: string;
}

export interface BucketCategoryItem {
  id: string;
  name: string;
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

export type PushChannel = 'pushplus' | 'wecom';

export type PushEventType = 'whisper' | 'mood' | 'journal' | 'gallery' | 'bucket';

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

export interface Env {
  LOCAL_PREVIEW?: '1';
  ASSETS: Fetcher;
  DB: D1Database;
  MEDIA_BUCKET: R2Bucket;

  USER_A_EMAIL: string;
  USER_A_NAME: string;
  USER_B_EMAIL: string;
  USER_B_NAME: string;

  R2_ACCOUNT_ID: string;
  R2_BUCKET_NAME: string;
  R2_LIMIT_GB: string;
  SITE_URL: string;

  // Secrets (wrangler secret put)
  SESSION_SECRET?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  PUSHPLUS_TOKEN_A?: string;
  PUSHPLUS_TOKEN_B?: string;
  PUSHPLUS_TOPIC?: string;
  WECOM_WEBHOOK_URL?: string;
  NTFY_SERVER?: string;
  NTFY_TOKEN?: string;
  NTFY_TOPIC_A?: string;
  NTFY_TOPIC_B?: string;
  FCM_SERVICE_ACCOUNT_JSON?: string;
}

export interface AppVariables {
  user: AuthUser;
  isDevMock: boolean;
}

export type AppEnv = {
  Bindings: Env;
  Variables: AppVariables;
};

export interface UserProfileOverrides {
  sessionExp?: number;
  avatarUrl?: string | null;
  nicknames?: UserNicknamesConfig;
}

export function buildUserProfile(
  env: Env,
  id: UserId,
  overrides: UserProfileOverrides = {}
): AuthUser {
  const envName = id === 'A' ? env.USER_A_NAME : env.USER_B_NAME;
  const { name, defaultName, hasCustomNickname } = resolveUserNicknameProfile(
    id,
    overrides.nicknames ?? {},
    envName
  );

  if (id === 'A') {
    return {
      id: 'A',
      name,
      defaultName,
      hasCustomNickname,
      email: (env.USER_A_EMAIL || 'tao@ourspace.cc').toLowerCase(),
      initial: '🐰',
      badge: '🐰',
      avatarBg: 'from-rose-400 to-pink-500',
      avatarUrl: overrides.avatarUrl ?? null,
      sessionExp: overrides.sessionExp
    };
  }
  return {
    id: 'B',
    name,
    defaultName,
    hasCustomNickname,
    email: (env.USER_B_EMAIL || 'you@ourspace.cc').toLowerCase(),
    initial: '🐶',
    badge: '🐶',
    avatarBg: 'from-fuchsia-400 to-rose-400',
    avatarUrl: overrides.avatarUrl ?? null,
    sessionExp: overrides.sessionExp
  };
}
