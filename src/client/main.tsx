import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// PWA 新版 Service Worker 激活接管时自动刷新一次，并在冷启动与切回前台时主动绕过 HTTP 缓存检查更新，避免 Android WebView 滞留旧缓存
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    window.location.reload();
  });

  let lastUpdateCheck = 0;
  const checkSwUpdate = (force = false) => {
    const now = Date.now();
    if (!force && now - lastUpdateCheck < 30_000) return;
    lastUpdateCheck = now;
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => reg.update())
      .catch(() => {
        navigator.serviceWorker
          .getRegistration()
          .then((reg) => reg?.update())
          .catch(() => {});
      });
  };

  // 启动即刻触发一次更新探测，无需等待全部图片 load 完成
  checkSwUpdate(true);

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkSwUpdate();
    }
  });
  window.addEventListener('focus', () => checkSwUpdate());
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
