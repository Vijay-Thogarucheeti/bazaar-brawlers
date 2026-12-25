import { build } from 'esbuild';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
// `node scripts/build.mjs`            -> dist/ for Cloudflare
// `node scripts/build.mjs --preview`  -> preview/index.html, one self-contained file with solo play only
const preview = process.argv.includes('--preview'), out = preview ? 'preview' : 'dist';
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const shared = { bundle: true, minify: !preview, target: 'es2022', outdir: out, loader: { '.woff2': 'dataurl' }, logLevel: 'warning' };
await build({ ...shared, entryPoints: { app: 'src/client/main.ts' }, format: 'iife', define: { PREVIEW: String(preview) } });
await build({ ...shared, entryPoints: { style: 'src/client/style.css' } });
if (!preview) await cp('public', out, { recursive: true });
else {
  const [html, js, css] = await Promise.all(['public/index.html', `${out}/app.js`, `${out}/style.css`].map(f => readFile(f, 'utf8')));
  await writeFile(`${out}/index.html`, html
    .replace('<title>Bazaar Brawlers</title>', '<title>Bazaar Brawlers</title>\n<meta name="claude:search" content="Bazaar Brawlers solo practice: a side-scrolling co-op beat-em-up game set in a night market. Pick one of ten original heroes, clear three waves of enemies per level and beat three bosses. Touch controls and keyboard. This page plays solo only.">')
    .replace('<link rel="stylesheet" href="/style.css">', () => `<style>${css}</style>`)
    .replace('<script src="/app.js"></script>', () => `<script>${js.replaceAll('</script', '<\\/script')}</script>`));
}
console.log('built', out);
