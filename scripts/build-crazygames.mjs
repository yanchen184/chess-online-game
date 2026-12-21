// CrazyGames 建置：react-scripts build 加上 REACT_APP_TARGET=crazygames，輸出到 dist-crazygames/。
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'dist-crazygames';
const env = {
  ...process.env,
  REACT_APP_TARGET: 'crazygames',
  BUILD_PATH: OUT,
  PUBLIC_URL: '.',
  GENERATE_SOURCEMAP: 'false',
  INLINE_RUNTIME_CHUNK: 'false',
};
const built = spawnSync('npx react-scripts build', { env, stdio: 'inherit', shell: true });
if (built.status !== 0) process.exit(built.status ?? 1);

['media', 'manifest.json', 'robots.txt', 'logo192.png', 'logo512.png', 'asset-manifest.json'].forEach((name) => {
  rmSync(join(OUT, name), { recursive: true, force: true });
});
copyFileSync('crazygames/shared/cg-bridge.js', join(OUT, 'cg-bridge.js'));

const indexPath = join(OUT, 'index.html');
const html = readFileSync(indexPath, 'utf8')
  .replace(/<link rel="manifest"[^>]*>/, '')
  .replace(/<link rel="apple-touch-icon"[^>]*>/, '')
  .replace(/<title>[^<]*<\/title>/, '<title>Checkmate Climb</title>')
  .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Solve mating puzzles and climb six camps of computer rivals.">')
  .replace('<head>', '<head><script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script><script src="cg-bridge.js"></script>');
if (!html.includes('cg-bridge.js') || html.includes('manifest.json')) {
  throw new Error('index.html post-processing failed');
}
writeFileSync(indexPath, html);
if (existsSync(join(OUT, 'media'))) throw new Error('media folder still present');
console.log(`${OUT} ready`);
