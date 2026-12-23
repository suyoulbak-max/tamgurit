'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert/strict');

const root = '/opt/data/cache/scratch/issue-20261219';
const columnsPath = path.join(root, 'data/columns.js');
const postsPath = path.join(root, 'data/posts.js');
const content = fs.readFileSync(path.join(root, 'content.html'), 'utf8');

function load(file) {
  const ctx = { window: { SiteData: {} } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, 'utf8'), ctx);
  return ctx.window.SiteData;
}
const posts = load(postsPath).posts;
const before = load(columnsPath).columns;
const maxId = Math.max(...before.map((c) => c.id));
const id = maxId + 1;

const record = {
  title: '서울대 2027 정시 나군 면접, 1월 15일 발표 뒤에 확인할 것',
  slug: 'snu-2027-regular-group-interview-0115',
  summary: '서울대 2027 정시 나군 수능위주 일반전형은 1월 15일 18시 이후 1단계 합격자 발표와 면접조 발표를 함께 합니다. 전형료 납부 기간, 모집단위별 면접 날짜와 10분 안팎 방식, 미응시·전형료 미납이 뜻하는 바를 요강 기준으로 정리했습니다.',
  kind: 'issue',
  ads: false,
  authorName: '탐구보고서 플러스 편집팀',
  publishedAt: '2026-12-19',
  updatedAt: '2026-12-19',
  relatedPostSlugs: [
    'document-based-interview-preparation-guide',
    'interview-follow-up-checklist',
    'research-report-first-time-writing-guide'
  ],
  id,
  status: 'published',
  tags: ['2027정시', '서울대', '면접조 발표', '교직적성·인성면접', '10분 면접'],
  thumbnail: 'assets/images/snu-2027-regular-group-interview-0115.webp',
  content
};

assert.equal(before.filter((c) => c.slug === record.slug).length, 0, 'slug already exists');
assert(!posts.some((p) => p.slug === record.slug), 'post slug collision');
for (const slug of record.relatedPostSlugs) assert(posts.some((p) => p.slug === slug), 'missing related post ' + slug);
assert(fs.existsSync(path.join(root, record.thumbnail)), 'thumbnail missing');

const json = JSON.stringify(record, null, 2);
const src = fs.readFileSync(columnsPath, 'utf8');
const marker = '\n];';
const idx = src.lastIndexOf(marker);
assert(idx > 0, 'end marker not found');
const updated = src.slice(0, idx) + ',\n' + json + '\n];' + src.slice(idx + marker.length);
fs.writeFileSync(columnsPath, updated);

const after = load(columnsPath).columns;
assert.equal(after.length, before.length + 1, 'column count did not increase');
const added = after[after.length - 1];
assert.equal(added.id, id);
assert.equal(added.content, content, 'content round-trip mismatch');
assert.deepEqual(after.slice(0, -1), before, 'existing columns changed');
console.log('appended id', id, 'chars', content.length, 'columns', after.length);