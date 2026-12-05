import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_USER_NICKNAMES,
  NICKNAME_MAX_LENGTH,
  getNicknameLength,
  mergeUserNicknameUpdate,
  normalizeNicknameInput,
  normalizeUserNicknamesConfig,
  resolveDefaultNickname,
  resolveUserNicknameProfile,
  validateNickname
} from './userNickname.ts';

test('normalizeNicknameInput trims whitespace, collapses line breaks, and removes invisible control chars', () => {
  assert.equal(normalizeNicknameInput('  小樱\t\n宝  '), '小樱 宝');
  assert.equal(normalizeNicknameInput('\u3000甜甜\u200B\uFEFF\u0007\u3000'), '甜甜');
  assert.equal(normalizeNicknameInput('   '), '');
  assert.equal(normalizeNicknameInput(null), '');
  assert.equal(normalizeNicknameInput(123), '');
});

test('validateNickname enforces non-empty visible content and 1-20 code point range', () => {
  assert.deepEqual(validateNickname(''), { ok: false, error: '昵称不能为空' });
  assert.deepEqual(validateNickname('   \t\n  '), { ok: false, error: '昵称不能为空' });
  assert.deepEqual(validateNickname('\u200B\u200D\uFE0F'), { ok: false, error: '昵称不能为空' });

  assert.deepEqual(validateNickname('A'), { ok: true, value: 'A' });
  assert.deepEqual(validateNickname('小兔 🐰'), { ok: true, value: '小兔 🐰' });

  const exactMax = '樱'.repeat(NICKNAME_MAX_LENGTH);
  assert.deepEqual(validateNickname(`  ${exactMax}  `), { ok: true, value: exactMax });

  const emojiMax = '🐰'.repeat(NICKNAME_MAX_LENGTH);
  assert.equal(getNicknameLength(emojiMax), NICKNAME_MAX_LENGTH);
  assert.deepEqual(validateNickname(emojiMax), { ok: true, value: emojiMax });

  const tooLong = '樱'.repeat(NICKNAME_MAX_LENGTH + 1);
  assert.deepEqual(validateNickname(tooLong), {
    ok: false,
    error: `昵称最多 ${NICKNAME_MAX_LENGTH} 个字`
  });
});

test('normalizeUserNicknamesConfig filters invalid entries while keeping valid user nicknames', () => {
  assert.deepEqual(normalizeUserNicknamesConfig(null), {});
  assert.deepEqual(
    normalizeUserNicknamesConfig({
      A: '  小兔子  ',
      B: '   ',
      C: 'ignored'
    }),
    { A: '小兔子' }
  );
  assert.deepEqual(
    normalizeUserNicknamesConfig({
      A: '超'.repeat(NICKNAME_MAX_LENGTH + 5),
      B: '小狗勾 🐶'
    }),
    { B: '小狗勾 🐶' }
  );
});

test('resolveDefaultNickname and resolveUserNicknameProfile apply graceful fallback and custom detection', () => {
  assert.equal(resolveDefaultNickname('A', ''), DEFAULT_USER_NICKNAMES.A);
  assert.equal(resolveDefaultNickname('B', '   '), DEFAULT_USER_NICKNAMES.B);
  assert.equal(resolveDefaultNickname('A', '  定制默认  '), '定制默认');

  assert.deepEqual(resolveUserNicknameProfile('A', {}, '苇苇'), {
    name: '苇苇',
    defaultName: '苇苇',
    hasCustomNickname: false
  });

  assert.deepEqual(resolveUserNicknameProfile('A', { A: '小草莓', B: '小奶茶' }, '苇苇'), {
    name: '小草莓',
    defaultName: '苇苇',
    hasCustomNickname: true
  });

  // Custom value identical to default is treated as non-custom.
  assert.deepEqual(resolveUserNicknameProfile('B', { B: 'LM' }, 'LM'), {
    name: 'LM',
    defaultName: 'LM',
    hasCustomNickname: false
  });
});

test('mergeUserNicknameUpdate only updates actor entry and preserves partner nickname', () => {
  const initial = { A: '小兔', B: '小狗' };

  const afterAUpdate = mergeUserNicknameUpdate(initial, 'A', '  糯米团子  ', '苇苇');
  assert.deepEqual(afterAUpdate, { A: '糯米团子', B: '小狗' });

  const afterAReset = mergeUserNicknameUpdate(afterAUpdate, 'A', null, '苇苇');
  assert.deepEqual(afterAReset, { B: '小狗' });

  // Saving the exact default name clears the override cleanly while preserving partner.
  const afterBSaveDefault = mergeUserNicknameUpdate(afterAUpdate, 'B', '  LM ', 'LM');
  assert.deepEqual(afterBSaveDefault, { A: '糯米团子' });

  assert.throws(() => mergeUserNicknameUpdate(initial, 'A', '   ', '苇苇'), /昵称不能为空/);
});
