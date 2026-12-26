import { build } from 'esbuild';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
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

// Devasura (3D): served at /3d/. Preview packs the heroes into one file.
const o3 = preview ? 'preview3d' : `${out}/3d`; await rm(o3, { recursive: true, force: true }); await mkdir(o3, { recursive: true });
let files = {};
if (preview) { for (const f of await readdir('public3d/heroes')) files[f.replace('.bin.gz', '').replace('.webp', '')] = (await readFile('public3d/heroes/' + f)).toString('base64'); for (const f of await readdir('public3d/art')) files[f.replace('.webp', '_p')] = (await readFile('public3d/art/' + f)).toString('base64'); }
// Local testing only: DV_DEBUG names a file that is added to the end of main.ts while building. Never set for a real build.
const extra = process.env.DV_DEBUG, plugins = extra ? [{ name: 'debug', setup: b => b.onLoad({ filter: /src3d.client.main\.ts$/ }, async a => ({ contents: await readFile(a.path, 'utf8') + '\n' + await readFile(extra, 'utf8'), loader: 'ts' })) }] : [];
await build({ ...shared, plugins, minify: true, outdir: o3, entryPoints: { app: 'src3d/client/main.ts' }, format: 'iife', define: { PREVIEW: String(preview), ...(preview ? {} : { FILES: '{}' }) } });
await build({ ...shared, outdir: o3, entryPoints: { style: 'src3d/client/style.css' } });
if (!preview) await cp('public3d', o3, { recursive: true });
else {
  const [html, js, css] = await Promise.all(['public3d/index.html', `${o3}/app.js`, `${o3}/style.css`].map(f => readFile(f, 'utf8')));
  await writeFile(`${o3}/index.html`, html.replace('<title>Devasura</title>', '<title>Devasura</title>\n<meta name="claude:search" content="Devasura solo: a 3D action game of the war between gods and asuras. Ten figures from the epics with six powers each, three lands and three asura kings. Touch, keyboard and mouse. This page plays solo only.">')
    .replace('<link rel="stylesheet" href="/3d/style.css">', () => `<style>${css}</style>`).replace('<script src="/3d/app.js"></script>', () => `<script>var FILES=${JSON.stringify(files)}</script><script>${js.replaceAll('</script', '<\\/script')}</script>`));
}
console.log('built', out);
