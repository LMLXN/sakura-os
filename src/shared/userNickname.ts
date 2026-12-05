export type NicknameUserId = 'A' | 'B';

export type UserNicknamesConfig = Partial<Record<NicknameUserId, string>>;

export type NicknameValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

export interface ResolvedNicknameProfile {
  name: string;
  defaultName: string;
  hasCustomNickname: boolean;
}

export const NICKNAME_MIN_LENGTH = 1;
export const NICKNAME_MAX_LENGTH = 20;

export const DEFAULT_USER_NICKNAMES: Record<NicknameUserId, string> = {
  A: '苇苇',
  B: 'LM'
};

// Strip ASCII control characters and zero-width invisible characters while preserving ZWJ inside emoji sequences.
const CONTROL_AND_INVISIBLE_RE = /[\u0000-\u001F\u007F\u200B\u200C\uFEFF]/g;
const VISIBLE_CONTENT_RE = /[^\s\u200D\uFE0E\uFE0F]/;

export function normalizeNicknameInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?|\n|\t/g, ' ')
    .replace(CONTROL_AND_INVISIBLE_RE, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function getNicknameLength(value: string): number {
  return Array.from(value).length;
}

export function validateNickname(raw: unknown): NicknameValidationResult {
  const value = normalizeNicknameInput(raw);
  if (!value || !VISIBLE_CONTENT_RE.test(value)) {
    return { ok: false, error: '昵称不能为空' };
  }

  const length = getNicknameLength(value);
  if (length < NICKNAME_MIN_LENGTH) {
    return { ok: false, error: '昵称不能为空' };
  }
  if (length > NICKNAME_MAX_LENGTH) {
    return { ok: false, error: `昵称最多 ${NICKNAME_MAX_LENGTH} 个字` };
  }

  return { ok: true, value };
}

export function normalizeUserNicknamesConfig(raw: unknown): UserNicknamesConfig {
  if (!raw || typeof raw !== 'object') return {};
  const record = raw as Record<string, unknown>;
  const config: UserNicknamesConfig = {};

  for (const uid of ['A', 'B'] as const) {
    const check = validateNickname(record[uid]);
    if (check.ok) {
      config[uid] = check.value;
    }
  }

  return config;
}

export function resolveDefaultNickname(userId: NicknameUserId, envName?: string): string {
  const check = validateNickname(envName);
  return check.ok ? check.value : DEFAULT_USER_NICKNAMES[userId];
}

export function resolveUserNicknameProfile(
  userId: NicknameUserId,
  config: UserNicknamesConfig,
  envName?: string
): ResolvedNicknameProfile {
  const defaultName = resolveDefaultNickname(userId, envName);
  const customCheck = validateNickname(config[userId]);
  if (customCheck.ok && customCheck.value !== defaultName) {
    return {
      name: customCheck.value,
      defaultName,
      hasCustomNickname: true
    };
  }

  return {
    name: defaultName,
    defaultName,
    hasCustomNickname: false
  };
}

export function mergeUserNicknameUpdate(
  current: UserNicknamesConfig,
  actorId: NicknameUserId,
  nextNickname: string | null,
  defaultName?: string
): UserNicknamesConfig {
  const next = normalizeUserNicknamesConfig(current);

  if (nextNickname === null) {
    delete next[actorId];
    return next;
  }

  const check = validateNickname(nextNickname);
  if (!check.ok) {
    throw new Error(check.error);
  }

  const normalizedDefault = defaultName !== undefined ? normalizeNicknameInput(defaultName) : '';
  if (normalizedDefault && check.value === normalizedDefault) {
    delete next[actorId];
  } else {
    next[actorId] = check.value;
  }

  return next;
}
