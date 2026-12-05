import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AwsClient } from 'aws4fetch';
import {
  computeBucketedPresignWindow,
  formatAwsDatetimeUtc
} from './presignBucket.ts';

describe('presignBucket', () => {
  it('同一小时内任意时刻生成的签发时间与有效期完全一致，保证浏览器缓存命中', () => {
    const tStart = Date.UTC(2026, 11, 6, 2, 0, 1);
    const tMid = Date.UTC(2026, 11, 6, 2, 34, 22);
    const tEnd = Date.UTC(2026, 11, 6, 2, 59, 59);

    const wStart = computeBucketedPresignWindow(tStart, 7200, 3600);
    const wMid = computeBucketedPresignWindow(tMid, 7200, 3600);
    const wEnd = computeBucketedPresignWindow(tEnd, 7200, 3600);

    assert.deepEqual(wStart, { datetime: '20261206T020000Z', expiresInSec: 10800 });
    assert.deepEqual(wMid, wStart);
    assert.deepEqual(wEnd, wStart);

    // 即使在桶末尾第 59 分 59 秒，剩余有效时间仍严格 >= 7200 秒（2 小时）
    const bucketStartMs = Date.UTC(2026, 11, 6, 2, 0, 0);
    const remainingSec = (bucketStartMs + wEnd.expiresInSec * 1000 - tEnd) / 1000;
    assert.ok(remainingSec >= 7200, `expected >= 7200s remaining, got ${remainingSec}`);
  });

  it('跨小时后平滑切换到下一个整点时间桶', () => {
    const before = computeBucketedPresignWindow(Date.UTC(2026, 11, 6, 2, 59, 59));
    const after = computeBucketedPresignWindow(Date.UTC(2026, 11, 6, 3, 0, 0));

    assert.equal(before.datetime, '20261206T020000Z');
    assert.equal(after.datetime, '20261206T030000Z');
  });

  it('UTC 日期格式遵循 AWS SigV4 YYYYMMDDTHHMMSSZ 规范并受 7 天上限钳制', () => {
    assert.equal(formatAwsDatetimeUtc(Date.UTC(2026, 0, 5, 9, 8, 7)), '20260105T090807Z');
    const clamped = computeBucketedPresignWindow(Date.UTC(2026, 0, 5, 9, 8, 7), 900_000, 3600);
    assert.equal(clamped.expiresInSec, 604_800);
  });

  it('结合 aws4fetch 签发同桶 URL 时逐字节一致且携带 response-cache-control', async () => {
    const client = new AwsClient({
      accessKeyId: 'TEST_ACCESS_KEY',
      secretAccessKey: 'TEST_SECRET_KEY',
      service: 's3',
      region: 'auto',
      cache: new Map<string, ArrayBuffer>()
    });

    const signAt = async (nowMs: number) => {
      const { datetime, expiresInSec } = computeBucketedPresignWindow(nowMs, 7200, 3600);
      const url = new URL('https://example.r2.cloudflarestorage.com/test-bucket/thumbs/media-1.webp');
      url.searchParams.set('X-Amz-Expires', String(expiresInSec));
      url.searchParams.set('response-cache-control', 'private, max-age=7200');
      const req = await client.sign(new Request(url.toString(), { method: 'GET' }), {
        aws: { signQuery: true, datetime }
      });
      return req.url;
    };

    const urlA = await signAt(Date.UTC(2026, 11, 6, 2, 1, 10));
    const urlB = await signAt(Date.UTC(2026, 11, 6, 2, 58, 45));
    const urlNextHour = await signAt(Date.UTC(2026, 11, 6, 3, 0, 5));

    assert.equal(urlA, urlB);
    assert.notEqual(urlA, urlNextHour);
    const parsed = new URL(urlA);
    assert.equal(parsed.searchParams.get('X-Amz-Date'), '20261206T020000Z');
    assert.equal(parsed.searchParams.get('X-Amz-Expires'), '10800');
    assert.equal(parsed.searchParams.get('response-cache-control'), 'private, max-age=7200');
    assert.ok(parsed.searchParams.get('X-Amz-Signature'));
  });
});
