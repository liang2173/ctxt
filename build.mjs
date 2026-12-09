// 构建脚本：把 src/ 里的模板、样式、正文、JS 分片拼回单文件
// 用法：node build.mjs
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SRC = join(ROOT, 'src');
const read = p => readFileSync(p, 'utf8');

const tpl = read(join(SRC, 'index.template.html'));
const css = read(join(SRC, 'style.css'));
const body = read(join(SRC, 'body.html'));
const footer = read(join(SRC, 'footer.html'));

const jsDir = join(SRC, 'js');
const jsFiles = readdirSync(jsDir).filter(f => f.endsWith('.js')).sort();
const app = jsFiles
  .map(f => `\n// ═══ src/js/${f} ═══\n` + read(join(jsDir, f)))
  .join('\n');

let out = tpl
  .split('/*__CSS__*/').join(css)
  .split('<!--__BODY__-->').join(body)
  .split('/*__APP__*/').join(app)
  .split('<!--__FOOTER__-->').join(footer);

if (out.includes('__CSS__') || out.includes('__APP__') || out.includes('__BODY__')) {
  throw new Error('模板占位符没有被替换干净');
}

// 生成标记（放在最前面，方便一眼看出这是构建产物）
out = out.replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- 由 build.mjs 从 src/ 生成，请勿直接编辑本文件 -->');

writeFileSync(join(ROOT, 'index.dev.html'), out, 'utf8');

const DIST = join(ROOT, 'dist');
mkdirSync(DIST, { recursive: true });
// 部署版在 <head> 里补一条静态 manifest（file:// 开发版不加，避免跨域报错）
const distOut = out.replace('</head>', '  <link rel="manifest" href="manifest.webmanifest">\n</head>');
writeFileSync(join(DIST, 'index.html'), distOut, 'utf8');

// 部署要用的附属文件一起拷过去
for (const f of ['manifest.webmanifest', 'sw.js', 'icon-192.png', 'icon-512.png']) {
  const from = join(ROOT, f);
  if (existsSync(from)) copyFileSync(from, join(DIST, f));
}

const kb = (out.length / 1024).toFixed(1);
console.log(`✓ 构建完成：${jsFiles.length} 个 JS 分片 -> index.dev.html / dist/index.html（${kb} KB）`);
console.log('  JS 顺序：' + jsFiles.join(' → '));
