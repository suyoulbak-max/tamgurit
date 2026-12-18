import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = file => readFileSync(join(root, file), 'utf8');
const origin = 'https://plus-literacy.co.kr';
const naverHash = '3d3642faa737af4156d76539c0c957650951181131f6ba12255aea755e534480';
const utility = new Set(['404.html', 'admin/index.html', 'posts/detail.html', 'columns/detail.html']);
const templates = new Set(['data/contact.html', 'data/privacy.html']);
// Keep the public directories in sync with tools/prepare-pages.cjs. Never scan backups or build copies.
const directories = new Set([
  'about', 'admin', 'assets', 'author', 'books', 'categories', 'classes', 'columns', 'contact',
  'data', 'disclaimer', 'posts', 'privacy', 'sitemap', 'subjects', 'terms'
]);

function* pages(dir = '') {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const file = dir ? dir + '/' + entry.name : entry.name;
    if (entry.isDirectory() && (dir || directories.has(file))) yield* pages(file);
    if (entry.isFile() && /\.html$/i.test(file) && !templates.has(file) && !/^naver[a-f0-9]+\.html$/i.test(file)) yield file;
  }
}

const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ' };
function decode(text) {
  return text.replace(/&(amp|quot|apos|lt|gt|nbsp|#\d+|#x[\da-fA-F]+);/g, (raw, key) => {
    if (key in entities) return entities[key];
    const code = key.startsWith('#x') ? parseInt(key.slice(2), 16) : Number(key.slice(1));
    return code <= 0x10ffff ? String.fromCodePoint(code) : raw;
  });
}

function attributes(source) {
  const attrs = Object.create(null);
  for (const [, key, double, single, bare] of source.matchAll(/([^\s"'=<>/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+))/g)) {
    attrs[key.toLowerCase()] = decode(double ?? single ?? bare);
  }
  return attrs;
}

let errors = 0, warnings = 0, blocks = 0, publicCount = 0;
const seen = { title: new Map(), description: new Map() };

function check(file) {
  const html = read(file);
  const error = (rule, message) => {
    errors++;
    console.error('[오류] ' + file + ' [조항 ' + rule + '] ' + message);
  };
  const titles = [], descriptions = [], canonicals = [], images = [], verification = [];
  let inHead = false, hasHead = false, closed = false, noindex = false, block = 0;
  // Inspect the source before a browser can silently move invalid head elements into the body.
  const tags = /<!--[\s\S]*?-->|<(script|style|title|textarea)\b((?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)(?:<\/\1\s*>|$)|<(\/?[a-z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
  for (const match of html.matchAll(tags)) {
    if (!match[1] && !match[4]) continue;
    const tag = (match[1] || match[4]).toLowerCase();
    if (tag === 'head') { hasHead = inHead = true; continue; }
    if (tag === '/head') { closed = true; inHead = false; continue; }
    if (tag === 'body') { inHead = false; continue; }
    if (tag === 'script') {
      const type = attributes(match[2]).type?.split(';')[0].trim().toLowerCase();
      if (type === 'application/ld+json') {
        blocks++;
        block++;
        try { JSON.parse(match[3]); }
        catch { error(12, 'JSON-LD ' + block + '번째 블록 JSON 문법 오류'); }
      }
    }
    if (!inHead) continue;
    if (['img', 'div', 'iframe'].includes(tag)) error(17, '<head> 안에 <' + tag + '> 혼입');
    if (tag === 'title') titles.push(decode(match[3]));
    if (tag === 'link') {
      const link = attributes(match[5]);
      if (link.rel?.toLowerCase().split(/\s+/).includes('canonical')) canonicals.push(link.href ?? '');
    }
    if (tag !== 'meta') continue;
    const { name, property, content = '' } = attributes(match[5]);
    if (property?.toLowerCase() === 'og:image') images.push(content);
    switch (name?.toLowerCase()) {
      case 'description': descriptions.push(content); break;
      case 'keywords': error(4, 'meta keywords 태그 발견'); break;
      case 'naver-site-verification': verification.push(content); break;
      case 'robots': noindex ||= /(?:^|[,\s])noindex(?:[,\s]|$)/i.test(content); break;
    }
  }
  if (!hasHead || !closed) error(17, '<head> 또는 </head> 누락');
  const special = utility.has(file);
  if (special && !noindex) error(5, '관리·오류·이전 주소 페이지에 noindex 누락');
  if (!special) publicCount++;
  if (file === 'index.html' && (verification.length !== 1 ||
      createHash('sha256').update(verification[0]).digest('hex') !== naverHash)) {
    error(8, 'naver-site-verification 누락·중복 또는 인증값 변경');
  }

  function checkText(field, values, rule, min, max) {
    if (values.length !== 1) return error(field === 'description' ? 18 : rule, field + ' ' + values.length + '개');
    const text = values[0].trim().replace(/\s+/g, ' ');
    if (!text) return error(rule, field + ' 내용 없음');
    if (special) return;
    const length = [...text].length;
    if (length < min || length > max) {
      warnings++;
      console.warn('[경고] ' + file + ' [조항 ' + rule + '] ' + field + ' ' + length + '자 (권장 ' + min + '~' + max + '자)');
    }
    const first = seen[field].get(text);
    if (first) error(19, field + ' 중복 (' + first + ')');
    else seen[field].set(text, file);
  }
  checkText('title', titles, 2, 20, 55);
  if (file === 'index.html') checkText('description', descriptions, 3, 1, 80);
  else checkText('description', descriptions, 3, 80, 120);
  if (special) return;

  const expected = new URL(file.replace(/(^|\/)index\.html$/, '$1'), origin).href;
  if (canonicals.length !== 1) error(18, 'canonical ' + canonicals.length + '개');
  else if (canonicals[0] !== expected) error(6, 'canonical 불일치 (' + canonicals[0] + ' → ' + expected + ')');
  if (!images.length) error(7, 'og:image 누락');
  for (const image of images) {
    if (!/^https:\/\/[^/\s?#\\]/i.test(image) || !URL.canParse(image)) error(7, 'og:image HTTPS 절대 주소 필요');
  }
}

const files = [...pages()].sort();
if (!files.includes('index.html')) {
  console.error('[오류] index.html [조항 8] 홈페이지 누락으로 소유 인증 확인 불가');
  errors++;
}
for (const file of files) check(file);
console.log('검사 ' + files.length + '개 (일반 ' + publicCount + '개, 특수 ' + (files.length - publicCount) +
  '개), JSON-LD ' + blocks + '개, 오류 ' + errors + '건, 경고 ' + warnings + '건 — ' + (errors ? '실패' : '통과'));
process.exitCode = errors ? 1 : 0;
