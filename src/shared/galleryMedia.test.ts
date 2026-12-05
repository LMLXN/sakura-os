import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildOrderedPhotoCandidates,
  buildOrderedVideoCandidates,
  createMediaUrlMemory,
  isCrossOriginMediaUrl
} from './galleryMedia.ts';

describe('galleryMedia candidate ordering and cache memory', () => {
  const sampleItem = {
    id: 'media-123',
    thumbUrl: 'https://abc.r2.cloudflarestorage.com/bucket/thumbs/media-123.webp?sig=1',
    originalUrl: 'https://abc.r2.cloudflarestorage.com/bucket/originals/media-123.jpg?sig=2'
  };

  it('detects cross-origin vs same-origin media URLs', () => {
    assert.equal(isCrossOriginMediaUrl('/api/gallery/m1/media?variant=thumb'), false);
    assert.equal(isCrossOriginMediaUrl(sampleItem.thumbUrl), true);
    assert.equal(
      isCrossOriginMediaUrl('https://example.test/api/gallery/m1/media', 'https://example.test'),
      false
    );
    assert.equal(
      isCrossOriginMediaUrl('https://r2.example.test/obj.webp', 'https://example.test'),
      true
    );
  });

  it('prioritizes already-loaded cached URL for instant lightbox display', () => {
    const sameOriginThumb = '/api/gallery/media-123/media?variant=thumb';
    const list = buildOrderedPhotoCandidates(sampleItem, { cachedUrl: sameOriginThumb });
    assert.deepEqual(list, [
      sameOriginThumb,
      sampleItem.thumbUrl,
      sampleItem.originalUrl,
      '/api/gallery/media-123/media?variant=original'
    ]);
  });

  it('prioritizes same-origin fallback when cross-origin R2 is degraded or retrying', () => {
    const degraded = buildOrderedPhotoCandidates(sampleItem, { preferSameOrigin: true });
    assert.equal(degraded[0], '/api/gallery/media-123/media?variant=thumb');
    assert.equal(degraded[1], sampleItem.thumbUrl);

    const retry = buildOrderedPhotoCandidates(sampleItem, { retryNonce: 2 });
    assert.equal(retry[0], '/api/gallery/media-123/media?variant=thumb&r=2');
    assert.equal(retry[2], '/api/gallery/media-123/media?variant=original&r=2');
  });

  it('omits large original URLs in grid-only mode when thumbnails exist', () => {
    const gridList = buildOrderedPhotoCandidates(sampleItem, { includeOriginal: false });
    assert.deepEqual(gridList, [
      sampleItem.thumbUrl,
      '/api/gallery/media-123/media?variant=thumb'
    ]);
  });

  it('orders video candidates with same-origin priority on degradation or retry', () => {
    assert.deepEqual(buildOrderedVideoCandidates(sampleItem), [
      sampleItem.originalUrl,
      '/api/gallery/media-123/media?variant=original'
    ]);
    assert.deepEqual(buildOrderedVideoCandidates(sampleItem, { preferSameOrigin: true }), [
      '/api/gallery/media-123/media?variant=original',
      sampleItem.originalUrl
    ]);
    assert.deepEqual(buildOrderedVideoCandidates(sampleItem, { retryNonce: 1 }), [
      '/api/gallery/media-123/media?variant=original&r=1',
      sampleItem.originalUrl
    ]);
  });

  it('switches to preferSameOrigin after repeated cross-origin failures and recovers after cooldown or success', () => {
    const mem = createMediaUrlMemory(2);
    const t0 = 1_000_000;

    assert.equal(mem.shouldPreferSameOrigin(t0), false);
    mem.markFailed('m1', 'https://r2.example.test/1.webp', t0);
    assert.equal(mem.shouldPreferSameOrigin(t0), false);
    mem.markFailed('m2', 'https://r2.example.test/2.webp', t0 + 100);
    assert.equal(mem.shouldPreferSameOrigin(t0 + 200), true);
    assert.equal(mem.shouldPreferSameOrigin(t0 + 130_000), false);

    // Bounded cache eviction + load recovery
    mem.markLoaded('m1', '/api/gallery/m1/media?variant=thumb');
    mem.markLoaded('m2', '/api/gallery/m2/media?variant=thumb');
    mem.markLoaded('m3', 'https://r2.example.test/3.webp');
    assert.equal(mem.getResolvedUrl('m1'), null);
    assert.equal(mem.getResolvedUrl('m2'), '/api/gallery/m2/media?variant=thumb');
    assert.equal(mem.getResolvedUrl('m3'), 'https://r2.example.test/3.webp');
    assert.equal(mem.shouldPreferSameOrigin(t0 + 300), false);
  });
});
