import { AwsClient } from 'aws4fetch';
import { computeBucketedPresignWindow } from '../../shared/presignBucket';
import type { Env } from '../types';

const R2_CLIENT_CACHE = new Map<string, AwsClient>();

export function hasR2S3Credentials(env: Env): boolean {
  return Boolean(
    env.R2_ACCESS_KEY_ID &&
      env.R2_SECRET_ACCESS_KEY &&
      env.R2_ACCOUNT_ID &&
      !env.R2_ACCOUNT_ID.includes('<REPLACE') &&
      env.R2_BUCKET_NAME
  );
}

function getR2Client(env: Env): AwsClient {
  const accessKeyId = env.R2_ACCESS_KEY_ID!;
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY!;
  const cacheKey = `${accessKeyId}:${secretAccessKey}`;
  const cached = R2_CLIENT_CACHE.get(cacheKey);
  if (cached) return cached;

  if (R2_CLIENT_CACHE.size >= 4) {
    R2_CLIENT_CACHE.clear();
  }
  const client = new AwsClient({
    accessKeyId,
    secretAccessKey,
    service: 's3',
    region: 'auto',
    cache: new Map<string, ArrayBuffer>()
  });
  R2_CLIENT_CACHE.set(cacheKey, client);
  return client;
}

function buildObjectUrl(env: Env, key: string, expiresInSec: number): URL {
  const safeKey = key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  const url = new URL(
    `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${env.R2_BUCKET_NAME}/${safeKey}`
  );
  url.searchParams.set('X-Amz-Expires', String(expiresInSec));
  return url;
}

/**
 * 签发 R2 预签名 PUT URL（前端直传，不经过 Worker 代理）
 * 在本地开发且未配置 R2 S3 Secret 时，安全回退到本地 wrangler R2 binding 路由
 */
export async function signR2PutUrl(
  env: Env,
  key: string,
  contentType: string,
  options: { expiresInSec?: number; isDevMock?: boolean } = {}
): Promise<string> {
  const expiresInSec = options.expiresInSec ?? 600;

  if (!hasR2S3Credentials(env)) {
    if (options.isDevMock) {
      return `/api/gallery/dev-object/${encodeURIComponent(key)}`;
    }
    throw new Error('R2 S3 API 密钥未配置（需要 R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_ACCOUNT_ID）');
  }

  const client = getR2Client(env);
  const url = buildObjectUrl(env, key, expiresInSec);
  const signed = await client.sign(
    new Request(url.toString(), {
      method: 'PUT',
      headers: {
        'Content-Type': contentType
      }
    }),
    { aws: { signQuery: true } }
  );

  return signed.url;
}

/**
 * 签发 R2 短期预签名 GET URL（整点时间桶稳定签名，保证至少 2 小时有效并命中浏览器/WebView 缓存，支持原生 HTTP 206 Range）
 */
export async function signR2GetUrl(
  env: Env,
  key: string,
  options: { expiresInSec?: number; isDevMock?: boolean; downloadFilename?: string } = {}
): Promise<string> {
  const minValidSec = options.expiresInSec ?? 7200;

  if (!hasR2S3Credentials(env)) {
    if (options.isDevMock) {
      const base = `/api/gallery/dev-object/${encodeURIComponent(key)}`;
      return options.downloadFilename
        ? `${base}?download=${encodeURIComponent(options.downloadFilename)}`
        : base;
    }
    throw new Error('R2 S3 API 密钥未配置');
  }

  const client = getR2Client(env);
  const { datetime, expiresInSec } = computeBucketedPresignWindow(Date.now(), minValidSec);
  const url = buildObjectUrl(env, key, expiresInSec);
  if (options.downloadFilename) {
    url.searchParams.set(
      'response-content-disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(options.downloadFilename)}`
    );
  } else {
    url.searchParams.set('response-cache-control', `private, max-age=${minValidSec}`);
  }
  const signed = await client.sign(new Request(url.toString(), { method: 'GET' }), {
    aws: { signQuery: true, datetime }
  });

  return signed.url;
}
