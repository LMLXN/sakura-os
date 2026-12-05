import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createOverlayBackController, getOverlayDepth } from './overlayHistory.ts';

function createFakeHistory() {
  const entries: unknown[] = [null];
  let index = 0;
  const microtasks: Array<() => void> = [];
  const popListeners: Array<(state: unknown) => void> = [];

  const controller = createOverlayBackController({
    getState: () => entries[index],
    pushState: (state) => {
      entries.splice(index + 1);
      entries.push(state);
      index = entries.length - 1;
    },
    go: (delta) => {
      const next = Math.max(0, Math.min(entries.length - 1, index + delta));
      if (next !== index) {
        index = next;
        for (const fn of popListeners) fn(entries[index]);
      }
    },
    scheduleMicrotask: (fn) => microtasks.push(fn)
  });

  popListeners.push((s) => controller.handlePopState(s));

  return {
    controller,
    flushMicrotasks() {
      while (microtasks.length > 0) {
        const fn = microtasks.shift()!;
        fn();
      }
    },
    pressSystemBack(): boolean {
      if (index <= 0) return false;
      index -= 1;
      controller.handlePopState(entries[index]);
      return true;
    },
    getIndex: () => index,
    getState: () => entries[index]
  };
}

describe('overlayHistory Android/browser Back navigation stack', () => {
  it('closes Lightbox first, then Sheet, then allows app minimize', () => {
    const fake = createFakeHistory();
    const closed: string[] = [];

    const unregSheet = fake.controller.register(() => {
      closed.push('sheet');
      unregSheet();
    });
    const unregLightbox = fake.controller.register(() => {
      closed.push('lightbox');
      unregLightbox();
    });

    assert.equal(getOverlayDepth(fake.getState()), 2);
    assert.equal(fake.pressSystemBack(), true);
    assert.deepEqual(closed, ['lightbox']);
    assert.equal(fake.controller.getStackDepth(), 1);
    assert.equal(getOverlayDepth(fake.getState()), 1);

    assert.equal(fake.pressSystemBack(), true);
    assert.deepEqual(closed, ['lightbox', 'sheet']);
    assert.equal(fake.controller.getStackDepth(), 0);
    assert.equal(getOverlayDepth(fake.getState()), 0);

    // Next back has no history entry left -> native WebView minimizes app cleanly
    assert.equal(fake.pressSystemBack(), false);
  });

  it('pops synthetic history cleanly when closed via close button without triggering lower overlay close', () => {
    const fake = createFakeHistory();
    const closed: string[] = [];

    const unregSheet = fake.controller.register(() => closed.push('sheet'));
    const unregLightbox = fake.controller.register(() => closed.push('lightbox'));

    // User taps X button on Lightbox (programmatic unmount)
    unregLightbox();
    fake.flushMicrotasks();

    assert.deepEqual(closed, []);
    assert.equal(fake.controller.getStackDepth(), 1);
    assert.equal(getOverlayDepth(fake.getState()), 1);

    // Next system back immediately closes Sheet on the very first press
    assert.equal(fake.pressSystemBack(), true);
    assert.deepEqual(closed, ['sheet']);
    unregSheet();
    fake.flushMicrotasks();
    assert.equal(fake.getIndex(), 0);
  });

  it('stays stable under React StrictMode synchronous unmount+remount', () => {
    const fake = createFakeHistory();
    const closed: string[] = [];

    const unreg1 = fake.controller.register(() => closed.push('first'));
    unreg1();
    const unreg2 = fake.controller.register(() => closed.push('second'));
    fake.flushMicrotasks();

    assert.equal(fake.getIndex(), 1);
    assert.equal(getOverlayDepth(fake.getState()), 1);
    assert.deepEqual(closed, []);

    assert.equal(fake.pressSystemBack(), true);
    assert.deepEqual(closed, ['second']);
    unreg2();
  });

  it('coalesces simultaneous closes (e.g. 401 session expiry) into a single history step back', () => {
    const fake = createFakeHistory();
    const unregSheet = fake.controller.register(() => {});
    const unregLightbox = fake.controller.register(() => {});

    assert.equal(fake.getIndex(), 2);
    unregLightbox();
    unregSheet();
    fake.flushMicrotasks();

    assert.equal(fake.controller.getStackDepth(), 0);
    assert.equal(fake.getIndex(), 0);
  });

  it('handles pushState throwing gracefully without leaving stale state', () => {
    const microtasks: Array<() => void> = [];
    let goCalled = 0;
    const ctrl = createOverlayBackController({
      getState: () => null,
      pushState: () => {
        throw new Error('blocked');
      },
      go: () => {
        goCalled += 1;
      },
      scheduleMicrotask: (fn) => microtasks.push(fn)
    });

    const unreg = ctrl.register(() => {});
    assert.equal(ctrl.getStackDepth(), 1);
    unreg();
    while (microtasks.length > 0) microtasks.shift()!();
    assert.equal(ctrl.getStackDepth(), 0);
    assert.equal(goCalled, 0);
  });

  it('clears stale overlay depth left behind by a browser page reload', () => {
    let state: unknown = { __sakuraOverlayDepth: 2, preserved: 'ok' };
    let pushCount = 0;
    const ctrl = createOverlayBackController({
      getState: () => state,
      pushState: (next) => {
        pushCount += 1;
        state = next;
      },
      replaceState: (next) => {
        state = next;
      },
      go: () => {}
    });

    ctrl.resetStaleDepth();
    assert.equal(getOverlayDepth(state), 0);
    assert.equal((state as Record<string, unknown>).preserved, 'ok');

    const unreg = ctrl.register(() => {});
    assert.equal(pushCount, 1);
    assert.equal(getOverlayDepth(state), 1);
    unreg();
  });
});
