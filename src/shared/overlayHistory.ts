export const OVERLAY_DEPTH_KEY = '__sakuraOverlayDepth';

export interface HistoryPort {
  getState: () => unknown;
  pushState: (state: unknown) => void;
  replaceState?: (state: unknown) => void;
  go: (delta: number) => void;
  scheduleMicrotask?: (fn: () => void) => void;
}

export function getOverlayDepth(state: unknown): number {
  if (!state || typeof state !== 'object') return 0;
  const raw = (state as Record<string, unknown>)[OVERLAY_DEPTH_KEY];
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0) return 0;
  return Math.floor(raw);
}

export function createOverlayBackController(port: HistoryPort) {
  const stack: Array<{ id: number; onClose: () => void }> = [];
  let nextId = 0;
  let syncScheduled = false;
  const schedule = port.scheduleMicrotask ?? ((fn: () => void) => queueMicrotask(fn));

  const scheduleHistorySync = () => {
    if (syncScheduled) return;
    syncScheduled = true;
    schedule(() => {
      syncScheduled = false;
      const currentDepth = getOverlayDepth(port.getState());
      const excess = currentDepth - stack.length;
      if (excess > 0) {
        try {
          port.go(-excess);
        } catch {
          // ignore restricted history environments
        }
      }
    });
  };

  return {
    resetStaleDepth(): void {
      if (stack.length > 0) return;
      const currentState = port.getState();
      if (getOverlayDepth(currentState) <= 0 || !port.replaceState) return;
      const baseState =
        currentState && typeof currentState === 'object'
          ? (currentState as Record<string, unknown>)
          : {};
      try {
        port.replaceState({
          ...baseState,
          [OVERLAY_DEPTH_KEY]: 0
        });
      } catch {
        // ignore restricted history environments
      }
    },

    register(onClose: () => void): () => void {
      const id = ++nextId;
      stack.push({ id, onClose });

      const currentState = port.getState();
      const currentDepth = getOverlayDepth(currentState);
      if (currentDepth < stack.length) {
        const baseState =
          currentState && typeof currentState === 'object'
            ? (currentState as Record<string, unknown>)
            : {};
        try {
          port.pushState({
            ...baseState,
            [OVERLAY_DEPTH_KEY]: stack.length
          });
        } catch {
          // ignore restricted history environments
        }
      }

      return () => {
        const idx = stack.findIndex((entry) => entry.id === id);
        if (idx === -1) return;
        stack.splice(idx, 1);
        scheduleHistorySync();
      };
    },

    handlePopState(state: unknown): void {
      const targetDepth = getOverlayDepth(state);
      while (stack.length > targetDepth) {
        const top = stack.pop();
        top?.onClose();
      }
    },

    getStackDepth(): number {
      return stack.length;
    }
  };
}
