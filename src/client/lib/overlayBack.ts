import { createOverlayBackController } from '../../shared/overlayHistory';

let installed = false;
let bodyScrollLockCount = 0;
let savedBodyOverflow = '';

/**
 * 引用计数锁定底层页面滚动，避免多层弹层（Sheet + Lightbox）无序关闭时把 body.overflow 锁死在 hidden
 */
export function lockBodyScroll(): () => void {
  if (typeof document === 'undefined') return () => {};
  if (bodyScrollLockCount === 0) {
    savedBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
  }
  bodyScrollLockCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
    if (bodyScrollLockCount === 0) {
      document.body.style.overflow = savedBodyOverflow;
    }
  };
}

const controller = createOverlayBackController({
  getState: () => (typeof window !== 'undefined' ? window.history.state : null),
  pushState: (state) => {
    if (typeof window === 'undefined') return;
    try {
      window.history.pushState(state, '');
    } catch {
      // ignore restricted history environments
    }
  },
  replaceState: (state) => {
    if (typeof window === 'undefined') return;
    try {
      window.history.replaceState(state, '');
    } catch {
      // ignore restricted history environments
    }
  },
  go: (delta) => {
    if (typeof window === 'undefined') return;
    try {
      window.history.go(delta);
    } catch {
      // ignore restricted history environments
    }
  }
});

function ensurePopStateListener(): void {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  controller.resetStaleDepth();
  window.addEventListener('popstate', (event) => {
    controller.handlePopState(event.state);
  });
}

/**
 * 为弹窗 / 全屏大图登记一次返回栈条目，使 Android WebView 返回键与浏览器后退优先关闭当前浮层而非直接退出/最小化应用
 */
export function registerOverlayBack(onClose: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  ensurePopStateListener();
  return controller.register(onClose);
}
