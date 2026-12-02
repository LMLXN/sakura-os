import { apiFetch } from './api';

export interface SakuraNativeBridge {
  isNativeApp(): boolean;
  getAppVersion(): string;
  getDeviceName(): string;
  getFcmToken(): string;
  isFirebaseConfigured(): boolean;
  syncKeepAliveConfig(configJson: string): void;
  isKeepAliveEnabled(): boolean;
  setKeepAliveEnabled(enabled: boolean): void;
  isKeepAliveConnected(): boolean;
  isIgnoringBatteryOptimizations(): boolean;
  requestIgnoreBatteryOptimizations(): void;
  openAppSettings(): void;
  setStatusBarDark(isDark: boolean): void;
  getSafeAreaInsetsJson?(): string;
}

export interface NativePushConfigResponse {
  userId: 'A' | 'B';
  userName: string;
  ntfyServer: string;
  ntfyTopic: string;
  ntfyToken: string;
  hasFcmConfigured: boolean;
  registeredDeviceCount: number;
}

declare global {
  interface Window {
    SakuraNative?: SakuraNativeBridge;
    __SAKURA_ON_FCM_TOKEN__?: (token: string, deviceName?: string) => void;
    __SAKURA_ON_NOTIFICATION_TAP__?: (eventType: string) => void;
  }
}

export function getNativeBridge(): SakuraNativeBridge | null {
  if (typeof window === 'undefined') return null;
  return window.SakuraNative ?? null;
}

export function isNativeAndroidApp(): boolean {
  try {
    return Boolean(getNativeBridge()?.isNativeApp());
  } catch {
    return false;
  }
}

export function syncStatusBarTheme(isDark: boolean): void {
  try {
    getNativeBridge()?.setStatusBarDark(isDark);
  } catch {
    // ignore bridge errors outside native app
  }
}

async function uploadFcmToken(token: string, deviceName?: string): Promise<boolean> {
  const cleaned = token.trim();
  if (cleaned.length < 20) return false;
  try {
    await apiFetch('/api/settings/push/fcm-token', {
      method: 'POST',
      body: JSON.stringify({
        token: cleaned,
        platform: 'android',
        deviceName: deviceName || getNativeBridge()?.getDeviceName() || 'Android'
      })
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * 与原生 Android App 同步推送状态：
 * 1. 自动上报当前设备的 FCM Token 到后端 D1
 * 2. 拉取当前登录用户的专属国内直连保活配置并下发给原生 KeepAliveService
 */
export async function syncNativePushBridge(): Promise<NativePushConfigResponse | null> {
  const bridge = getNativeBridge();
  if (!bridge) return null;

  window.__SAKURA_ON_FCM_TOKEN__ = (token: string, deviceName?: string) => {
    void uploadFcmToken(token, deviceName);
  };

  try {
    const existingToken = bridge.getFcmToken();
    if (existingToken) {
      await uploadFcmToken(existingToken, bridge.getDeviceName());
    }
  } catch {
    // ignore
  }

  try {
    const cfg = await apiFetch<NativePushConfigResponse>('/api/settings/push/native-config');
    bridge.syncKeepAliveConfig(
      JSON.stringify({
        userId: cfg.userId,
        userName: cfg.userName,
        ntfyServer: cfg.ntfyServer,
        ntfyTopic: cfg.ntfyTopic,
        ntfyToken: cfg.ntfyToken
      })
    );
    return cfg;
  } catch {
    return null;
  }
}

export function registerNativeNotificationTapHandler(handler: (eventType: string) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.__SAKURA_ON_NOTIFICATION_TAP__ = handler;
  return () => {
    if (window.__SAKURA_ON_NOTIFICATION_TAP__ === handler) {
      delete window.__SAKURA_ON_NOTIFICATION_TAP__;
    }
  };
}
