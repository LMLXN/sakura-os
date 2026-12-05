export interface ModalHistoryAdapter {
  pushState: (state: unknown) => void;
  back: () => void;
}

export interface ModalHistoryController {
  syncModalOpen: (isOpen: boolean) => void;
  handlePopState: () => boolean;
  isEntryPushed: () => boolean;
}

/**
 * 统一管理应用弹窗与浏览器/Android WebView 返回栈的轻量状态机：
 * - 打开弹窗时仅压入一条历史记录，弹窗内切换应用不重复压栈
 * - 点击页面关闭（× / 遮罩 / Esc）时立即关闭 UI 并清理历史记录，不触发二次关闭
 * - 点击系统返回键触发 popstate 时关闭弹窗并放行下一次返回（回到桌面）
 */
export function createModalHistoryController(
  adapter: ModalHistoryAdapter,
  statePayload: Record<string, unknown> = { __sakuraModal: true }
): ModalHistoryController {
  let entryPushed = false;

  return {
    syncModalOpen(isOpen: boolean) {
      if (isOpen) {
        if (!entryPushed) {
          entryPushed = true;
          try {
            adapter.pushState(statePayload);
          } catch {
            entryPushed = false;
          }
        }
        return;
      }

      if (entryPushed) {
        entryPushed = false;
        try {
          adapter.back();
        } catch {
          // ignore history errors
        }
      }
    },

    handlePopState(): boolean {
      if (!entryPushed) return false;
      entryPushed = false;
      return true;
    },

    isEntryPushed(): boolean {
      return entryPushed;
    }
  };
}
