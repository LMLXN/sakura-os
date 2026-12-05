import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createModalHistoryController } from './modalHistory.ts';

describe('createModalHistoryController', () => {
  it('pushes once on open, does not double-push on tab switch, and closes cleanly via popstate', () => {
    const calls: string[] = [];
    const ctrl = createModalHistoryController({
      pushState: () => calls.push('push'),
      back: () => calls.push('back')
    });

    ctrl.syncModalOpen(true);
    ctrl.syncModalOpen(true);
    assert.deepEqual(calls, ['push']);
    assert.equal(ctrl.isEntryPushed(), true);

    // 系统返回键触发 popstate -> 返回 true 通知关闭弹窗，不再调用 back()
    assert.equal(ctrl.handlePopState(), true);
    assert.equal(ctrl.isEntryPushed(), false);
    ctrl.syncModalOpen(false);
    assert.deepEqual(calls, ['push']);

    // 再次返回时无弹窗栈记录 -> 返回 false，交给浏览器/WebView 默认行为
    assert.equal(ctrl.handlePopState(), false);
  });

  it('pops pushed history entry when closed via UI button without double-handling popstate', () => {
    const calls: string[] = [];
    const ctrl = createModalHistoryController({
      pushState: () => calls.push('push'),
      back: () => calls.push('back')
    });

    ctrl.syncModalOpen(true);
    assert.equal(ctrl.isEntryPushed(), true);

    // 点击 × 或遮罩关闭
    ctrl.syncModalOpen(false);
    assert.deepEqual(calls, ['push', 'back']);
    assert.equal(ctrl.isEntryPushed(), false);

    // 随之到达的异步 popstate 应被安全忽略
    assert.equal(ctrl.handlePopState(), false);
  });

  it('handles pushState throwing gracefully without getting stuck', () => {
    const ctrl = createModalHistoryController({
      pushState: () => {
        throw new Error('blocked');
      },
      back: () => {
        throw new Error('should not be called');
      }
    });

    ctrl.syncModalOpen(true);
    assert.equal(ctrl.isEntryPushed(), false);
    ctrl.syncModalOpen(false);
    assert.equal(ctrl.handlePopState(), false);
  });
});
