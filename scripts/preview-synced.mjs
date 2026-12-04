import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const preview = '.wrangler/synced-preview';
const envFile = `${preview}/private/preview.env`;
if (![envFile, `${preview}/private/ready`].every(path => existsSync(new URL(`../${path}`, import.meta.url)))) {
  console.error('缺少已核验的本地预览副本或会话配置，请参见 README.md。');
  process.exit(1);
}

const result = spawnSync(process.execPath, [
  'node_modules/wrangler/bin/wrangler.js', 'dev', '--local',
  '--config', 'wrangler.preview.jsonc', '--env-file', envFile,
  '--ip', '127.0.0.1', '--port', '8797', '--persist-to', `${preview}/state`,
  '--show-interactive-dev-session', 'false'
], {
  cwd: root,
  stdio: 'inherit',
  env: {
    ...process.env,
    CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV: 'true',
    CLOUDFLARE_INCLUDE_PROCESS_ENV: 'false',
    WRANGLER_SEND_METRICS: 'false'
  }
});
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
