#!/usr/bin/env node
// Build crawlable static HTML for all public content and navigation pages.
"use strict";
const fs = require("fs");
const vm = require("vm");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.resolve(__dirname, "..");
const SITE_URL = "https://plus-literacy.co.kr";
const ADSENSE = "ca-pub-2341876558710612";
const appHash = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "assets/js/app.js"))).digest("hex").slice(0, 10);
const postsHash = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "data/posts.js"))).digest("hex").slice(0, 10);
const BUILD_VERSION = `20260922-adsense-content-${appHash}`;
const POSTS_VERSION = `20260922-content-${postsHash}`;
const COLUMNS_VERSION = `content-${crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "data/columns.js"))).digest("hex").slice(0, 10)}`;
const CONFIG_VERSION = `content-${crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "data/site.config.js"))).digest("hex").slice(0, 10)}`;
const CONTACT_VERSION = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "assets/js/contact.js"))).digest("hex").slice(0, 10);
const NAV_VERSION = crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "assets/js/nav.js"))).digest("hex").slice(0, 10);
const MOTION_VERSION =crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "assets/js/motion.js"))).digest("hex").slice(0, 10);
const SHARE_VERSION =crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "assets/js/share.js"))).digest("hex").slice(0, 10);
const CSS_VERSION = `content-${crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, "assets/css/style.css"))).digest("hex").slice(0, 10)}`;

const ctx = { window: { SiteData: {} } };
vm.createContext(ctx);
for (const file of ["site.config.js", "categories.js", "posts.js", "columns.js", "books.js", "classes.js"]) {
  vm.runInContext(fs.readFileSync(path.join(ROOT, "data", file), "utf8"), ctx, { filename: file });
}
const { config, categories, posts, columns, books, classes, classGroups } = ctx.window.SiteData;
const publishedPosts = posts.filter((item) => item.status === "published");
const publishedColumns = columns.filter((item) => item.status === "published");
const categoryBySlug = new Map(categories.map((item) => [item.slug, item]));
const postBySlug = new Map(publishedPosts.map((item) => [item.slug, item]));
const BOOKS_CACHE = path.join(ROOT, "data/books.meta.json");
const bookMeta = fs.existsSync(BOOKS_CACHE) ? JSON.parse(fs.readFileSync(BOOKS_CACHE, "utf8")) : {};
for (const book of books) if (!postBySlug.has(book.postSlug)) throw new Error(`book "${book.title}" points to unpublished post: ${book.postSlug}`);
// 탐구 클래스: each lesson must be a published post and a post belongs to at most one course.
const classGroupBySlug = new Map(classGroups.map((group) => [group.slug, group]));
const classOfPost = new Map();
for (const course of classes) {
  if (!classGroupBySlug.has(course.group)) throw new Error(`class "${course.slug}" has unknown group: ${course.group}`);
  for (const slug of course.lessons) {
    if (!postBySlug.has(slug)) throw new Error(`class "${course.slug}" lists unpublished post: ${slug}`);
    if (classOfPost.has(slug)) throw new Error(`post ${slug} is in two classes: ${classOfPost.get(slug).slug}, ${course.slug}`);
    classOfPost.set(slug, course);
  }
}
// Posts not listed in data/classes.js join a course chosen from their category/track/subject/title
// (tools/class-auto.cjs), after the hand-ordered lessons and oldest first. List a post there to override.
const { autoClassFor } = require("./class-auto.cjs");
const unclassed = publishedPosts.filter((post) => !classOfPost.has(post.slug))
  .sort((a, b) => String(a.publishedAt).localeCompare(String(b.publishedAt)));
for (const post of unclassed) {
  const course = classes.find((item) => item.slug === autoClassFor(post));
  if (!course) throw new Error(`auto class for ${post.slug} points to a missing course`);
  course.lessons.push(post.slug);
  classOfPost.set(post.slug, course);
  console.log(`class auto: ${post.slug} -> ${course.slug}`);
}

function validateSlugs(items, kind) {
  const seen = new Set();
  for (const item of items) {
    if (!/^[a-z0-9-]+$/.test(item.slug || "")) throw new Error(`${kind} has unsafe slug: ${item.slug}`);
    if (seen.has(item.slug)) throw new Error(`${kind} has duplicate slug: ${item.slug}`);
    seen.add(item.slug);
  }
}
validateSlugs(publishedPosts, "post");
validateSlugs(publishedColumns, "column");
validateSlugs(categories, "category");
validateSlugs(classes, "class");

const esc = (value) => String(value == null ? "" : value)
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;");
const jsonld = (value) => JSON.stringify(value).replace(/</g, "\\u003c");
const cleanDate = (item) => item.updatedAt || item.publishedAt || "";
// Per-article share cards come from tools/build-og-images.cjs; pages without one fall back to config.shareImage.
const OG_WIDTH = 1200;
const OG_HEIGHT = 630;
const ogImage = (dir, slug) => {
  const rel = "assets/og/" + dir + "-" + slug + ".png";
  return fs.existsSync(path.join(ROOT, rel)) ? rel : null;
};
const sortNewest = (items) => items.slice().sort((a, b) => String(cleanDate(b)).localeCompare(String(cleanDate(a))));

function write(rel, content) {
  const file = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function pruneGenerated(dir, allowed) {
  const full = path.join(ROOT, dir);
  if (!fs.existsSync(full)) return;
  for (const name of fs.readdirSync(full)) {
    if (!name.endsWith(".html") || allowed.has(name)) continue;
    const file = path.join(full, name);
    if (fs.statSync(file).isFile() && fs.readFileSync(file, "utf8").includes("Static HTML generated by tools/build-static.cjs")) fs.unlinkSync(file);
  }
}

function categoriesOf(post) {
  const slugs = Array.isArray(post.categorySlugs) && post.categorySlugs.length ? post.categorySlugs : [post.categorySlug];
  return slugs.map((slug) => categoryBySlug.get(slug)).filter(Boolean);
}

function inCategory(post, slug) {
  return categoriesOf(post).some((category) => category.slug === slug);
}

const indexableCategories = categories.filter((category) => publishedPosts.some((post) => inCategory(post, category.slug)));

function brand(prefix, footer = false) {
  return '<a class="brand' + (footer ? ' brand--footer' : '') + '" href="/" aria-label="' + esc(config.brandName) + ' 홈">' +
    '<img class="brand-mark" src="' + prefix + 'assets/icons/plus-literacy.svg?v=20261016" width="44" height="44" alt="">' +
    '<span class="brand-type"><strong class="brand-name">' + esc(config.name) + '</strong><span class="brand-tagline">' + esc(config.tagline) + '</span></span></a>';
}

function header(prefix) {
  const p = prefix || "";
  return '<a class="skip-link" href="#main-content">본문 바로가기</a>' +
    '<header class="site-header"><div class="container header-inner">' +
    brand(p) +
    '<nav class="nav" aria-label="주요 메뉴">' +
    '<a href="' + p + 'classes/index.html">클래스</a>' +
    // The category links stay in the HTML (crawlable) and open as a panel under the header.
    '<div class="nav-group"><button type="button" class="nav-toggle" aria-expanded="false" aria-controls="nav-research">탐구보고서 분류</button>' +
    '<div class="nav-panel" id="nav-research"><div class="container nav-panel-inner">' +
    '<a class="nav-panel-all" href="' + p + 'posts/index.html"><strong>전체 탐구 글</strong><span>' + publishedPosts.length + '편을 검색하고 분류로 걸러 보기</span></a>' +
    NAV_CATEGORIES.map(([slug, label]) => {
      const category = categoryBySlug.get(slug);
      return '<a href="' + p + 'categories/' + slug + '.html"><strong>' + label + '</strong><span>' + esc(category ? category.description : "") + '</span></a>';
    }).join("") + '</div></div></div>' +
    '<a href="' + p + 'subjects/index.html">선택과목</a>' +
    '<a href="' + p + 'categories/interview.html">면접 대비</a>' +
    '<a href="' + p + 'columns/index.html">칼럼·이슈</a>' +
    '<a href="' + p + 'books/index.html">추천도서</a>' +
    '<a href="' + p + 'about/index.html">소개</a>' +
    '</nav><button type="button" class="search-open" aria-label="사이트 검색" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg><span>검색</span></button></div></header>';
}
const NAV_CATEGORIES = [["grade-guide", "학년별"], ["subject-guide", "과목별"], ["track-guide", "진로·계열별"], ["topic-examples", "주제 예시"], ["student-record", "세특 연결"]];

// Site search index (posts, columns, classes), fetched by assets/js/nav.js only when the search opens.
function searchIndex() {
  const entries = [
    ...sortNewest(publishedPosts).map((post) => ({ k: "탐구 글", t: post.title, s: post.summary, u: "posts/" + post.slug + ".html", x: [post.grade, post.subject, post.track, ...(post.tags || [])].join(" ") })),
    ...sortNewest(publishedColumns).map((column) => ({ k: column.kind === "issue" ? "입시·교육 이슈" : "칼럼", t: column.title, s: column.summary, u: "columns/" + column.slug + ".html", x: (column.tags || []).join(" ") })),
    ...classes.map((course) => ({ k: "탐구 클래스", t: course.title, s: course.summary, u: "classes/" + course.slug + ".html", x: course.short })),
    { k: "선택과목", t: "선택과목 바로보기", s: "2022 개정 교육과정 고등학교 과목의 단원과 성취기준을 원문으로 찾아봅니다.", u: "subjects/index.html", x: "성취기준 선택과목 고교학점제 일반선택 진로선택 융합선택 단원" }
  ];
  return JSON.stringify(entries);
}

function footer(prefix, page) {
  const p = prefix || "";
  return '<section class="footer-cta"><div class="container footer-cta-inner">' +
    '<div class="footer-cta-icon" aria-hidden="true">&#9993;</div><h2>궁금한 점이 있으신가요?</h2>' +
    '<p>탐구보고서, 과목 선택, 세특 연결, 서류기반면접 준비에 대한 의견이나 오류 제보를 보내주세요.</p>' +
    '<a class="button primary" href="' + p + 'contact/index.html">문의하기 →</a></div></section>' +
    '<footer class="site-footer"><div class="container footer-grid">' +
    '<div class="footer-brand">' + brand(p, true) + '<p>' + esc(config.description) + '</p><a class="footer-start" href="' + p + 'classes/index.html">처음이라면 탐구 클래스부터 읽어 보세요</a></div>' +
    '<nav class="footer-column" aria-label="탐구"><h2>탐구</h2>' + '<a href="/">홈</a>' + '<a href="' + p + 'classes/index.html">탐구 클래스</a>' + '<a href="' + p + 'posts/index.html">전체 탐구 글</a>' + '<a href="' + p + 'categories/index.html">분류별 탐구 가이드</a>' + '<a href="' + p + 'categories/credit-system.html">고교학점제·과목 선택</a>' + '<a href="' + p + 'subjects/index.html">선택과목 바로보기</a>' + '</nav>' +
    '<nav class="footer-column" aria-label="읽을거리"><h2>읽을거리</h2>' + '<a href="' + p + 'columns/index.html">칼럼·이슈</a>' + '<a href="' + p + 'columns/index.html#issues">입시·교육 이슈</a>' + '<a href="' + p + 'books/index.html">추천도서</a>' + '<a href="' + p + 'sitemap/index.html">사이트맵</a>' + '</nav>' +
    '<nav class="footer-column" aria-label="정보"><h2>정보</h2>' + '<a href="' + p + 'about/index.html">소개</a>' + '<a href="' + p + 'author/index.html">운영자</a>' + '<a href="' + p + 'contact/index.html">문의하기</a>' + '<a href="' + p + 'privacy/index.html">개인정보처리방침</a>' + '<a href="' + p + 'terms/index.html">이용약관</a>' + '<a href="' + p + 'disclaimer/index.html">면책고지</a>' + '</nav></div>' +
    '<div class="container footer-bottom"><span>© 2026 ' + esc(config.name) + ' · 운영자 ' + esc(config.ownerName) + '</span>' +
    '<a href="' + p + 'contact/index.html">' + (page === "home" ? "문의하기" : "문의 양식으로 연락하기") + '</a></div></footer>';
}

function documentHtml({ title, description, canonical, prefix = "", body, type = "website", schemas = [], naver = false, page = "", slug = "", scripts = false, ads = true, image = null, shareScript = false, robots = "index, follow" }) {
  const fullTitle = title === config.name ? title : title + " | " + config.name;
  const share = image ? { url: SITE_URL + "/" + image, width: OG_WIDTH, height: OG_HEIGHT, alt: title } : { url: SITE_URL + "/" + config.shareImage, width: config.shareImageWidth, height: config.shareImageHeight, alt: config.shareImageAlt };
  return '<!doctype html>\n<html lang="ko">\n<head>\n' +
    '<meta name="google-adsense-account" content="' + ADSENSE + '">\n' +
    (ads ? '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + ADSENSE + '" crossorigin="anonymous"></script>\n' : '') +
    (naver ? '<meta name="naver-site-verification" content="a2a8e01ee3391e4a7bf8fee1fc591c75570d79ee" />\n' : '') +
    '<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
    '<title>' + esc(fullTitle) + '</title>\n<meta name="description" content="' + esc(description) + '">\n' +
    '<link rel="canonical" href="' + canonical + '">\n<meta name="robots" content="' + robots + '">\n' +
    '<meta property="og:type" content="' + type + '">\n<meta property="og:title" content="' + esc(fullTitle) + '">\n' +
    '<meta property="og:description" content="' + esc(description) + '">\n<meta property="og:url" content="' + canonical + '">\n' +
    '<meta property="og:site_name" content="' + esc(config.name) + '">\n<meta property="og:locale" content="ko_KR">\n' +
    '<meta property="og:image" content="' + esc(share.url) + '">\n' +
    '<meta property="og:image:secure_url" content="' + esc(share.url) + '">\n' +
    '<meta property="og:image:type" content="image/png">\n' +
    '<meta property="og:image:width" content="' + esc(share.width) + '">\n' +
    '<meta property="og:image:height" content="' + esc(share.height) + '">\n' +
    '<meta property="og:image:alt" content="' + esc(share.alt) + '">\n' +
    '<meta name="twitter:card" content="summary_large_image">\n' +
    '<meta name="twitter:image" content="' + esc(share.url) + '">\n' +
    '<meta name="twitter:image:alt" content="' + esc(share.alt) + '">\n' +
    '<link rel="icon" href="/favicon.png" type="image/png" sizes="192x192">\n' +
    '<link rel="preload" href="' + prefix + 'assets/fonts/SUIT-Variable.woff2" as="font" type="font/woff2" crossorigin>\n' +
    schemas.map((schema) => '<script type="application/ld+json"' + (schema['@type'] === 'WebSite' ? ' id="website-schema"' : '') + '>' + jsonld(schema) + '</script>\n').join("") +
    '<link rel="stylesheet" href="' + prefix + 'assets/css/style.css?v=' + CSS_VERSION + '">\n</head>\n' +
    '<body' + (page ? ' data-page="' + esc(page) + '"' : '') + (slug ? ' data-slug="' + esc(slug) + '"' : '') + ' data-prerendered="true"><div id="app">' + header(prefix) + '<main id="main-content" tabindex="-1">' + body + '</main>' + footer(prefix, page) + '</div>\n' +
    (scripts ? '<script src="' + prefix + 'data/site.config.js?v=' + CONFIG_VERSION + '"></script>\n<script src="' + prefix + 'data/categories.js?v=20260708-4"></script>\n<script src="' + prefix + 'data/posts.js?v=' + POSTS_VERSION + '"></script>\n<script src="' + prefix + 'data/columns.js?v=' + COLUMNS_VERSION + '"></script>\n<script src="' + prefix + 'assets/js/app.js?v=' + BUILD_VERSION + '"></script>\n' : '') +
    (page === "contact" ? '<script src="' + prefix + 'assets/js/contact.js?v=' + CONTACT_VERSION + '" defer></script>\n' : '') +
    (shareScript ? '<script src="' + prefix + 'assets/js/share.js?v=' + SHARE_VERSION + '" defer></script>\n' : '') +
    '<script src="' + prefix + 'assets/js/motion.js?v=' + MOTION_VERSION + '" defer></script>\n' +
    '<script src="' + prefix + 'assets/js/nav.js?v=' + NAV_VERSION + '" data-root="' + prefix + '" data-index="' + SEARCH_VERSION + '" defer></script>\n' +
    '<!-- Static HTML generated by tools/build-static.cjs ' + BUILD_VERSION + ' -->\n</body>\n</html>\n';
}

function newBadge(item) {
  return '<span class="new-badge" data-published-at="' + esc(item.publishedAt || "") + '" hidden aria-label="새 글" title="최초 발행일부터 7일간 표시">NEW</span>';
}

function postCard(post, prefix = "") {
  const category = categoriesOf(post)[0];
  const thumbnail = post.thumbnail ? '<a href="' + prefix + 'posts/' + esc(post.slug) + '.html" tabindex="-1" aria-hidden="true"><img src="' + prefix + esc(post.thumbnail) + '" alt="" width="1200" height="675" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;border-radius:8px;margin-bottom:16px"></a>' : '';
  return '<article class="card">' + thumbnail + '<div class="tag-row"><span class="tag">' + esc(post.grade) + '</span><span class="tag">' + esc(post.subject) + '</span><span class="tag accent">' + esc(post.track) + '</span></div>' +
    '<h3><a href="' + prefix + 'posts/' + esc(post.slug) + '.html">' + esc(post.title) + '</a>' + newBadge(post) + '</h3>' +
    '<div class="card-footer"><span>' + esc(category ? category.name : "탐구 글") + '</span><a class="button" href="' + prefix + 'posts/' + esc(post.slug) + '.html">읽기</a></div></article>';
}

function columnCard(column, prefix = "") {
  const thumbnail = column.thumbnail ? '<a href="' + prefix + 'columns/' + esc(column.slug) + '.html" tabindex="-1" aria-hidden="true"><img src="' + prefix + esc(column.thumbnail) + '" alt="" width="1200" height="675" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;border-radius:8px;margin-bottom:16px"></a>' : '';
  return '<article class="card">' + thumbnail + '<span class="tag accent">' + (column.kind === "issue" ? "입시·교육 이슈" : "작성 칼럼") + '</span><h3><a href="' + prefix + 'columns/' + esc(column.slug) + '.html">' + esc(column.title) + '</a>' + newBadge(column) + '</h3>' +
    '<div class="card-footer"><span>' + esc(cleanDate(column)) + '</span><a class="button" href="' + prefix + 'columns/' + esc(column.slug) + '.html">읽기</a></div></article>';
}

// Long lists stay complete in the HTML (crawlable links) and are paged client-side; #<id>-<n> keeps the page across back navigation.
const PAGE_SIZE = 12;
// cls picks the list style ("grid" cards or "post-rows"); force keeps the pager even for short lists (filtered lists).
function pagedGrid(id, cards, cls = "grid", force = false, size = PAGE_SIZE) {
  if (!force && cards.length <= size) return '<div class="' + cls + '">' + cards.join("") + '</div>';
  return '<div class="' + cls + '" id="' + id + '-list" data-page-size="' + size + '">' + cards.join("") + '</div><nav class="pager" aria-label="목록 페이지"></nav>';
}
// Items with data-out (set by a filter) are skipped; a filter dispatches "pager:refresh" on the list to re-page from 1.
const PAGER_SCRIPT = '<script>document.querySelectorAll("[data-page-size]").forEach(function (grid) {' +
  'var size = +grid.dataset.pageSize, pages = 1, nav = grid.nextElementSibling, key = "#" + grid.id + "-";' +
  'function button(label, page, current) { var b = document.createElement("button"); b.type = "button"; b.textContent = label; b.disabled = page < 1 || page > pages; if (current) b.setAttribute("aria-current", "page"); b.addEventListener("click", function () { show(page); history.replaceState(null, "", key + page); grid.scrollIntoView({ block: "start" }); }); return b; }' +
  'function show(page) { var cards = [].filter.call(grid.children, function (c) { c.hidden = true; return !c.hasAttribute("data-out"); }); pages = Math.max(1, Math.ceil(cards.length / size)); page = Math.min(Math.max(page || 1, 1), pages); for (var i = 0; i < cards.length; i++) cards[i].hidden = Math.floor(i / size) + 1 !== page; nav.hidden = pages < 2; nav.textContent = ""; nav.appendChild(button("이전", page - 1)); var last = 0;' +
  'for (var p = 1; p <= pages; p++) { if (p !== 1 && p !== pages && Math.abs(p - page) > 2) continue; if (p - last > 1) { var gap = document.createElement("span"); gap.textContent = "…"; nav.appendChild(gap); } nav.appendChild(button(String(p), p, p === page)); last = p; }' +
  'nav.appendChild(button("다음", page + 1)); }' +
  'grid.addEventListener("pager:refresh", function () { show(1); });' +
  'var hash = location.hash.indexOf(key) === 0 ? parseInt(location.hash.slice(key.length), 10) : 0; show(hash); if (hash) grid.scrollIntoView({ block: "start" }); });</script>';

function listBlock(title, items) {
  if (!Array.isArray(items) || !items.length) return "";
  return '<h2>' + esc(title) + '</h2><ul>' + items.map((item) => '<li>' + esc(item) + '</li>').join("") + '</ul>';
}

function postFaq(post) {
  if (Array.isArray(post.faq) && post.faq.length) return post.faq;
  return (post.interviewQuestions || []).slice(0, 2).concat((post.followUpQuestions || []).slice(0, 1)).map((question) => ({
    question,
    answer: "보고서의 교과 개념, 자료 선택 이유, 한계와 보완 방향을 연결해 본인의 말로 설명하는 것이 좋습니다."
  }));
}

function postComparisons(post) {
  if (Array.isArray(post.comparisons) && post.comparisons.length) return post.comparisons;
  const labels = ["주제와 표현", "탐구 과정", "결론과 면접"];
  const common = post.avoidExpressions || [];
  const recommended = post.keyPoints || [];
  return labels.map((label, index) => ({ label, common: common[index] || "근거 없이 넓고 단정적으로 작성", recommended: recommended[index] || "교과 개념과 근거를 바탕으로 구체적으로 작성" }));
}

function renderComparison(items) {
  return '<section class="comparison-section"><h2>흔한 작성 방식과 권장 기준</h2><div class="comparison-table" role="table"><div class="comparison-row comparison-head" role="row"><strong role="columnheader">비교 항목</strong><strong role="columnheader">흔한 방식</strong><strong role="columnheader">권장 기준</strong></div>' + items.map((item) => '<div class="comparison-row" role="row"><strong role="cell">' + esc(item.label) + '</strong><span role="cell">' + esc(item.common) + '</span><span role="cell">' + esc(item.recommended) + '</span></div>').join("") + '</div></section>';
}

function renderPostExtras(post) {
  const faq = postFaq(post);
  const bodyQuestions = Array.isArray(post.bodyQuestions) && post.bodyQuestions.length ? post.bodyQuestions : faq.slice(0, 3);
  const writingSteps = Array.isArray(post.writingSteps) && post.writingSteps.length ? post.writingSteps : (post.reportFlow || []).slice(0, 5).map((title) => ({ title, description: "이 단계에서 선택한 이유, 사용한 근거, 확인한 한계를 구체적으로 기록합니다." }));
  const briefing = Array.isArray(post.briefingPoints) && post.briefingPoints.length ? post.briefingPoints : (post.keyPoints || []).slice(0, 3);
  const mistakes = post.commonMistakes || post.avoidExpressions || [];
  const checklist = post.checklist || post.reportFlow || [];
  const tags = Array.isArray(post.tags) && post.tags.length ? post.tags : [post.grade, post.subject, post.track].filter(Boolean);
  return '<section class="briefing-box"><h2>브리핑 포인트</h2><ul class="list">' + briefing.map((item) => '<li>' + esc(item) + '</li>').join("") + '</ul></section>' +
    renderComparison(postComparisons(post)) +
    '<section class="body-questions"><h2>질문으로 점검하기</h2>' + bodyQuestions.map((item) => '<article><h3>Q. ' + esc(item.question) + '</h3><p>' + esc(item.answer) + '</p></article>').join("") + '</section>' +
    '<section class="writing-steps"><h2>단계별 작성 공식</h2><ol>' + writingSteps.map((item) => '<li><strong>' + esc(item.title) + '</strong><p>' + esc(item.description) + '</p></li>').join("") + '</ol></section>' +
    listBlock("탐구보고서 흐름", post.reportFlow) + listBlock("세특 연결 포인트", post.studentRecordPoints) +
    '<h2>서류기반면접 예상 질문</h2><div class="question-box"><ul>' + (post.interviewQuestions || []).map((item) => '<li>' + esc(item) + '</li>').join("") + '</ul></div>' +
    '<h2>꼬리질문 대비</h2><div class="question-box"><ul>' + (post.followUpQuestions || []).map((item) => '<li>' + esc(item) + '</li>').join("") + '</ul></div>' +
    '<h2>초보자가 자주 하는 실수</h2><ul class="warning-list">' + mistakes.map((item) => '<li><span aria-hidden="true">!</span>' + esc(item) + '</li>').join("") + '</ul>' +
    '<h2>체크리스트</h2><ul class="check-list">' + checklist.map((item) => '<li><span aria-hidden="true">✓</span>' + esc(item) + '</li>').join("") + '</ul>' +
    '<div class="article-tags">' + tags.map((tag) => '<span class="tag">' + esc(tag) + '</span>').join("") + '</div>' +
    '<section class="faq-list"><h2>자주 묻는 질문</h2>' + faq.map((item) => '<details><summary>' + esc(item.question) + '</summary><p>' + esc(item.answer) + '</p></details>').join("") + '</section>';
}

function articleSchema(item, url, type = "Article", image = null) {
  return { "@context": "https://schema.org", "@type": type, headline: item.title, description: item.summary || "", image: SITE_URL + "/" + (image || config.shareImage), datePublished: item.publishedAt, dateModified: cleanDate(item), author: { "@type": "Organization", name: item.authorName || config.ownerName }, publisher: { "@type": "Organization", name: config.name, url: SITE_URL }, mainEntityOfPage: url, url };
}

function breadcrumbSchema(names) {
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: names.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url })) };
}

function faqSchema(items) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map((item) => ({ "@type": "Question", name: item.question, acceptedAnswer: { "@type": "Answer", text: item.answer } })) };
}

function bookCard(book) {
  const meta = bookMeta[book.title] || {};
  return '<article class="book-card">' +
    (meta.image ? '<img class="book-cover" src="' + esc(meta.image) + '" alt="《' + esc(book.title) + '》 표지" width="56" height="80" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '') +
    '<div><span class="book-label">' + esc(book.label) + '</span><h3>《' + esc(book.title) + '》</h3>' +
    (meta.link ? '<a class="book-link" href="' + esc(meta.link) + '" rel="noopener" target="_blank">책 정보</a>' : '') + '</div></article>';
}

// Short labels match the header menu; only categories that contain a reading post become filters.
const BOOK_FILTERS = { "grade-guide": "학년별", "subject-guide": "과목별", "track-guide": "진로·계열별", "topic-examples": "주제 예시", "student-record": "세특 연결", "interview": "면접 대비" };

// SNS share: icon buttons. Naver/Band/Facebook/X are plain links (work without JS); share.js enables
// KakaoTalk (phone share sheet, or link copy on desktop), link copy and the native "more" sheet.
const SHARE_ICONS = {
  kakao: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5C6.5 3.5 2 7 2 11.3c0 2.8 1.9 5.2 4.7 6.6l-1 3.6c-.1.4.3.7.6.5l4.3-2.8c.5.1.9.1 1.4.1 5.5 0 10-3.5 10-7.9S17.5 3.5 12 3.5z" fill="currentColor"/></svg>',
  naver: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.6 12.6 8.1 2H2v20h6.4V11.4L15.9 22H22V2h-6.4z" fill="currentColor"/></svg>',
  band: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h3.6v6.2A5.4 5.4 0 0 1 13.8 8C17 8 19.5 10.6 19.5 14.5S17 21 13.8 21c-1.4 0-2.6-.5-3.4-1.4V20.7H7zm6.1 8.2c-1.6 0-2.6 1.3-2.6 3.3s1 3.3 2.6 3.3 2.7-1.3 2.7-3.3-1.1-3.3-2.7-3.3z" fill="currentColor"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13.5 22v-8.2h2.8l.4-3.3h-3.2V8.4c0-.9.3-1.6 1.6-1.6h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.3h2.8V22z" fill="currentColor"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.3l-4.9-6.4L5.3 21H2.2l7.2-8.3L1.7 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.5z" fill="currentColor"/></svg>',
  link: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.6 13.4a4 4 0 0 0 5.7 0l3.5-3.5a4 4 0 0 0-5.7-5.7l-1.2 1.2M13.4 10.6a4 4 0 0 0-5.7 0l-3.5 3.5a4 4 0 0 0 5.7 5.7l1.2-1.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  more: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="2.6" fill="currentColor"/><circle cx="6" cy="12" r="2.6" fill="currentColor"/><circle cx="18" cy="19" r="2.6" fill="currentColor"/><path d="m8.3 10.8 7.4-4.4M8.3 13.2l7.4 4.4" stroke="currentColor" stroke-width="1.8"/></svg>'
};
function shareBar(url, title, label = "") {
  const u = encodeURIComponent(url);
  const link = (cls, href, name) => '<a class="share-btn share-' + cls + '" href="' + esc(href) + '" target="_blank" rel="noopener" aria-label="' + name + '로 공유 (새 창)" title="' + name + '">' + SHARE_ICONS[cls] + '</a>';
  const button = (cls, name) => '<button type="button" class="share-btn share-' + cls + '" aria-label="' + name + '" title="' + name + '" hidden>' + SHARE_ICONS[cls] + '</button>';
  return '<div class="share-bar" data-share-url="' + esc(url) + '" data-share-title="' + esc(title) + '">' + (label ? '<p class="share-label">' + esc(label) + '</p>' : '') +
    '<div class="share-actions"><span class="share-tag" aria-hidden="true">SHARE</span>' + button("kakao", "카카오톡으로 공유") +
    link("naver", "https://share.naver.com/web/shareView?url=" + u + "&title=" + encodeURIComponent(title), "네이버") +
    link("band", "https://band.us/plugin/share?body=" + encodeURIComponent(title + "\n" + url) + "&route=" + u, "네이버 밴드") +
    link("facebook", "https://www.facebook.com/sharer/sharer.php?u=" + u, "페이스북") +
    link("x", "https://twitter.com/intent/tweet?text=" + encodeURIComponent(title) + "&url=" + u, "X") +
    button("link", "링크 복사") + button("more", "다른 앱으로 공유") +
    '</div><p class="share-status" role="status" aria-live="polite"></p></div>';
}

// Builds the table of contents from the body's h2 headings so TOC links always match the text. The body must stay
// byte-identical (test-site-integrity), so the ids for headings without one are set by the page script in the same order.
function withHeadingIds(html) {
  const toc = [];
  let n = 0;
  html.replace(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/g, (match, attrs, inner) => {
    let id = (attrs.match(/\bid="([^"]+)"/) || [])[1];
    if (!id) { id = "toc-" + (++n); attrs += ' id="' + id + '"'; }
    const text = inner.replace(/<[^>]+>/g, "").replace(/^\s*\d+[.)]\s+/, "").replace(/\s+/g, " ").trim();
    if (text) toc.push({ id, text });
    return match;
  });
  return { html, toc };
}

// Sidebar: the course this post belongs to, with the current lesson marked.
function courseAside(post) {
  const course = classOfPost.get(post.slug);
  if (!course) return "";
  return '<section class="aside-course"><h2>이 글 다음 배우기</h2><a class="aside-course-title" href="../classes/' + esc(course.slug) + '.html">' + esc(course.title) + '</a>' +
    '<p class="aside-course-meta">' + esc(course.level) + ' 코스 · ' + course.lessons.length + '편</p><ol class="aside-course-list">' +
    course.lessons.map((slug, index) => {
      const item = postBySlug.get(slug);
      const current = slug === post.slug;
      return '<li' + (current ? ' class="is-current"' : '') + '><span class="aside-course-no">' + (index + 1) + '</span>' + (current ? '<span aria-current="page">' + esc(item.title) + '</span>' : '<a href="' + esc(slug) + '.html">' + esc(item.title) + '</a>') + '</li>';
    }).join("") + '</ol></section>';
}

// Gives body h2s their TOC ids (body text stays byte-identical) and highlights the section being read.
const TOC_SCRIPT = '<script>(function () { var n = 0; document.querySelectorAll(".post-content h2").forEach(function (h) { if (!h.id) h.id = "toc-" + (++n); }); var links = [].slice.call(document.querySelectorAll(".toc-links a")); if (!links.length || !("IntersectionObserver" in window)) return; var byId = {}; links.forEach(function (a) { byId[a.getAttribute("href").slice(1)] = a; });' +
  'var io = new IntersectionObserver(function (entries) { entries.forEach(function (e) { if (!e.isIntersecting) return; links.forEach(function (a) { a.removeAttribute("aria-current"); }); var a = byId[e.target.id]; if (a) a.setAttribute("aria-current", "location"); }); }, { rootMargin: "-90px 0px -70% 0px" });' +
  'Object.keys(byId).forEach(function (id) { var h = document.getElementById(id); if (h) io.observe(h); }); })();</script>';

function renderPost(post) {
  const canonical = SITE_URL + "/posts/" + post.slug + ".html";
  const related = (post.relatedPostSlugs || []).map((slug) => postBySlug.get(slug)).filter(Boolean);
  const category = categoriesOf(post)[0];
  const author = post.authorName || config.ownerName;
  const { html: bodyHtml, toc } = withHeadingIds((post.content || "") + (post.fullArticle ? "" : renderPostExtras(post)));
  const minutes = Math.max(1, Math.round(bodyHtml.replace(/<[^>]+>/g, "").replace(/\s+/g, "").length / 500));
  const tags = (Array.isArray(post.tags) && post.tags.length ? post.tags : [post.grade, post.subject, post.track]).filter(Boolean).slice(0, 6);
  const tocItems = toc.length >= 2 ? toc.map((item) => '<li><a href="#' + esc(item.id) + '">' + esc(item.text) + '</a></li>').join("")
    : (post.tableOfContents || []).map((item) => '<li>' + esc(String(item).replace(/^\s*\d+[.)]\s+/, '')) + '</li>').join("");
  const article = '<article class="article-layout"><div class="article-body"><header class="article-header">' +
    '<nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="index.html">탐구 글</a>' + (category ? '<span aria-hidden="true">/</span><a class="crumb-current" href="../categories/' + esc(category.slug) + '.html">' + esc(category.name) + '</a>' : '') + '</nav>' +
    '<h1>' + esc(post.title) + '</h1><p class="article-subtitle">' + esc(post.subtitle || post.summary) + '</p>' +
    '<div class="byline-row"><img class="byline-avatar" src="../assets/icons/plus-literacy.svg?v=20261016" width="44" height="44" alt=""><div><a class="byline-name" href="../author/index.html">' + esc(author) + '</a>' +
    '<p class="byline-dates"><span>게시 ' + esc(dotDate(post.publishedAt)) + '</span><span>수정 ' + esc(dotDate(cleanDate(post))) + '</span><span>약 ' + minutes + '분</span></p></div></div>' +
    '<p class="hash-tags">' + tags.map((tag) => '<span>#' + esc(String(tag).replace(/^#/, "")) + '</span>').join("") + '</p>' +
    shareBar(canonical, post.title + " | " + config.name) + '</header>' +
    '<section class="article-brief summary-box"><h2 class="brief-title">세 줄로 먼저 읽기</h2><ol class="three-lines">' + (post.summaryPoints || post.keyPoints || []).slice(0, 3).map((item, index) => '<li><span class="three-no" aria-hidden="true">' + pad2(index + 1) + '</span><span>' + esc(item) + '</span></li>').join("") + '</ol></section>' +
    '<div class="post-content">' + bodyHtml + '</div>' + classBox(post) + shareBar(canonical, post.title + " | " + config.name, "이 글이 도움이 됐다면 공유해 주세요") +
    (books.some((book) => book.postSlug === post.slug) ? '<section class="post-books"><h2>이 글에서 다룬 도서</h2><div class="book-grid">' + books.filter((book) => book.postSlug === post.slug).map(bookCard).join("") + '</div><p><a href="../books/index.html">추천도서 전체 보기</a></p></section>' : '') +
    (related.length ? '<h2>관련 글</h2><div class="grid two">' + related.map((item) => postCard(item, "../")).join("") + '</div>' : '') +
    '<div class="notice-box"><strong>운영자 안내</strong><p>이 글은 일반 교육 정보이며 특정 대학 합격·학생부 평가·면접 결과를 보장하지 않습니다. 학교와 대학의 공식 안내를 함께 확인해 주세요.</p></div>' +
    '<section class="author-box"><h2>글 작성자</h2><strong>' + esc(author) + '</strong><p>' + esc(config.ownerBio) + '</p></section></div>' +
    '<aside class="aside"><div class="aside-sticky"><section class="article-brief toc-box"><h2>목차</h2><ol class="toc-links">' + tocItems + '</ol></section>' + courseAside(post) +
    classAside("../") + '</div></aside></article>' +
    TOC_SCRIPT;
  return documentHtml({ title: post.title, description: post.summary, canonical, prefix: "../", body: article, type: "article", image: ogImage("posts", post.slug), schemas: [articleSchema(post, canonical, "Article", ogImage("posts", post.slug)), breadcrumbSchema([{ name: "홈", url: SITE_URL + "/" }, { name: "탐구 글", url: SITE_URL + "/posts/" }, { name: post.title, url: canonical }]), ...(post.fullArticle ? [] : [faqSchema(postFaq(post))])], page: "post-detail", slug: post.slug, scripts: true, ads: post.ads !== false, shareScript: true });
}

const pad2 = (n) => String(n).padStart(2, "0");
const dotDate = (value) => String(value || "").replace(/-/g, ".");
const classBySlug = new Map(classes.map((course) => [course.slug, course]));
// Prefer a resized .webp next to the generated PNG.
function classIcon(course, prefix) {
  const base = "assets/images/classes/" + course.icon.replace(/\.png$/, "");
  const rel = [base + ".webp", base + ".png"].find((file) => fs.existsSync(path.join(ROOT, file)));
  return rel ? prefix + rel : "";
}

function classCover(course, prefix, large = false) {
  const icon = classIcon(course, prefix);
  return '<div class="class-cover' + (large ? ' class-cover--large' : '') + '" aria-hidden="true"><div class="class-cover-text"><span class="class-cover-brand">탐구 클래스</span>' +
    '<span class="class-cover-group">' + esc(classGroupBySlug.get(course.group).name) + '</span><strong class="class-cover-title">' + esc(course.title) + '</strong>' +
    '<span class="class-cover-short">' + esc(course.short) + '</span><span class="class-cover-badges"><span>' + esc(course.level) + '</span><span>' + course.lessons.length + '개 글</span></span></div>' +
    (icon ? '<img src="' + icon + '" alt="" width="' + (large ? 280 : 140) + '" height="' + (large ? 280 : 140) + '" loading="lazy" decoding="async">' : '') + '</div>';
}

function classCard(course, prefix, withLessons = false) {
  const lessons = course.lessons.map((slug) => postBySlug.get(slug));
  const href = prefix + 'classes/' + esc(course.slug) + '.html';
  const search = [course.title, course.short, course.summary, classGroupBySlug.get(course.group).name, ...lessons.map((post) => post.title)].join(" ").toLowerCase();
  return '<article class="class-card" data-group="' + esc(course.group) + '" data-search="' + esc(search) + '"><a href="' + href + '" tabindex="-1">' + classCover(course, prefix) + '</a>' +
    '<p class="class-card-meta"><span>' + esc(classGroupBySlug.get(course.group).name) + '</span><span>' + esc(course.level) + ' · ' + lessons.length + '개 글</span></p>' +
    '<h3><a href="' + href + '">' + esc(course.title) + '</a></h3><p>' + esc(course.summary) + '</p>' +
    // First three lessons stay open; the rest fold under a <details> (links remain in the HTML).
    (withLessons ? (() => {
      const item = (post, index) => '<li><span>' + pad2(index + 1) + '</span><a href="' + prefix + 'posts/' + esc(post.slug) + '.html">' + esc(post.title) + '</a></li>';
      const rest = lessons.slice(3);
      return '<ol class="class-lessons">' + lessons.slice(0, 3).map(item).join("") + '</ol>' +
        (rest.length ? '<details class="class-more"><summary>' + rest.length + '편 더 보기</summary><ol class="class-lessons">' + rest.map((post, index) => item(post, index + 3)).join("") + '</ol></details>' : '');
    })() : '') + '</article>';
}

// "Where do I start?" chooser: a reader's situation -> the course (or group) that answers it.
const CLASS_STARTER = '<nav class="class-starter" aria-label="상황별로 코스 고르기"><p>지금 상황을 고르세요</p><ul>' +
  [["보고서를 처음 써요", "classes/first-research-report.html"], ["세특에 남기고 싶어요", "classes/student-record-connection.html"], ["면접이 다가와요", "classes/record-based-interview.html"], ["과목을 골라야 해요", "classes/credit-system-course-selection.html"], ["희망 계열이 정해졌어요", "classes/index.html#track"]]
    .map(([label, href]) => '<li><a href="../' + href + '">' + label + '</a></li>').join("") + '</ul></nav>';

function renderClassIndex() {
  const total = classes.reduce((sum, course) => sum + course.lessons.length, 0);
  const groups = classGroups.map((group) => {
    const list = classes.filter((course) => course.group === group.slug);
    return '<section class="class-group" id="' + esc(group.slug) + '"><div class="class-group-head"><div><h2>' + esc(group.name) + '</h2><p class="class-group-count">' + list.length + '개 코스</p></div><p>' + esc(group.description) + '</p></div>' +
      '<div class="class-grid">' + list.map((course) => classCard(course, "../", true)).join("") + '</div></section>';
  }).join("");
  const body = '<section class="section class-hero"><div class="container"><div class="class-hero-grid"><div><span class="eyebrow">탐구 클래스</span><h1>순서대로 읽고,<br><span class="accent-text">내 보고서에 써 보세요.</span></h1>' +
    '<p class="lead">흩어져 있던 탐구 글을 목적별 코스로 묶었습니다. 지금 필요한 코스를 골라 1편부터 차례대로 읽으면 주제 정하기에서 세특·면접까지 필요한 순서대로 이어집니다.</p>' +
    '<p class="class-stats"><strong>' + classes.length + '</strong> 개 코스 <strong>' + total + '</strong> 개 글</p>' +
    '</div>' + CLASS_STARTER + '</div>' +
    '<div class="class-toolbar"><div class="chip-row" role="group" aria-label="코스 분야"><button type="button" data-group="all" aria-pressed="true">전체</button>' +
    classGroups.map((group) => '<button type="button" data-group="' + esc(group.slug) + '" aria-pressed="false">' + esc(group.name) + '</button>').join("") + '</div>' +
    '<label class="search-box"><span class="sr-only">코스 검색</span><input type="search" id="class-search" placeholder="코스·주제 찾기 (예: 면접, 의대)" autocomplete="off"></label></div></div></section>' +
    '<section class="section class-list"><div class="container">' + groups + '<p class="list-empty" hidden>찾는 코스가 없습니다. 다른 낱말로 검색하거나 <a href="../posts/index.html">전체 글</a>에서 찾아보세요.</p></div></section>' +
    '<script>(function () { var input = document.getElementById("class-search"), buttons = document.querySelectorAll(".class-toolbar [data-group]"), empty = document.querySelector(".list-empty"), group = "all";' +
    'function apply() { var terms = input.value.trim().toLowerCase().split(/\\s+/).filter(Boolean), shown = 0; document.querySelectorAll(".class-group").forEach(function (section) { var n = 0; section.querySelectorAll(".class-card").forEach(function (card) { var text = card.getAttribute("data-search"); var ok = (group === "all" || card.getAttribute("data-group") === group) && terms.every(function (t) { return text.indexOf(t) >= 0; }); card.hidden = !ok; if (ok) n++; }); section.hidden = !n; shown += n; }); empty.hidden = shown > 0; }' +
    'buttons.forEach(function (b) { b.addEventListener("click", function () { group = b.getAttribute("data-group"); buttons.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); }); apply(); }); }); input.addEventListener("input", apply); })();</script>';
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: "탐구 클래스", itemListElement: classes.map((course, index) => ({ "@type": "ListItem", position: index + 1, name: course.title, url: SITE_URL + "/classes/" + course.slug + ".html" })) };
  return documentHtml({ title: "탐구 클래스", description: "탐구보고서 쓰기, 세특과 면접, 과목 선택과 대입, 계열별 탐구를 순서 있는 코스로 묶었습니다. 코스마다 읽는 순서와 적용 방법, 자주 묻는 질문을 안내합니다.", canonical: SITE_URL + "/classes/", prefix: "../", body, page: "classes", schemas: [list] });
}

function renderClass(course) {
  const canonical = SITE_URL + "/classes/" + course.slug + ".html";
  const group = classGroupBySlug.get(course.group);
  const lessons = course.lessons.map((slug) => postBySlug.get(slug));
  const faq = course.slug === RECORD_GUIDE_COURSE ? course.faq.concat(RECORD_GUIDE_FAQ) : course.faq;
  const related = classes.filter((item) => item !== course && item.group === course.group).concat(classes.filter((item) => item.group !== course.group)).slice(0, 3);
  const body = '<article class="section class-page"><div class="container class-page-inner"><p class="back-link-top"><a href="index.html">← 클래스 목록</a></p>' + classCover(course, "../", true) +
    '<p class="class-page-meta">' + esc(group.name) + ' · ' + esc(course.level) + ' · ' + lessons.length + '개 글</p><h1>' + esc(course.title) + '</h1>' + course.intro.map((text) => '<p class="class-intro">' + esc(text) + '</p>').join("") +
    '<section class="class-section"><h2>세 줄로 먼저 읽기</h2><ol class="class-three">' + course.threeLines.map((text) => '<li>' + esc(text) + '</li>').join("") + '</ol></section>' +
    (course.slug === RECORD_GUIDE_COURSE ? recordGuideBlock() : '') +
    '<section class="class-section"><h2>순서대로 읽는 글 ' + lessons.length + '편</h2><ol class="class-lesson-list">' + lessons.map((post, index) => '<li><span class="class-lesson-no" aria-hidden="true">' + pad2(index + 1) + '</span><div><p class="class-lesson-grade">' + esc(post.grade) + ' · ' + esc(post.subject) + '</p><h3><a href="../posts/' + esc(post.slug) + '.html">' + esc(post.title) + '</a></h3><p>' + esc(post.summary) + '</p></div></li>').join("") + '</ol></section>' +
    '<section class="class-section"><h2>내 보고서에 적용할 때</h2><p>' + esc(course.apply) + '</p></section>' +
    '<section class="class-section"><h2>자주 묻는 질문</h2><div class="faq-list">' + faq.map((item) => '<details><summary>' + esc(item.q) + '</summary><p>' + esc(item.a) + '</p></details>').join("") + '</div></section>' +
    shareBar(canonical, course.title + " | " + config.name, "이 코스를 친구와 함께 읽어 보세요") +
    '<section class="class-section"><h2>함께 보는 코스</h2><div class="class-grid">' + related.map((item) => classCard(item, "../")).join("") + '</div></section></div></article>';
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: course.title, itemListOrder: "https://schema.org/ItemListOrderAscending", itemListElement: lessons.map((post, index) => ({ "@type": "ListItem", position: index + 1, name: post.title, url: SITE_URL + "/posts/" + post.slug + ".html" })) };
  return documentHtml({ title: course.title + " 코스", description: course.summary, canonical, prefix: "../", body, page: "classes", slug: course.slug, image: ogImage("classes", course.slug), shareScript: true,
    schemas: [list, faqSchema(faq.map((item) => ({ question: item.q, answer: item.a }))), breadcrumbSchema([{ name: "홈", url: SITE_URL + "/" }, { name: "탐구 클래스", url: SITE_URL + "/classes/" }, { name: course.title, url: canonical }])] });
}

// Post page: where this post sits in its course, with previous/next lessons.
function classBox(post) {
  const course = classOfPost.get(post.slug);
  if (!course) return "";
  const index = course.lessons.indexOf(post.slug);
  const prev = postBySlug.get(course.lessons[index - 1]);
  const next = postBySlug.get(course.lessons[index + 1]);
  return '<section class="class-box" aria-label="탐구 클래스 안내"><p class="class-box-label">탐구 클래스 · <a href="../classes/' + esc(course.slug) + '.html">' + esc(course.title) + '</a> · ' + (index + 1) + ' / ' + course.lessons.length + '편</p><div class="class-box-nav">' +
    (prev ? '<a class="class-box-prev" href="' + esc(prev.slug) + '.html"><span>이전 글</span>' + esc(prev.title) + '</a>' : '<a class="class-box-prev" href="../classes/' + esc(course.slug) + '.html"><span>코스 소개</span>' + esc(course.title) + ' 코스 보기</a>') +
    (next ? '<a class="class-box-next" href="' + esc(next.slug) + '.html"><span>다음 글</span>' + esc(next.title) + '</a>' : '<a class="class-box-next" href="../classes/index.html"><span>코스 마지막 글</span>다른 클래스 둘러보기</a>') + '</div></section>';
}

function postRow(post, prefix, pageCategory) {
  const cats = categoriesOf(post);
  const href = prefix + 'posts/' + esc(post.slug) + '.html';
  const search = [post.title, post.summary, post.grade, post.subject, post.track, ...(post.tags || []), ...cats.map((cat) => cat.name)].join(" ").toLowerCase();
  return '<article class="post-row" data-categories="' + esc(cats.map((cat) => cat.slug).join(" ")) + '" data-search="' + esc(search) + '">' +
    (post.thumbnail ? '<a class="post-row-thumb" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + prefix + esc(post.thumbnail) + '" alt="" width="1200" height="675" loading="lazy" decoding="async"></a>' : '') +
    '<div class="post-row-body"><p class="post-row-label">' + esc(pageCategory || (cats[0] ? cats[0].name : "탐구 글")) + '</p><h2 class="post-row-title"><a href="' + href + '">' + esc(post.title) + '</a></h2><p class="post-row-summary">' + esc(post.summary) + '</p>' +
    '<p class="post-row-meta"><span>' + esc(dotDate(post.publishedAt)) + '</span><span>' + esc(post.grade) + '</span>' + newBadge(post) + '</p></div></article>';
}

function classAside(prefix) {
  return '<section class="aside-block"><h2>처음이라면 클래스부터</h2><ul class="aside-classes">' + classes.map((course) => {
    const icon = classIcon(course, prefix);
    return '<li><a href="' + prefix + 'classes/' + esc(course.slug) + '.html">' + (icon ? '<img src="' + icon + '" alt="" width="48" height="48" loading="lazy" decoding="async">' : '') + '<span><strong>' + esc(course.title) + '</strong><small>' + esc(course.level) + ' · ' + course.lessons.length + '개 글 · ' + esc(course.short) + '</small></span></a></li>';
  }).join("") + '</ul><a class="aside-more" href="' + prefix + 'classes/index.html">클래스 전체 보기 →</a></section>';
}

function renderBooks() {
  const bookPosts = [...new Set(books.map((book) => book.postSlug))].map((slug) => postBySlug.get(slug))
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)));
  const filters = Object.keys(BOOK_FILTERS).filter((slug) => bookPosts.some((post) => inCategory(post, slug)));
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: "글과 함께 고른 추천도서", itemListElement: books.map((book, index) => ({ "@type": "ListItem", position: index + 1, item: Object.assign({ "@type": "Book", name: book.title, author: book.author, publisher: book.publisher, url: SITE_URL + "/posts/" + book.postSlug + ".html" }, bookMeta[book.title] ? { isbn: bookMeta[book.title].isbn } : {}) })) };
  // Each reading post is one shelf: the post on the left, its books standing cover-out on a shelf ledge.
  const shelfBook = (book) => {
    const meta = bookMeta[book.title] || {};
    return '<li class="shelf-book">' + (meta.image ? '<img class="shelf-cover" src="' + esc(meta.image) + '" alt="《' + esc(book.title) + '》 표지" width="120" height="174" loading="lazy" decoding="async" referrerpolicy="no-referrer">' : '<span class="shelf-cover shelf-cover--blank" aria-hidden="true">' + esc(book.title) + '</span>') +
      '<p class="shelf-label">' + esc(book.label) + '</p><h3>《' + esc(book.title) + '》</h3><p class="shelf-by">' + esc(book.author) + ' · ' + esc(book.publisher) + '</p>' +
      (meta.link ? '<a class="shelf-link" href="' + esc(meta.link) + '" rel="noopener" target="_blank">책 정보</a>' : '') + '</li>';
  };
  const shelves = bookPosts.map((post) => {
    const picked = books.filter((book) => book.postSlug === post.slug);
    return '<section class="shelf-group" data-categories="' + esc(filters.filter((slug) => inCategory(post, slug)).join(" ")) + '"><div class="shelf-info">' +
      '<p class="shelf-meta">이 글에서 고른 책 ' + picked.length + '권 · ' + esc(dotDate(post.publishedAt)) + '</p>' +
      '<h2><a href="../posts/' + esc(post.slug) + '.html">' + esc(post.title) + '</a></h2><p>' + esc(post.summary) + '</p>' +
      '<a class="shelf-more" href="../posts/' + esc(post.slug) + '.html">고르는 기준과 쓰는 법 읽기</a></div><ol class="shelf">' + picked.map(shelfBook).join("") + '</ol></section>';
  });
  const body = '<section class="section books-page"><div class="container"><div class="books-head"><div><h1>추천도서</h1><p class="lead">책 제목만 나열하지 않습니다. 책마다 왜 읽는지, 어느 부분에서 어떤 질문을 찾고 어떻게 기록하는지 설명한 글과 함께 묶었습니다. 같은 제목도 판본마다 역자·쪽수가 다르니, 실제로 읽은 판의 서지와 장·쪽을 기록하세요.</p></div>' +
    '<p class="books-count"><span><strong>' + bookPosts.length + '</strong>편의 독서 글</span><span><strong>' + books.length + '</strong>권의 책</span></p></div>' +
    '<div class="chip-row book-chips" role="group" aria-label="분류로 걸러 보기"><button type="button" data-filter="all" aria-pressed="true">전체</button>' +
    filters.map((slug) => '<button type="button" data-filter="' + slug + '" aria-pressed="false">' + esc(BOOK_FILTERS[slug]) + '</button>').join("") + '</div>' +
    // Shelves are tall, so a page holds fewer of them than the card lists.
    pagedGrid("books", shelves, "shelf-list", true, 5) + '<p class="books-note">표지는 도서 검색 또는 출판사의 공개 정보를 사용합니다. 책 정보 링크에서 판본을 확인할 수 있습니다. 판본과 쪽수는 직접 읽은 책을 기준으로 확인하세요.</p></div></section>' +
    '<script>document.querySelectorAll(".book-chips button").forEach(function (button) { button.addEventListener("click", function () { var value = button.dataset.filter; document.querySelectorAll(".book-chips button").forEach(function (other) { other.setAttribute("aria-pressed", String(other === button)); }); document.querySelectorAll(".shelf-group").forEach(function (group) { group.toggleAttribute("data-out", value !== "all" && group.dataset.categories.split(" ").indexOf(value) < 0); }); document.getElementById("books-list").dispatchEvent(new Event("pager:refresh")); }); });</script>' + PAGER_SCRIPT;
  return documentHtml({ title: "추천도서", description: "생명과학·연구자 진로·패션디자인·수학 독서 글에서 고른 고등학생 추천도서입니다. 글마다 책을 고른 기준과 탐구 질문, 감상문·보고서 쓰는 법을 함께 안내합니다.", canonical: SITE_URL + "/books/", prefix: "../", body, page: "books", schemas: [list] });
}

function renderColumn(column) {
  const canonical = SITE_URL + "/columns/" + column.slug + ".html";
  const related = (column.relatedPostSlugs || []).map((slug) => postBySlug.get(slug)).filter(Boolean);
  const author = column.authorName || config.ownerName;
  const issue = column.kind === "issue";
  const { html: bodyHtml, toc } = withHeadingIds(column.content || "");
  const minutes = Math.max(1, Math.round(bodyHtml.replace(/<[^>]+>/g, "").replace(/\s+/g, "").length / 500));
  const tags = (column.tags || []).filter(Boolean).slice(0, 6);
  const shareTitle = column.title + " | " + config.name;
  const article = '<article class="article-layout"><div class="article-body"><header class="article-header">' +
    '<nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="index.html">칼럼·이슈</a><span aria-hidden="true">/</span><a class="crumb-current" href="index.html#' + (issue ? "issues" : "writing") + '">' + (issue ? "입시·교육 이슈" : "작성 칼럼") + '</a></nav>' +
    '<h1>' + esc(column.title) + '</h1><p class="article-subtitle">' + esc(column.subtitle || column.summary) + '</p>' +
    '<div class="byline-row"><img class="byline-avatar" src="../assets/icons/plus-literacy.svg?v=20261016" width="44" height="44" alt=""><div><a class="byline-name" href="../author/index.html">' + esc(author) + '</a>' +
    '<p class="byline-dates"><span>게시 ' + esc(dotDate(column.publishedAt)) + '</span><span>수정 ' + esc(dotDate(cleanDate(column))) + '</span><span>약 ' + minutes + '분</span></p></div></div>' +
    (tags.length ? '<p class="hash-tags">' + tags.map((tag) => '<span>#' + esc(String(tag).replace(/^#/, "")) + '</span>').join("") + '</p>' : '') +
    shareBar(canonical, shareTitle) + '</header>' +
    '<div class="post-content">' + bodyHtml + '</div>' + shareBar(canonical, shareTitle, "이 글이 도움이 됐다면 공유해 주세요") +
    (related.length ? '<h2>함께 볼 탐구 글</h2><div class="grid two">' + related.map((item) => postCard(item, "../")).join("") + '</div>' : '') +
    '<div class="notice-box"><strong>칼럼 안내</strong><p>이 칼럼은 운영자의 관점과 일반 교육 정보를 담고 있으며 특정 대학 합격이나 평가 결과를 보장하지 않습니다.</p></div>' +
    '<section class="author-box"><h2>글 작성자</h2><strong>' + esc(author) + '</strong><p>' + esc(config.ownerBio) + '</p></section>' +
    '<p class="back-link"><a href="index.html">← 칼럼 목록으로 돌아가기</a></p></div>' +
    '<aside class="aside"><div class="aside-sticky">' + (toc.length >= 2 ? '<section class="article-brief toc-box"><h2>목차</h2><ol class="toc-links">' + toc.map((item) => '<li><a href="#' + esc(item.id) + '">' + esc(item.text) + '</a></li>').join("") + '</ol></section>' : '') +
    classAside("../") + '</div></aside></article>' + TOC_SCRIPT;
  return documentHtml({ title: column.title, description: column.summary, canonical, prefix: "../", body: article, type: "article", image: ogImage("columns", column.slug), schemas: [articleSchema(column, canonical, "BlogPosting", ogImage("columns", column.slug)), breadcrumbSchema([{ name: "홈", url: SITE_URL + "/" }, { name: "칼럼", url: SITE_URL + "/columns/" }, { name: column.title, url: canonical }])], page: "column-detail", slug: column.slug, scripts: true, ads: column.ads !== false, shareScript: true });
}

// Landing (structure after riroschool.kr): banner hero, menu cards, topic marquee, card carousels, two-column lists.
function homeCarousel(label, cards) {
  return '<div class="carousel" role="region" aria-label="' + esc(label) + '"><button type="button" class="carousel-btn" data-dir="-1" aria-label="이전 카드">&#8249;</button>' +
    '<div class="carousel-track">' + cards + '</div><button type="button" class="carousel-btn" data-dir="1" aria-label="다음 카드">&#8250;</button></div>';
}

function renderHome() {
  const newest = sortNewest(publishedPosts).slice(0, 9);
  // Skip posts already in the newest carousel so the two carousels never repeat cards.
  const featured = sortNewest(publishedPosts.filter((item) => item.featured && !newest.includes(item))).slice(0, 8);
  const writingCols = sortNewest(publishedColumns.filter((item) => item.kind !== "issue")).slice(0, 4);
  const issues = sortNewest(publishedColumns.filter((item) => item.kind === "issue")).slice(0, 4);
  const icon = (slug) => classIcon(classBySlug.get(slug), "");
  const topic = (post) => { const text = String(post.title).split(/[:?]/)[0].trim(); return text.length > 24 ? text.slice(0, 23) + "…" : text; };
  const topics = sortNewest(publishedPosts).map((post) => '<a class="topic-pill" href="posts/' + esc(post.slug) + '.html">#' + esc(topic(post)) + '</a>');
  const half = Math.ceil(topics.length / 2);
  // The track repeats its pills once (hidden from assistive tech) so the CSS loop has no gap.
  const marquee = (pills, reverse) => '<div class="marquee' + (reverse ? ' marquee--reverse' : '') + '"><div class="marquee-track">' + pills.join("") + '<span class="marquee-copy" aria-hidden="true">' + pills.join("").replace(/<a /g, '<a tabindex="-1" ') + '</span></div></div>';
  const listBlockHtml = (title, href, items) => '<section class="list-block"><div class="list-block-head"><h2>' + title + '</h2><a href="' + href + '" aria-label="' + title + ' 더보기">+</a></div><ul>' +
    items.map((item) => '<li><a href="columns/' + esc(item.slug) + '.html">' + esc(item.title) + '</a><span>' + esc(dotDate(item.publishedAt)) + '</span></li>').join("") + '</ul></section>';
  const center = (title, lead) => '<div class="section-title-center"><h2>' + title + '</h2><p>' + lead + '</p></div>';
  const body = '<section class="landing-hero"><div class="container"><div class="hero-banner"><div class="hero-banner-text"><span class="eyebrow">고교학점제 탐구 설계</span>' +
    '<h1>과목 선택에서 탐구보고서·세특·대입 면접까지</h1><p class="hero-lead">' + esc(config.description) + '</p>' +
    '<p class="hero-note"><strong>결과를 꾸미는 대신, 질문·자료·수정 과정을 남기세요.</strong> 면접 반영 전형에서는 답변이 최종 평가에 영향을 줄 수 있습니다. 본인이 설명할 수 있는 학습 근거를 차근차근 준비하도록 돕습니다.</p>' +
    '<div class="hero-actions"><a class="pill-button primary" href="classes/index.html">탐구 클래스 시작하기 →</a><a class="pill-button" href="posts/research-report-first-time-writing-guide.html">보고서 처음 쓰기</a><a class="pill-button" href="posts/grade-3-interview-ready-report.html">대입 면접 준비하기</a></div>' +
    '<p class="hero-stats"><span><strong>' + publishedPosts.length + '</strong>편 탐구 글</span><span><strong>' + classes.length + '</strong>개 코스</span><span><strong>' + publishedColumns.length + '</strong>편 칼럼·이슈</span></p></div>' +
    '<div class="hero-banner-art" aria-hidden="true"><img class="float-a" src="' + icon("first-research-report") + '" alt="" width="220" height="220"><img class="float-b" src="' + icon("record-based-interview") + '" alt="" width="150" height="150"><img class="float-c" src="' + icon("student-record-connection") + '" alt="" width="130" height="130"></div></div></div></section>' +
    '<section class="section landing-features"><div class="container">' + center("무엇부터 볼까요?", "지금 필요한 메뉴로 바로 이동하세요.") + '<div class="feature-grid">' +
    '<a class="feature-card feature-card--main" href="classes/index.html"><span class="feature-kicker">처음이라면 여기서부터</span><strong>탐구 클래스</strong><ul><li>흩어진 글을 목적별 코스 ' + classes.length + '개로 묶었습니다</li><li>1편부터 순서대로 읽으면 주제부터 면접까지</li><li>코스마다 적용법과 자주 묻는 질문</li></ul><span class="feature-more">클래스 보기 →</span><img src="' + icon("first-research-report") + '" alt="" width="150" height="150" loading="lazy"></a>' +
    '<a class="feature-card" href="posts/index.html"><strong>탐구 글</strong><span>주제·과목·학년별로 찾는 실전 가이드 ' + publishedPosts.length + '편</span><img src="' + icon("deeper-analysis-writing") + '" alt="" width="96" height="96" loading="lazy"><span class="feature-more">더보기</span></a>' +
    '<a class="feature-card" href="columns/index.html"><strong>칼럼·이슈</strong><span>작성 관점과 입시·교육 발표 해설 ' + publishedColumns.length + '편</span><img src="' + icon("humanities-social-inquiry") + '" alt="" width="96" height="96" loading="lazy"><span class="feature-more">더보기</span></a>' +
    '<a class="feature-card" href="books/index.html"><strong>추천도서</strong><span>독서 글에서 고른 책과 기록하는 법</span><img src="' + icon("reading-inquiry") + '" alt="" width="96" height="96" loading="lazy"><span class="feature-more">더보기</span></a></div></div></section>' +
    '<section class="section landing-topics"><div class="container">' + center("이런 주제를 다룹니다", "관심 있는 주제를 눌러 바로 읽어 보세요.") + '</div>' + marquee(topics.slice(0, half), false) + marquee(topics.slice(half), true) +
    '<div class="container landing-cta"><a class="pill-button primary" href="posts/index.html">탐구 글 전체 보기</a></div></section>' +
    '<section class="section landing-band"><div class="container">' + center("최신 탐구 글", "최근 추가하거나 보완한 탐구·면접 가이드입니다.") + homeCarousel("최신 탐구 글", newest.map((item) => postCard(item)).join("")) + '</div></section>' +
    '<section class="section"><div class="container">' + center("탐구 클래스", "흩어진 글을 목적별 코스로 묶었습니다. 지금 필요한 코스를 골라 1편부터 순서대로 읽어 보세요.") + '<div class="class-grid">' + ["first-research-report", "student-record-connection", "record-based-interview"].map((slug) => classCard(classBySlug.get(slug), "")).join("") + '</div><div class="landing-cta"><a class="pill-button" href="classes/index.html">클래스 전체 보기</a></div></div></section>' +
    (featured.length ? '<section class="section landing-band landing-band--soft"><div class="container">' + center("먼저 읽어 볼 글", "탐구보고서를 처음 설계할 때 먼저 읽어볼 글입니다.") + homeCarousel("먼저 읽어 볼 글", featured.map((item) => postCard(item)).join("")) + '</div></section>' : '') +
    '<section class="section"><div class="container list-blocks">' + listBlockHtml("탐구보고서 작성 칼럼", "columns/index.html#writing", writingCols) + (issues.length ? listBlockHtml("입시·교육 이슈 해설", "columns/index.html#issues", issues) : '') + '</div></section>' +
    '<section class="section chain-section"><div class="container"><h2>고교학점제·탐구보고서·대입 면접, 왜 연결해서 준비하나요?</h2><ol class="chain">' +
    '<li class="chain-step"><div class="chain-head"><span class="chain-no" aria-hidden="true">1</span><img src="' + icon("credit-system-course-selection") + '" alt="" width="88" height="88" loading="lazy"></div><h3>과목 선택은 탐구의 출발점</h3><p>희망 전공 이름만 따라가기보다 학교에서 배울 수 있는 개념과 수업 과제를 먼저 확인하세요. 과목을 선택한 이유가 실제 질문과 분석 방법으로 이어지는지 점검합니다.</p><a class="chain-link" href="posts/grade-2-subject-based-report.html">선택과목에서 탐구 질문 찾기</a></li>' +
    '<li class="chain-step"><div class="chain-head"><span class="chain-no" aria-hidden="true">2</span><img src="' + icon("first-research-report") + '" alt="" width="88" height="88" loading="lazy"></div><h3>탐구보고서는 학습 과정의 근거</h3><p>모든 대학·전형이 탐구보고서를 별도로 평가하는 것은 아닙니다. 보고서의 질문·분석·수정 흔적을 수업에서 설명하고, 기록된 활동을 면접에서 복기하는 자료로 활용합니다. 학생부 기록은 담당 교사의 관찰과 학교 기준에 따릅니다.</p><a class="chain-link" href="posts/student-record-natural-connection.html">보고서와 세특을 정직하게 연결하기</a></li>' +
    '<li class="chain-step"><div class="chain-head"><span class="chain-no" aria-hidden="true">3</span><img src="' + icon("record-based-interview") + '" alt="" width="88" height="88" loading="lazy"></div><h3>면접은 외운 문장보다 설명 가능한 근거</h3><p>서류기반면접에서는 본인의 기록을 설명하는 연습이 필요합니다. 제시문 면접이나 면접 없는 전형과 구분하고, 해당 대학의 모집요강부터 확인하세요.</p><a class="chain-link" href="posts/interview-follow-up-checklist.html">꼬리질문에서 막힌 근거 보완하기</a></li></ol>' +
    '<aside class="case-slip"><div class="case-figure"><p class="case-label"><strong>공식 전형 사례 · 확인일 2026-10-14</strong></p><p class="case-title">서울대학교 2027학년도 수시 지역균형전형 2단계</p>' +
    '<div class="ratio-bar" role="img" aria-label="2단계 합산 비율: 1단계 성적 70, 면접 30"><span class="ratio-a" style="flex:70">1단계 성적 <b>70</b></span><span class="ratio-b" style="flex:30">면접 <b>30</b></span></div></div>' +
    '<div class="case-text"><p>서울대학교 2027학년도 수시 지역균형전형은 2단계에서 1단계 성적 70과 면접 30을 합산합니다. 면접이 실제 전형요소인 사례이며, 탐구보고서 점수가 30이라는 뜻은 아닙니다. 이 비율을 다른 대학이나 2028학년도에 그대로 적용하지 마세요. 수능 최저학력기준과 모집단위별 조건도 함께 확인해야 합니다. <a href="https://admission.snu.ac.kr/materials/guide_movie/admission_guide">서울대학교 입학본부 공식 안내</a></p>' +
    '<p>2028 대입의 교육과정·수능 변화는 <a href="https://www.moe.go.kr/boardCnts/viewRenew.do?boardID=294&amp;boardSeq=103113&amp;lev=0&amp;m=020402&amp;opType=N&amp;page=1">교육부의 2028 대입 준비 안내</a>에서 출발하고, 실제 지원 학년의 대학 모집요강을 다시 확인하세요.</p></div></aside></div></section>' +
    '<section class="section ask-section"><div class="container"><h2>지금 막힌 질문에서 시작하세요</h2><div class="ask-grid">' +
    '<a class="ask" href="posts/grade-3-interview-ready-report.html"><h3>보고서가 면접용 근거로 정리되지 않나요?</h3><p>한 장 활동 복기표와 설명용 답변 수정 예시로 보고서의 위치를 답변에 연결합니다.</p><span class="ask-route">고3 보고서 → 면접 준비</span></a>' +
    '<a class="ask" href="posts/student-record-natural-connection.html"><h3>세특에 무엇을 보여줘야 할지 막막한가요?</h3><p>완성된 교사 기록을 대신 쓰지 않고 질문·행동·산출물·수정 흔적을 수업에서 전달할 준비를 합니다.</p><span class="ask-route">활동 → 세특의 관찰 근거</span></a>' +
    '<a class="ask" href="posts/interview-follow-up-checklist.html"><h3>꼬리질문에 답이 막히나요?</h3><p>자료 선택·방법의 한계·본인 역할을 구분하고, 답을 모를 때 확인할 근거와 수정 방향을 정합니다.</p><span class="ask-route">꼬리질문 점검표</span></a>' +
    '<a class="ask" href="posts/research-report-evaluation-rubric.html"><h3>보고서를 무엇부터 고쳐야 하나요?</h3><p>대학 공식 평가표가 아닌 자체 점검 기준으로 근거가 부족한 문장을 찾고 수정 순서를 정합니다.</p><span class="ask-route">탐구보고서 자체 점검 루브릭</span></a></div></div></section>';
  const websiteSchema = { "@context": "https://schema.org", "@type": "WebSite", name: config.name, url: SITE_URL, description: config.description, inLanguage: "ko-KR" };
  return documentHtml({ title: config.homeTitle, description: config.description, canonical: SITE_URL + "/", body, schemas: [websiteSchema], naver: true, page: "home", scripts: true, ads: config.homeAds !== false });
}

function renderPostIndex() {
  const list = sortNewest(publishedPosts);
  const featured = sortNewest(publishedPosts.filter((item) => item.featured)).slice(0, 5);
  const body = '<section class="section compact list-hero"><div class="container"><h1>탐구 글 ' + list.length + '편</h1>' +
    '<p class="lead">학년, 과목, 진로·계열, 세특, 서류기반면접 준비 흐름에 맞춰 쓴 실전 가이드입니다. 제목·요약·학년·과목에서 찾고, 무엇부터 읽을지 막막하면 <a href="../classes/index.html">탐구 클래스</a>에서 순서대로 읽을 코스를 고르세요.</p>' +
    '<label class="search-box search-box--wide"><span class="sr-only">글 검색</span><input type="search" id="post-search" placeholder="예: 서론, 세특, 면접, 생명과학" autocomplete="off"></label>' +
    '<div class="chip-row post-chips" role="group" aria-label="분류로 걸러 보기"><button type="button" data-cat="all" aria-pressed="true">전체</button>' +
    indexableCategories.map((cat) => '<button type="button" data-cat="' + esc(cat.slug) + '" aria-pressed="false">' + esc(cat.name) + '</button>').join("") + '</div></div></section>' +
    '<section class="section list-section"><div class="container list-layout"><div class="list-main"><p class="list-count"><span id="post-count-label">전체</span> <strong id="post-count">' + list.length + '</strong>편</p>' +
    pagedGrid("posts", list.map((item) => postRow(item, "../")), "post-rows", true) + '<p class="list-empty" hidden>찾는 글이 없습니다. 다른 낱말로 검색하거나 분류를 바꿔 보세요.</p></div>' +
    '<aside class="list-aside">' + classAside("../") + (featured.length ? '<section class="aside-block"><h2>먼저 읽어 볼 글</h2><ol class="aside-rank">' + featured.map((item) => '<li><a href="' + esc(item.slug) + '.html">' + esc(item.title) + '</a></li>').join("") + '</ol></section>' : '') + '</aside></div></section>' +
    PAGER_SCRIPT +
    '<script>(function () { var list = document.getElementById("posts-list"), input = document.getElementById("post-search"), count = document.getElementById("post-count"), label = document.getElementById("post-count-label"), empty = document.querySelector(".list-empty"), chips = document.querySelectorAll(".post-chips button"), cat = "all";' +
    'function apply() { var terms = input.value.trim().toLowerCase().split(/\\s+/).filter(Boolean), n = 0; [].forEach.call(list.children, function (row) { var text = row.getAttribute("data-search"); var ok = (cat === "all" || row.getAttribute("data-categories").split(" ").indexOf(cat) >= 0) && terms.every(function (t) { return text.indexOf(t) >= 0; }); if (ok) { row.removeAttribute("data-out"); n++; } else row.setAttribute("data-out", ""); }); count.textContent = n; empty.hidden = n > 0; list.dispatchEvent(new Event("pager:refresh")); }' +
    'chips.forEach(function (b) { b.addEventListener("click", function () { cat = b.getAttribute("data-cat"); chips.forEach(function (o) { o.setAttribute("aria-pressed", String(o === b)); }); label.textContent = b.textContent; apply(); }); }); input.addEventListener("input", apply); })();</script>';
  return documentHtml({ title: "탐구보고서 작성 가이드 전체 글", description: "고교학점제 탐구보고서, 세특, 서류기반면접 준비 글 전체 목록입니다.", canonical: SITE_URL + "/posts/", prefix: "../", body, page: "posts", scripts: true });
}

// Category index: one card per category with its icon, post count, three newest posts and a link to all.
const CATEGORY_ICONS = { "grade-guide": "first-research-report", "subject-guide": "science-math-inquiry", "track-guide": "engineering-ai-data-inquiry", "topic-examples": "reading-inquiry", "student-record": "student-record-connection", "interview": "record-based-interview", "credit-system": "credit-system-course-selection" };
const CATEGORY_ORDER = ["grade-guide", "subject-guide", "track-guide", "topic-examples", "student-record", "interview", "credit-system"];
function renderCategoryIndex() {
  const ordered = indexableCategories.slice().sort((x, y) => (CATEGORY_ORDER.indexOf(x.slug) + 99) % 99 - (CATEGORY_ORDER.indexOf(y.slug) + 99) % 99);
  const cards = '<div class="cat-grid">' + ordered.map((category) => {
    const list = sortNewest(publishedPosts.filter((post) => inCategory(post, category.slug)));
    const iconCourse = classBySlug.get(CATEGORY_ICONS[category.slug]);
    return '<article class="cat-card"><div class="cat-card-head">' + (iconCourse ? '<img src="' + classIcon(iconCourse, "../") + '" alt="" width="64" height="64" loading="lazy">' : '') +
      '<div><h2><a href="' + esc(category.slug) + '.html">' + esc(category.name) + '</a></h2><p class="cat-count">' + list.length + '개 글</p></div></div><p class="cat-desc">' + esc(category.description) + '</p>' +
      '<ul class="cat-latest">' + list.slice(0, 3).map((post) => '<li><a href="../posts/' + esc(post.slug) + '.html">' + esc(post.title) + '</a></li>').join("") + '</ul>' +
      '<a class="cat-all" href="' + esc(category.slug) + '.html">' + list.length + '편 모두 보기</a></article>';
  }).join("") + '</div>';
  const body = '<section class="section"><div class="container"><h1>분류별 탐구보고서 가이드</h1><p class="lead">학년, 과목, 진로·계열, 주제 예시, 세특, 면접 등 지금 필요한 기준을 골라 관련 글을 확인하세요. 같은 글도 내용의 성격에 따라 둘 이상의 분류에서 찾을 수 있습니다.</p>' + cards + '</div></section>';
  return documentHtml({ title: "분류별 탐구보고서 가이드", description: "고교학점제 탐구 글을 학년, 과목, 진로·계열, 세특, 면접 기준으로 정리했습니다.", canonical: SITE_URL + "/categories/", prefix: "../", body, page: "categories", scripts: true });
}

// The newest post in a category gets a wide lead card; the rest stay in the normal list rows.
function categoryCard(post, prefix, pageCategory) {
  const cats = categoriesOf(post);
  const href = prefix + 'posts/' + esc(post.slug) + '.html';
  const search = [post.title, post.summary, post.grade, post.subject, post.track, ...(post.tags || []), ...cats.map((cat) => cat.name)].join(" ").toLowerCase();
  return '<article class="post-card post-card--feature" data-categories="' + esc(cats.map((cat) => cat.slug).join(" ")) + '" data-search="' + esc(search) + '">' +
    (post.thumbnail ? '<a class="post-card-thumb" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + prefix + esc(post.thumbnail) + '" alt="" width="1200" height="675" loading="lazy" decoding="async"></a>' : '') +
    '<div class="post-card-body"><p class="post-row-label">' + esc(pageCategory || (cats[0] ? cats[0].name : "탐구 글")) + '</p><h2 class="post-row-title"><a href="' + href + '">' + esc(post.title) + '</a></h2><p class="post-row-summary">' + esc(post.summary) + '</p>' +
    '<p class="post-row-meta"><span>' + esc(dotDate(post.publishedAt)) + '</span><span>' + esc(post.grade) + '</span>' + newBadge(post) + '</p></div></article>';
}

function renderCategory(category) {
  const matching = sortNewest(publishedPosts.filter((post) => inCategory(post, category.slug)));
  const iconCourse = classBySlug.get(CATEGORY_ICONS[category.slug]);
  const ordered = indexableCategories.slice().sort((x, y) => (CATEGORY_ORDER.indexOf(x.slug) + 99) % 99 - (CATEGORY_ORDER.indexOf(y.slug) + 99) % 99);
  const body = '<section class="section compact list-hero cat-hero"><div class="container"><nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="index.html">분류별 가이드</a></nav>' +
    '<div class="cat-hero-head">' + (iconCourse ? '<img src="' + classIcon(iconCourse, "../") + '" alt="" width="88" height="88">' : '') + '<div><h1>' + esc(category.name) + '</h1><p class="cat-count">' + matching.length + '개 글</p></div></div>' +
    '<p class="lead">' + esc(category.description) + '</p>' + '<p class="cat-hero-note">각 글은 탐구 주제만 제시하지 않고 교과 개념, 자료 조사, 한계 분석, 세특 연결, 서류기반면접 질문을 함께 다룹니다. 학생의 실제 수업 경험과 학교 안내에 맞게 조정해 활용하세요.</p>' +
    '<nav class="chip-row cat-tabs" aria-label="다른 분류">' + ordered.map((item) => '<a href="' + esc(item.slug) + '.html"' + (item.slug === category.slug ? ' aria-current="page"' : '') + '>' + esc(item.name) + '</a>').join("") + '</nav>' +
    '<label class="search-box search-box--wide"><span class="sr-only">이 분류에서 검색</span><input type="search" id="cat-search" placeholder="이 분류에서 찾기 (예: 서론, 실험, 면접)" autocomplete="off"></label></div></section>' +
    '<section class="section list-section"><div class="container list-layout"><div class="list-main"><p class="list-count"><strong id="cat-count">' + matching.length + '</strong>편</p>' +
    pagedGrid("category", matching.map((item, index) => index === 0 ? categoryCard(item, "../", category.name) : postRow(item, "../", category.name)), "post-rows", true) + '<p class="list-empty" hidden>찾는 글이 없습니다. 다른 낱말로 검색하거나 다른 분류를 골라 보세요.</p></div>' +
    '<aside class="list-aside">' + classAside("../") + '</aside></div></section>' + PAGER_SCRIPT +
    '<script>(function () { var list = document.getElementById("category-list"), input = document.getElementById("cat-search"), count = document.getElementById("cat-count"), empty = document.querySelector(".list-empty"); if (!list || !input) return;' +
    'input.addEventListener("input", function () { var terms = input.value.trim().toLowerCase().split(/\\s+/).filter(Boolean), n = 0; [].forEach.call(list.children, function (row) { var text = row.getAttribute("data-search"); var ok = terms.every(function (t) { return text.indexOf(t) >= 0; }); if (ok) { row.removeAttribute("data-out"); n++; } else row.setAttribute("data-out", ""); }); count.textContent = n; empty.hidden = n > 0; list.dispatchEvent(new Event("pager:refresh")); }); })();</script>';
  return documentHtml({ title: category.name, description: category.description, canonical: SITE_URL + "/categories/" + category.slug + ".html", prefix: "../", body, page: "categories", slug: category.slug, scripts: true });
}

// The newest column in each section is a wide lead card; the rest keep the list-row layout.
function columnRow(column, prefix, featured) {
  const href = prefix + 'columns/' + esc(column.slug) + '.html';
  const search = [column.title, column.summary, ...(column.tags || [])].join(" ").toLowerCase();
  const label = column.kind === "issue" ? "입시·교육 이슈" : "작성 칼럼";
  const thumb = column.thumbnail ? '<a class="' + (featured ? 'post-card-thumb' : 'post-row-thumb') + '" href="' + href + '" tabindex="-1" aria-hidden="true"><img src="' + prefix + esc(column.thumbnail) + '" alt="" width="1200" height="675" loading="lazy" decoding="async"></a>' : '';
  if (!featured) return '<article class="post-row" data-search="' + esc(search) + '">' + thumb +
    '<div class="post-row-body"><p class="post-row-label">' + label + '</p><h3 class="post-row-title"><a href="' + href + '">' + esc(column.title) + '</a></h3><p class="post-row-summary">' + esc(column.summary) + '</p>' +
    '<p class="post-row-meta"><span>' + esc(dotDate(column.publishedAt)) + '</span>' + newBadge(column) + '</p></div></article>';
  return '<article class="post-card post-card--feature" data-search="' + esc(search) + '">' + thumb +
    '<div class="post-card-body"><p class="post-row-label">' + label + '</p><h3 class="post-row-title"><a href="' + href + '">' + esc(column.title) + '</a></h3><p class="post-row-summary">' + esc(column.summary) + '</p>' +
    '<p class="post-row-meta"><span>' + esc(dotDate(column.publishedAt)) + '</span>' + newBadge(column) + '</p></div></article>';
}

function renderColumnIndex() {
  const writing = sortNewest(publishedColumns.filter((item) => item.kind !== "issue"));
  const issues = sortNewest(publishedColumns.filter((item) => item.kind === "issue"));
  const ISSUES_EMPTY = '<div class="notice-box"><strong>현재 발행된 이슈 해설은 없습니다.</strong><p>기사 제목만 모으거나 기존 작성 칼럼을 최신 뉴스로 바꿔 표시하지 않습니다. 확인된 공식 발표에 적용 학년도·대학·전형을 붙이고, 학생이 할 일과 아직 불확실한 내용을 구분한 해설을 선별해 이곳에 연결합니다.</p><p>입시 뉴스를 읽을 때는 보도일과 정책 적용일이 같은지, 발표가 확정 사항인지, 나에게 해당하는 학년·전형인지부터 확인하세요. 실제 준비 방법은 <a href="../posts/grade-3-interview-ready-report.html">대입 면접 준비 가이드</a>와 <a href="../posts/grade-2-subject-based-report.html">선택과목 기반 탐구 가이드</a>를 함께 활용할 수 있습니다.</p></div>';
  const section = (id, title, lead, list) => '<section id="' + id + '" class="column-section"><div class="column-section-head"><h2>' + title + ' <span class="column-count" data-count-for="' + id + '">' + list.length + '</span>편</h2><p>' + lead + '</p></div>' +
    (list.length ? pagedGrid(id, list.map((item, index) => columnRow(item, "../", index === 0)), "post-rows", true) : ISSUES_EMPTY) + '</section>';
  const body = '<section class="section compact list-hero"><div class="container"><h1>칼럼·이슈 ' + publishedColumns.length + '편</h1>' +
    '<p class="lead">탐구보고서 작성 관점과 입시·교육 변화의 해설을 구분해 읽으세요. 작성 칼럼은 질문과 근거를 다듬는 방법을, 이슈 해설은 확인된 발표의 적용 대상과 준비할 일을 다룹니다.</p>' +
    '<label class="search-box search-box--wide"><span class="sr-only">칼럼 검색</span><input type="search" id="column-search" placeholder="예: 면접, 서울대, 서론, 설문" autocomplete="off"></label>' +
    '<nav class="chip-row column-jump" aria-label="칼럼·이슈 바로가기"><a href="#writing">작성 칼럼</a><a href="#issues">입시·교육 이슈</a></nav></div></section>' +
    '<section class="section list-section"><div class="container list-layout"><div class="list-main">' +
    section("writing", "탐구보고서 작성 칼럼", "질문 선정, 근거 분석, 한계와 성찰을 다루는 실전 작성 관점입니다.", writing) +
    section("issues", "입시·교육 이슈 해설", "보도의 핵심뿐 아니라 학생과 학부모에게 무엇이 달라지는지 살펴보는 영역입니다.", issues) +
    '<p class="list-empty" hidden>찾는 칼럼이 없습니다. 다른 낱말로 검색해 보세요.</p></div><aside class="list-aside">' + classAside("../") + '</aside></div></section>' + PAGER_SCRIPT +
    '<script>(function () { var input = document.getElementById("column-search"), empty = document.querySelector(".list-empty"); if (!input) return;' +
    'input.addEventListener("input", function () { var terms = input.value.trim().toLowerCase().split(/\\s+/).filter(Boolean), total = 0; document.querySelectorAll(".column-section").forEach(function (section) { var list = section.querySelector("[data-page-size]"); if (!list) return; var n = 0; [].forEach.call(list.children, function (row) { var text = row.getAttribute("data-search"); var ok = terms.every(function (t) { return text.indexOf(t) >= 0; }); if (ok) { row.removeAttribute("data-out"); n++; } else row.setAttribute("data-out", ""); }); section.querySelector(".column-count").textContent = n; section.hidden = !n; total += n; list.dispatchEvent(new Event("pager:refresh")); }); empty.hidden = total > 0; }); })();</script>';
  return documentHtml({ title: "탐구보고서 작성 칼럼·입시교육 이슈", description: "탐구보고서 작성 칼럼과 입시·교육 이슈 해설을 구분해 읽고 관련 실전 가이드로 연결합니다.", canonical: SITE_URL + "/columns/", prefix: "../", body, page: "columns", scripts: true });
}

const trustPages = {
  about: { title: "사이트 소개", description: "탐구보고서 작성 가이드의 목적, 독자, 콘텐츠 작성 기준을 안내합니다.", html: '<h2>이 사이트가 하는 일</h2><p>고교학점제에서는 과목 선택, 수업 활동, 탐구보고서, 세특 기록, 서류기반면접이 따로 움직이지 않습니다. 이 사이트는 학생이 한 번의 탐구를 보고서에서 끝내지 않고 학생부 기록과 면접 답변까지 설명할 수 있도록 흐름을 정리합니다.</p><h2>누구에게 도움이 되나요?</h2><p>탐구 주제를 정하기 막막한 고등학생, 자녀의 과목 선택과 탐구 활동을 이해하려는 학부모, 보고서 내용을 세특과 면접 질문으로 연결하려는 학생을 위해 구성했습니다.</p><h2>콘텐츠 작성 기준</h2><p>특정 대학 합격이나 학생부 평가 결과를 보장하지 않습니다. 학년, 과목, 진로·계열, 탐구 질문, 자료 조사, 한계와 보완, 세특 포인트, 면접 꼬리질문을 현실적인 교육 정보 기준으로 연결합니다. 학생부 기재, 교육과정, 고교학점제에 관한 내용은 교육부의 지침과 공식 자료를, 대학별 전형에 관한 내용은 각 대학의 모집요강과 입학처 안내를 기준으로 작성되었습니다. 지역별 운영 방식은 시도교육청과 학교의 안내를 함께 확인해 주세요.</p><h2>활용 순서</h2><p>학년별 글에서 현재 단계의 깊이를 확인하고, 과목별 글에서 수업 개념과 연결한 질문을 찾으세요. 진로·계열별 글로 방향을 좁힌 뒤 면접 대비 글과 칼럼으로 자신의 탐구를 말로 설명하는 연습을 이어가면 좋습니다.</p>' },
  author: { title: "운영자 소개", description: "탐구보고서 플러스 편집팀의 콘텐츠 원칙과 검토 기준을 소개합니다.", html: '<h2>탐구보고서 플러스 편집팀</h2><p>탐구보고서 플러스 편집팀은 고교학점제 환경에서 학생의 과목 선택, 탐구보고서 작성, 세특 기록, 서류기반면접 준비가 어떻게 연결되는지 학생과 학부모 눈높이로 정리합니다. 좋은 제목을 나열하기보다 학생이 자신의 탐구 과정을 이해하고 직접 설명하도록 구조화된 안내를 만드는 데 초점을 둡니다.</p><h2>전문성의 기준</h2><p>탐구보고서는 학년, 과목, 진로·계열, 수업 개념, 자료 조사 수준에 따라 방향이 달라집니다. 이 요소를 분리하지 않고 주제 선정부터 세특 포인트와 면접 꼬리질문까지 이어지는 흐름으로 검토합니다.</p><h2>콘텐츠 검토 관점</h2><p>합격을 보장하거나 성과를 과장하는 표현, 학생이 실제로 설명하기 어려운 문장을 피합니다. 대신 주제 선택 이유, 탐구 과정, 근거 자료, 한계와 보완점, 후속 질문처럼 학생이 직접 답할 수 있는 요소를 중심으로 안내합니다.</p><h2>운영 철학</h2><p>이 사이트는 보고서를 대신 써주는 곳이 아닙니다. 좋은 탐구는 멋진 제목보다 좋은 질문에서 시작하고, 좋은 기록은 면접에서 자신의 말로 다시 설명할 수 있을 때 힘을 갖는다고 봅니다.</p><h2>제작 방식과 검토의 한계</h2><p>학생부 기재, 교육과정, 고교학점제에 관한 내용은 교육부의 지침과 공식 자료를, 대학별 전형에 관한 내용은 각 대학의 모집요강과 입학처 안내를 기준으로 작성되었습니다. 지역별 운영 방식은 시도교육청과 학교의 안내를 함께 확인해 주세요. 일부 가이드는 여러 자료를 모아 정리하며, 공식 자료와 코드·계산·화면 검사는 확인 가능한 범위에서 구분해 수행합니다. 설명용 가상 사례는 실제 학생의 활동·합격 사례가 아니며, 이 사이트의 자체 점검표도 대학 공식 평가표가 아닙니다. 오류 제보는 문의 페이지의 문의 양식을 이용해 주세요.</p>' },
  contact: { title: "문의하기", description: "콘텐츠 오류 제보와 의견을 문의 양식으로 보내주세요. 답변은 입력하신 이메일로 안내합니다.", html: fs.readFileSync(path.join(ROOT, "data/contact.html"), "utf8").replace("{{access_key}}", esc(config.web3formsAccessKey)).replace("{{site_name}}", esc(config.name)) },
  privacy: { title: "개인정보처리방침", description: "문의 양식, Web3Forms 전달, 호스팅과 Google 광고 서비스의 정보 처리를 안내합니다.", html: fs.readFileSync(path.join(ROOT, "data/privacy.html"), "utf8").replace("{{owner_name}}", esc(config.ownerName)) },
  terms: { title: "이용약관", description: "사이트 콘텐츠 이용 조건과 이용자 책임을 안내합니다.", html: '<p class="doc-updated">최종 업데이트: 2026-10-15</p><h2>1. 목적과 제공 서비스</h2><p>본 약관은 사이트의 콘텐츠 이용 조건을 안내합니다. 사이트는 고교학점제 이해, 과목 선택, 탐구보고서 작성, 세특 연결, 서류기반면접 준비에 관한 일반 교육 정보를 제공합니다.</p><h2>2. 콘텐츠 이용</h2><p>글은 개인 학습과 진로 탐색을 위한 참고 자료로 이용할 수 있습니다. 출처 표시 없는 무단 복제, 대량 재배포, 상업적 전재, 자동 수집은 제한됩니다.</p><h2>3. 이용자의 책임</h2><p>학교 교육과정, 교과 담당교사의 안내, 대학 입학처의 공식 자료를 함께 확인해야 합니다. 탐구보고서 작성 시 표절, 허위 작성, 대리 작성은 허용되지 않습니다.</p><h2>4. 금지 행위</h2><p>사이트 운영 방해, 허위 정보 제공, 악성 코드 삽입, 과도한 자동 접근, 타인의 권리 침해 행위를 금지합니다.</p><h2>5. 서비스 변경과 책임 제한</h2><p>정확한 정보 제공을 위해 콘텐츠와 구조를 수정할 수 있습니다. 사이트는 개별 학생의 평가 결과, 대학 합격 여부, 면접 결과를 보장하지 않습니다.</p><h2>6. 문의</h2><p>콘텐츠 이용 문의는 <a href="../contact/index.html">문의 양식</a>으로 보내주세요.</p>' },
  disclaimer: { title: "면책고지", description: "교육 정보의 적용 범위와 공식 자료 확인 원칙을 안내합니다.", html: '<p class="doc-updated">최종 업데이트: 2026-09-14</p><h2>1. 정보 제공 목적</h2><p>콘텐츠는 고등학생과 학부모가 고교학점제, 탐구보고서, 세특, 서류기반면접을 이해하도록 돕기 위한 일반 교육 정보입니다.</p><h2>2. 보장하지 않는 사항</h2><p>특정 대학 합격, 학생부 평가 결과, 면접 점수, 교과 선택의 유불리, 탐구보고서 평가 결과를 보장하지 않습니다.</p><h2>3. 개별 상황의 차이</h2><p>학교별 교육과정 편성, 담당교사의 평가 기준, 학생의 진로 희망, 대학별 전형 방식에 따라 적용 결과가 달라질 수 있습니다.</p><h2>4. 공식 자료 확인</h2><p>입시 제도와 학교 운영 방식은 변경될 수 있습니다. 최종 판단 전 학교 공지, 교육청 자료, 대학 입학처의 최신 공식 안내를 확인해야 합니다.</p><h2>5. 외부 자료와 이용자 판단</h2><p>외부 자료를 언급하더라도 해당 사이트의 정확성과 최신성을 보장하지 않습니다. 실제 보고서 작성과 면접 준비는 학생 본인의 학습 과정과 학교 안내에 맞게 조정해야 합니다.</p>' }
};

// ---------------------------------------------------------------------------
// 선택과목 바로보기 (subjects/index.html) and the 2026 기준 block merged into the 세특으로 연결하기 course page.
// Structure follows the reference tool/guide pages: 3-step course picker, card sections, FAQ accordion, numbered guide sections.
// Achievement standards are the verbatim 2022 curriculum notice text (data/curriculum-2022-hs.json, made by tools/import-curriculum.cjs).
const curriculum = JSON.parse(fs.readFileSync(path.join(ROOT, "data/curriculum-2022-hs.json"), "utf8"));
const COURSE_TYPES = ["공통과목", "일반선택", "진로선택", "융합선택"];
const COURSE_GROUPS = ["국어", "수학", "영어", "사회", "도덕", "과학", "정보", "기술·가정", "체육", "예술", "제2외국어", "한문", "과학 계열", "체육 계열", "예술 계열"];
// Our posts are linked from a course when the course name appears in them; otherwise from its 교과 keywords.
const GROUP_POST_KEYWORDS = { "국어": "국어|문학|독서|작문|화법|매체", "수학": "수학|대수|미적분|확률|통계|기하", "영어": "영어", "사회": "사회|경제|정치|법|지리|한국사|세계사|역사",
  "도덕": "윤리|도덕", "과학": "과학|물리|화학|생명|지구", "정보": "정보|인공지능|AI|데이터|소프트웨어", "과학 계열": "과학|물리|화학|생명|지구|수학" };
const courseBook = (course) => curriculum.source.bookPdf[course.book] || "";

function writeCurriculumFiles() {
  const dir = path.join(ROOT, "assets/curriculum");
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  // Script files loaded with <script>, not JSON + fetch, so the picker also works when a page is opened from disk (file://).
  curriculum.courses.forEach((course, index) => fs.writeFileSync(path.join(dir, index + ".js"),
    "window.SUBJECT_PICKER_LOADED(" + index + "," + jsonld({ name: course.name, group: course.group, type: course.type, book: course.book, pdf: courseBook(course), domains: course.domains }) + ");\n"));
}

// Runs in the browser; serialized with toString(), so it must not reference build-time variables.
function subjectPicker() {
  var data = window.SUBJECT_PICKER || { courses: [], posts: [], keywords: {} };
  var $ = function (id) { return document.getElementById(id); };
  var groupsBox = $("sp-groups"), search = $("sp-search"), coursesBox = $("sp-courses"), unitsBox = $("sp-units"), detail = $("sp-detail"), count = $("sp-count"), unitsTitle = $("sp-units-title");
  if (!groupsBox || !coursesBox) return;
  var TYPES = ["공통과목", "일반선택", "진로선택", "융합선택"];
  var state = { group: "전체", course: null, unit: 0, file: null };
  var cache = {}, pending = {};
  window.SUBJECT_PICKER_LOADED = function (index, file) { if (pending[index]) { pending[index](file); delete pending[index]; } };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function norm(s) { return String(s).replace(/[\s⋅·]/g, "").toLowerCase(); }
  function visibleCourses() {
    var q = norm(search.value || "");
    return data.courses.filter(function (c) { return (state.group === "전체" || c.g === state.group) && (!q || norm(c.n).indexOf(q) >= 0); });
  }
  function renderGroups() {
    [].forEach.call(groupsBox.querySelectorAll("button"), function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-g") === state.group)); });
  }
  function renderCourses() {
    var list = visibleCourses();
    count.textContent = list.length + "개";
    var html = "";
    TYPES.forEach(function (type) {
      var part = list.filter(function (c) { return c.t === type; });
      if (!part.length) return;
      html += '<li class="sp-type"><span class="sp-badge" data-type="' + esc(type) + '">' + esc(type) + '</span><em>' + part.length + '</em></li>';
      part.forEach(function (c) {
        // The 교과 label only helps in the mixed "전체" list; inside one 교과 it would repeat on every row.
        html += '<li><button type="button" class="sp-item" data-c="' + c.i + '" aria-pressed="' + (state.course === c.i) + '"><span>' + esc(c.n) + '</span>' + (state.group === "전체" ? '<small>' + esc(c.g) + '</small>' : '') + '</button></li>';
      });
    });
    coursesBox.innerHTML = html || '<li class="sp-empty">찾는 과목이 없습니다. 다른 교과를 고르거나 검색어를 줄여 보세요.</li>';
  }
  function related(course) {
    var name = norm(course.n), words = data.keywords[course.g] ? new RegExp(data.keywords[course.g]) : null;
    var exact = data.posts.filter(function (p) { return norm(p.x).indexOf(name) >= 0; });
    // Posts that mention the 교과 keywords more often (title and subject) come first.
    var count = function (text) { return (text.match(new RegExp(data.keywords[course.g], "g")) || []).length; };
    var hits = function (p) { return count(p.t) * 3 + count(p.x); };
    var loose = words ? data.posts.filter(function (p) { return exact.indexOf(p) < 0 && words.test(p.x); }).sort(function (a, b) { return hits(b) - hits(a); }) : [];
    return exact.concat(loose).slice(0, 3);
  }
  function renderUnits() {
    var file = state.file;
    if (!file) { unitsTitle.textContent = "단원"; unitsBox.innerHTML = '<li class="sp-empty">과목을 고르세요.</li>'; return; }
    unitsTitle.textContent = file.name;
    unitsBox.innerHTML = file.domains.map(function (d, i) {
      return '<li><button type="button" class="sp-item sp-unit" data-u="' + i + '" aria-pressed="' + (state.unit === i) + '"><b>' + (i + 1) + '</b><span>' + esc(d.name) + '</span></button></li>';
    }).join("");
  }
  function renderDetail() {
    var file = state.file;
    if (!file) { detail.innerHTML = '<p class="sp-empty">단원을 고르면 성취기준이 나옵니다.</p>'; return; }
    var d = file.domains[state.unit] || file.domains[0];
    var course = data.courses[state.course];
    var posts = related(course);
    detail.innerHTML = '<p class="sp-meta">' + esc(file.group) + ' · ' + esc(file.name) + ' · ' + esc(file.type) + '</p>' +
      '<h3>' + (state.unit + 1) + '. ' + esc(d.name) + '</h3>' +
      '<p class="sp-label">성취기준 <b>' + d.standards.length + '</b></p><ol class="sp-standards">' +
      d.standards.map(function (s) { return '<li><code>' + esc(s.code) + '</code><p>' + esc(s.text) + '</p></li>'; }).join("") + '</ol>' +
      '<p class="sp-source">원문: 교육부 고시 제2022-33호 ' + esc(file.book) + (file.pdf ? ' · <a href="' + esc(file.pdf) + '" target="_blank" rel="noopener noreferrer">NCIC 원문 PDF ' + d.standards[0].page + '쪽</a>' : '') + '</p>' +
      (posts.length ? '<div class="sp-related"><p class="sp-label">이 과목과 이어 읽을 탐구 글</p><ul>' + posts.map(function (p) { return '<li><a href="../' + esc(p.u) + '">' + esc(p.t) + '</a></li>'; }).join("") + '</ul></div>' : '');
  }
  function syncUrl() {
    if (!window.history || !history.replaceState) return;
    var params = new URLSearchParams();
    if (state.course !== null) { params.set("s", data.courses[state.course].n); if (state.unit) params.set("u", String(state.unit + 1)); }
    history.replaceState(null, "", location.pathname + (params.toString() ? "?" + params.toString() : "") + location.hash);
  }
  function openCourse(index, unit, scroll) {
    state.course = index; state.unit = unit || 0; state.file = null;
    renderCourses(); renderUnits();
    detail.innerHTML = '<p class="sp-empty">성취기준을 불러오는 중입니다.</p>';
    var done = function (file) {
      if (state.course !== index) return;
      state.file = file; if (state.unit >= file.domains.length) state.unit = 0;
      renderUnits(); renderDetail(); syncUrl();
      if (scroll && window.matchMedia("(max-width: 900px)").matches) unitsBox.scrollIntoView({ block: "start", behavior: "smooth" });
    };
    if (cache[index]) return done(cache[index]);
    var tag = document.createElement("script");
    tag.src = "../assets/curriculum/" + index + ".js?v=" + data.version;
    tag.onerror = function () { tag.remove(); delete pending[index]; if (state.course === index) detail.innerHTML = '<p class="sp-empty">성취기준을 불러오지 못했습니다. 새로고침한 뒤 다시 시도해 주세요.</p>'; };
    pending[index] = function (file) { cache[index] = file; tag.remove(); done(file); };
    document.head.appendChild(tag);
  }
  groupsBox.addEventListener("click", function (e) {
    var b = e.target.closest("[data-g]"); if (!b) return;
    state.group = b.getAttribute("data-g"); renderGroups(); renderCourses();
  });
  search.addEventListener("input", renderCourses);
  coursesBox.addEventListener("click", function (e) { var b = e.target.closest("[data-c]"); if (b) openCourse(Number(b.getAttribute("data-c")), 0, true); });
  unitsBox.addEventListener("click", function (e) {
    var b = e.target.closest("[data-u]"); if (!b || !state.file) return;
    state.unit = Number(b.getAttribute("data-u")); renderUnits(); renderDetail(); syncUrl();
    if (window.matchMedia("(max-width: 900px)").matches) detail.scrollIntoView({ block: "start", behavior: "smooth" });
  });
  var params = new URLSearchParams(location.search), wanted = params.get("s");
  renderGroups(); renderCourses(); renderUnits(); renderDetail();
  if (wanted) {
    var hit = data.courses.filter(function (c) { return norm(c.n) === norm(wanted); })[0];
    if (hit) { state.group = hit.g; renderGroups(); openCourse(hit.i, Math.max(0, (Number(params.get("u")) || 1) - 1), false); }
  }
}

function renderSubjectPicker() {
  writeCurriculumFiles();
  const courses = curriculum.courses.map((course, index) => ({ i: index, n: course.name, g: course.group, t: course.type }));
  const groups = COURSE_GROUPS.filter((group) => courses.some((course) => course.g === group));
  const total = curriculum.courses.reduce((sum, course) => sum + course.domains.reduce((n, domain) => n + domain.standards.length, 0), 0);
  const posts = sortNewest(publishedPosts).map((post) => ({ t: post.title, u: "posts/" + post.slug + ".html", x: [post.title, post.subject, ...(post.tags || [])].join(" ") }));
  const version = crypto.createHash("sha256").update(JSON.stringify(curriculum)).digest("hex").slice(0, 10);
  const json = jsonld({ courses, posts, keywords: GROUP_POST_KEYWORDS, version });
  const courseLink = (name) => '?s=' + encodeURIComponent(name) + '#picker';
  // Static course list for crawlers and no-JS readers; the picker script replaces it.
  const staticCourses = COURSE_TYPES.map((type) => {
    const part = courses.filter((course) => course.t === type);
    return part.length ? '<li class="sp-type"><span class="sp-badge" data-type="' + type + '">' + type + '</span><em>' + part.length + '</em></li>' + part.map((course) => '<li><a class="sp-item" href="' + courseLink(course.n) + '"><span>' + esc(course.n) + '</span><small>' + esc(course.g) + '</small></a></li>').join("") : '';
  }).join("");
  // One row per 교과: name on the left, its 일반·진로선택 courses as links that open the picker.
  const coreRow = (group) => '<div class="sp-index-row"><h3>' + esc(group) + '</h3><div class="sp-index-types">' +
    ["일반선택", "진로선택"].map((type) => '<div class="sp-index-type"><span class="sp-badge" data-type="' + type + '">' + type + '</span><ul>' +
      courses.filter((course) => course.g === group && course.t === type).map((course) => '<li><a href="' + courseLink(course.n) + '">' + esc(course.n) + '</a></li>').join("") + '</ul></div>').join("") + '</div></div>';
  // 보통 교과 counts only; 계열 선택 과목 (과학·체육·예술 계열) are counted separately.
  const generalCount = (type) => courses.filter((course) => course.t === type && !/계열$/.test(course.g)).length;
  const trackCount = courses.filter((course) => /계열$/.test(course.g)).length;
  const faq = [
    ["학교마다 열리는 과목이 다른 이유는 무엇인가요?", "총론의 과목표는 전국에서 개설할 수 있는 과목의 목록입니다. 실제로 어떤 과목을 몇 학년에 여는지는 학교 교육과정 편성에 따라 정해지므로, 이 페이지의 목록과 우리 학교 수강 신청 안내를 함께 보세요."],
    ["성취기준 코드는 어떻게 읽나요?", "[12대수01-02]라면 12는 고등학교 선택 과목(10은 고등학교 공통 과목), 대수는 과목 약칭, 01은 단원(영역) 번호, 02는 그 단원의 두 번째 성취기준이라는 뜻입니다."],
    ["성취기준을 보고 탐구 주제를 어떻게 고르나요?", "성취기준 문장에서 동사를 먼저 보세요. ‘설명할 수 있다’, ‘탐구할 수 있다’, ‘실생활과 연결하여 문제를 해결할 수 있다’처럼 학생이 해야 할 일이 적혀 있습니다. 그 동사를 수업에서 배운 개념 하나와 구할 수 있는 자료 하나로 좁히면 탐구 질문이 됩니다."],
    ["보고 있는 과목과 단원을 다른 사람에게 보낼 수 있나요?", "과목과 단원을 고르면 주소 끝에 ?s=과목명&u=단원번호가 붙습니다. 그 주소를 그대로 보내면 같은 단원이 열립니다."]
  ];
  const body = '<section class="section compact list-hero cat-hero"><div class="container">' +
    '<nav class="crumbs" aria-label="현재 위치"><a href="/">홈</a><span aria-hidden="true">/</span><a href="../categories/credit-system.html">고교학점제·과목 선택</a><span aria-hidden="true">/</span><span class="crumb-current">선택과목 바로보기</span></nav>' +
    '<div class="cat-hero-head"><img src="' + classIcon(classBySlug.get("credit-system-course-selection"), "../") + '" alt="" width="88" height="88"><div><h1>선택과목 바로보기</h1><p class="sp-hero-meta"><span class="sp-badge">2022 개정 교육과정</span><span>고등학교 ' + courses.length + '개 과목 · 성취기준 ' + total.toLocaleString("ko-KR") + '개</span></p></div></div>' +
    '<p class="lead">교과를 고르고 과목과 단원을 차례로 누르면 교육부 고시 원문의 성취기준이 나옵니다. 성취기준은 수행평가와 세특이 무엇을 보고 쓰이는지 알려 주는 출발점입니다.</p>' +
    '</div></section>' +
    '<section class="section sp-section" id="picker" aria-labelledby="picker-title"><div class="container"><div class="sp-panel"><h2 class="sr-only" id="picker-title">과목별 성취기준 찾기</h2>' +
    '<div class="sp-toolbar"><div class="sp-groups" id="sp-groups" role="group" aria-label="교과 고르기">' +
    ["전체"].concat(groups).map((group) => '<button type="button" data-g="' + esc(group) + '" aria-pressed="' + (group === "전체") + '">' + esc(group) + '</button>').join("") + '</div>' +
    '<label class="sp-search"><span class="sr-only">과목명 검색</span><input type="search" id="sp-search" placeholder="과목명 검색 (예: 미적분)" autocomplete="off"></label></div>' +
    '<div class="sp-cols">' +
    '<div class="sp-col"><h3 class="sp-col-head"><span class="sp-step">1</span>과목<small id="sp-count">' + courses.length + '개</small></h3><ul class="sp-list" id="sp-courses">' + staticCourses + '</ul></div>' +
    '<div class="sp-col"><h3 class="sp-col-head"><span class="sp-step">2</span><span id="sp-units-title">단원</span></h3><ul class="sp-list" id="sp-units"><li class="sp-empty">과목을 고르세요.</li></ul></div>' +
    '<div class="sp-col sp-col--wide"><h3 class="sp-col-head"><span class="sp-step">3</span>학습 내용</h3><div class="sp-detail" id="sp-detail" aria-live="polite"><p class="sp-empty">단원을 고르면 성취기준이 나옵니다.</p></div></div>' +
    '</div><p class="sp-note">교육과정 출처: 교육부 고시 제2022-33호 「초·중등학교 교육과정」 별책(국가교육과정정보센터 공개 원문). 과목 유형은 국가교육위원회 고시 제2026-1호 일부개정 포함 총론 표 5·표 6 기준입니다.</p></div></div></section>' +
    '<section class="sp-block"><div class="container"><div class="sp-block-head"><h2>탐구보고서와 자주 이어지는 일반·진로선택 과목</h2><p>과목 이름을 누르면 위 탐색기에서 그 과목의 단원과 성취기준이 열립니다.</p></div>' +
    '<div class="sp-index">' + ["수학", "과학", "사회", "정보"].map(coreRow).join("") + '</div></div></section>' +
    '<section class="sp-block"><div class="container"><div class="sp-explain">' +
    '<div class="sp-explain-col"><h2>성취기준은 왜 확인하나요?</h2><p>성취기준은 그 과목을 배운 뒤 학생이 할 수 있어야 하는 일을 문장으로 적은 것입니다. 수행평가의 영역과 채점 기준도 이 문장에서 출발하고, 교과 세특은 교사가 그 수업에서 관찰한 내용을 바탕으로 씁니다.</p><p>그래서 탐구 주제를 고를 때 성취기준을 먼저 읽으면 수업과 동떨어진 주제를 피할 수 있습니다. 수행평가 방식과 세특 기재 기준은 <a href="../classes/student-record-connection.html#record-guide">세특으로 연결하기 코스의 ‘2026학년도 기준 한눈에 보기’</a>에 정리했습니다.</p></div>' +
    '<div class="sp-explain-col"><h2>선택과목 유형은 어떻게 다른가요?</h2><dl class="sp-types">' +
    '<dt><span class="sp-badge" data-type="공통과목">공통과목</span>' + generalCount("공통과목") + '개</dt><dd>모든 학생이 배우는 기초 과목입니다. 예: 공통국어1·2, 공통수학1·2, 통합과학1·2</dd>' +
    '<dt><span class="sp-badge" data-type="일반선택">일반선택</span>' + generalCount("일반선택") + '개</dt><dd>교과의 기본 내용을 배우는 선택 과목입니다. 예: 대수, 물리학, 사회와 문화</dd>' +
    '<dt><span class="sp-badge" data-type="진로선택">진로선택</span>' + generalCount("진로선택") + '개</dt><dd>교과별 심화 내용이나 진로와 이어지는 과목입니다. 예: 기하, 역학과 에너지, 경제</dd>' +
    '<dt><span class="sp-badge" data-type="융합선택">융합선택</span>' + generalCount("융합선택") + '개</dt><dd>교과 안팎의 주제를 엮거나 실생활에 적용하는 과목입니다. 예: 수학과제 탐구, 융합과학 탐구, 사회문제 탐구</dd></dl>' +
    '<p>위 개수는 보통 교과 기준입니다. 과학·체육·예술 계열 선택 과목 ' + trackCount + '개는 해당 계열 고등학교에서 주로 개설합니다. 과목 선택 기준은 <a href="../posts/career-elective-subject-types-assessment-guide.html">진로선택 과목 유형과 평가 가이드</a>와 <a href="../categories/credit-system.html">고교학점제·과목 선택</a> 글을 참고하세요.</p></div>' +
    '</div></div></section>' +
    '<section class="sp-block sp-block--last"><div class="container sp-faq"><div class="sp-faq-head"><h2>자주 묻는 질문</h2><p>과목 목록과 성취기준을 볼 때 자주 생기는 궁금증입니다.</p></div><div class="sp-faq-body"><div class="faq-list">' + faq.map(([q, a]) => '<details><summary>' + esc(q) + '</summary><p>' + esc(a) + '</p></details>').join("") + '</div>' +
    '<aside class="sp-source-note" aria-label="원문과 이 페이지의 차이"><h3>원문과 이 페이지의 차이</h3><p>성취기준 문장은 고시 원문을 그대로 옮겼고, 수식 17개만 읽기 쉬운 표기로 바꿨습니다. 단원 이름은 원문의 영역 소제목이며, 소제목이 없는 과목은 ‘성취기준’ 한 묶음으로 보여 줍니다. 성취기준 해설과 탐구 활동 예시는 싣지 않았으니 원문 PDF에서 확인하세요. 2026년 일부개정 고시가 성취기준 문장에 반영됐는지는 아직 대조하지 않았습니다.</p></aside></div></div></section>' +
    '<script>window.SUBJECT_PICKER=' + json + ';</script><script>(' + subjectPicker.toString() + ')();</script>';
  return documentHtml({ title: "선택과목 바로보기: 2022 개정 교육과정 성취기준", description: "고등학교 " + courses.length + "개 과목의 단원과 성취기준을 교육부 고시 원문으로 찾아봅니다. 공통·일반·진로·융합선택 유형과 탐구 주제를 고르는 기준을 함께 안내합니다.", canonical: SITE_URL + "/subjects/", prefix: "../", body, page: "subjects", scripts: true,
    schemas: [faqSchema(faq.map(([question, answer]) => ({ question, answer }))), breadcrumbSchema([{ name: "홈", url: SITE_URL + "/" }, { name: "고교학점제·과목 선택", url: SITE_URL + "/categories/credit-system.html" }, { name: "선택과목 바로보기", url: SITE_URL + "/subjects/" }])] });
}

// 수행평가·세특 가이드. Every fact carries the page of the official document it came from; editorial suggestions are labeled.
const GUIDE_SOURCES = [
  ["교육부 — 2026학년도 학교생활기록부 기재요령(고등학교, PDF)", "https://star.moe.go.kr/afile/fileDownload/HtLmn?menuName=m21100&bdId=107752"],
  ["교육부 — 2028 대학입시제도 개편 확정안(2023-12-27, 별첨 HWP)", "https://www.moe.go.kr/boardCnts/fileDown.do?m=0204&s=moe&fileSeq=c6771be19593d96923d194f9281f7c47"],
  ["뉴시스 — 학원, 학생부 수집·활용 금지…위반시 징역·벌금(2026-07-28)", "https://www.newsis.com/view/NISX20260728_0003726360"],
  ["한국교육신문 — 학생 동의해도 학생부 상업적 이용 시 ‘법 위반’", "https://www.hangyo.com/mobile/article.html?no=108653"],
  ["국가교육위원회 고시 제2026-1호 일부개정 포함 초·중등학교 교육과정 총론", "https://www.ne.go.kr/component/file/ND_fileDownload.do?q_fileSn=666&q_fileId=b741961e-773c-4f93-a396-1f3a9608ea11"]
];
const cite = (n) => '<a class="cite" href="#ref-' + n + '">[' + n + ']</a>';
const guideTable = (caption, head, rows) => '<div class="guide-table"><table><caption>' + caption + '</caption><thead><tr>' + head.map((cell) => '<th scope="col">' + cell + '</th>').join("") + '</tr></thead><tbody>' +
  rows.map((row) => '<tr>' + row.map((cell, index) => index === 0 ? '<th scope="row">' + cell + '</th>' : '<td>' + cell + '</td>').join("") + '</tr>').join("") + '</tbody></table></div>';
const GUIDE_SECTIONS = [
  { id: "assessment-in-class", short: "수행평가 방식", title: "2026학년도 수행평가는 어떻게 치르나?",
    answer: "모든 수행평가는 수업 중에 실시하는 것이 원칙이고, 수업 밖에서 해 온 과제물을 채점하는 ‘과제형 수행평가’는 실시하지 않습니다.",
    html: guideTable("수행평가 운영 원칙 — 2026학년도 학교생활기록부 기재요령(고등학교) PDF 106쪽, 인쇄 100쪽 " + cite(1), ["구분", "기준"], [
      ["실시 시간", "모든 수행평가는 수업 중 실시가 원칙"],
      ["과제형 수행평가", "수업 외 시간에 가정 등 학교 밖에서 한 과제물을 채점 대상으로 삼는 방식 — 실시하지 않음"],
      ["암기식 수행평가", "사전 준비가 필요한 암기식 수행평가도 과제형에 포함될 수 있어 주의"]]) +
      '<p>자료를 찾아 읽어 두는 개인 학습까지 막는 규정은 아닙니다. 다만 평가는 수업 시간 안에 이뤄지는 작성·발표·토론·질의응답으로 이뤄집니다. 학교마다 운영 방식이 다르므로 과제 안내문과 학기 평가계획에서 ‘수업 중 작성’, ‘평가 시점’, ‘제출물의 용도’를 직접 확인하세요.</p>',
    more: [["../posts/research-report-vs-thesis-record-performance-assessment.html", "탐구보고서와 소논문 차이: 생기부 기재 제한과 과제형 수행평가 금지"]] },
  { id: "semester-start", short: "학기 초 확인", title: "학기 초에는 무엇부터 확인하나?",
    answer: "학기 초에 공개되는 과목별 평가계획에서 평가 영역, 반영 비율, 채점 기준, 실시 시기를 표로 옮겨 두는 것이 첫 단계입니다.",
    html: guideTable("학기 흐름별 준비 순서 — 편집팀 학습 제안(공식 규정 아님)", ["시기", "할 일", "확인할 자료"], [
      ["학기 시작 1~2주", "과목별 평가 영역·반영 비율·채점 기준·실시 시기를 한 장의 표로 정리", "학교 평가계획"],
      ["수업 중", "질문을 바꾼 이유, 자료를 고른 기준, 결론을 고친 부분을 활동지와 발표에 남기기", "수업 활동지·실험 기록"],
      ["평가 1주 전", "채점 기준과 내 기록을 대조해 빠진 근거 채우기", "채점 기준표"],
      ["평가 직후", "확인한 한계와 다음에 던질 질문을 한 줄로 메모", "개인 학습 기록"]]) +
      '<p>성취기준을 함께 보면 수행평가가 무엇을 확인하려는지 짐작할 수 있습니다. 과목별 성취기준은 <a href="../subjects/index.html">선택과목 바로보기</a>에서 단원별로 찾을 수 있습니다.</p>',
    more: [["../posts/student-record-natural-connection.html", "탐구보고서와 세특 자연스럽게 연결하기"]] },
  { id: "generative-ai", short: "생성형 AI 사용", title: "수행평가에서 생성형 AI를 써도 되나?",
    answer: "허용 여부와 범위는 학교·과목·과제마다 다르므로 과제 안내가 가장 먼저입니다. 허용되더라도 결과를 그대로 내지 말고, 활용 이력과 출처 확인을 남기세요.",
    html: '<ul><li><strong>허용 범위 먼저 확인:</strong> 안내문에 없으면 담당 교사에게 묻고, 확인한 날짜와 안내 문구를 적어 둡니다.</li><li><strong>넓히는 일만 맡기기:</strong> 주제 후보, 빠진 관점 점검처럼 범위를 넓히는 일은 도움을 받아도, 질문 선택·자료 해석·결론·한계는 직접 씁니다.</li><li><strong>출처는 실재부터:</strong> 제시된 참고문헌을 직접 열어 해당 쪽을 확인하지 못했다면 쓰지 않습니다.</li><li><strong>개인정보 입력 금지:</strong> 이름이 들어간 기록, 설문 원자료, 친구의 글은 외부 서비스에 넣지 않습니다.</li><li><strong>수업 중 재현:</strong> 수행평가는 수업 중 실시가 원칙이므로, 교실에서 같은 논리를 다시 설명하고 쓸 수 있어야 합니다.</li></ul>' +
      '<p>위 다섯 가지는 편집팀의 안전 원칙이며 공식 규정이 아닙니다. 학생부 기재와 관련한 생성형 AI 기준은 해당 학년도 기재요령과 학교 안내로 확인하세요.</p>',
    more: [["../columns/ai-performance-assessment-safe-use-principles.html", "2026 AI 수행평가에서 0점 위험을 피하는 탐구보고서 작성 원칙"]] },
  { id: "report-thesis", short: "탐구보고서·소논문", title: "탐구보고서·소논문은 학생부에 어떻게 남나?",
    answer: "교과 세특에는 연구보고서(소논문) 관련 사항을 입력할 수 없습니다. 수학과제 탐구 등 6개 과목만 수업 중 작성한 경우 실적을 빼고 특기사항을 적을 수 있습니다.",
    html: guideTable("탐구보고서·소논문 기재 기준 — 2026학년도 기재요령 PDF 124쪽·인쇄 118쪽, PDF 88쪽·인쇄 82쪽 " + cite(1), ["구분", "학생부 기재"], [
      ["교과 세특", "연구보고서(소논문) 관련 사항은 입력할 수 없음"],
      ["예외 6개 과목", "수학과제 탐구, 사회문제 탐구, 융합과학 탐구, 과학과제 연구, 사회과제 연구, 윤리문제 탐구 — 교과 성취기준에 따라 수업 중 작성했고 특기할 만한 경우, 실적(제목·연구 주제·참여인원·소요시간)을 빼고 특기사항 기재 가능"],
      ["창체 자율탐구활동", "정규교육과정에서 학교 안 학생 주도로 한 활동은 특기사항만 기재, 소논문 등 산출물 실적은 기재 불가"],
      ["일반 교과의 탐구 결과물", "성취기준에 따라 수업에서 진행한 탐구 결과물은 수업산출물이 될 수 있음. 기록 대상은 제목이나 분량이 아니라 교사가 관찰한 과정"]]) +
      '<p>예외 과목도 ‘소논문 제목을 적을 수 있는 과목’이 아닙니다. 수학과제 탐구의 성취기준은 <a href="../subjects/index.html?s=' + encodeURIComponent("수학과제 탐구") + '#picker">선택과목 바로보기</a>에서 확인할 수 있습니다.</p>',
    more: [["../posts/research-report-vs-thesis-record-performance-assessment.html", "탐구보고서와 소논문 차이"]] },
  { id: "who-writes", short: "세특 작성 주체", title: "세특은 누가 어떤 기준으로 쓰나?",
    answer: "과목별 세부능력 및 특기사항은 교과 담당 교사가 수업과 수업에 연계된 수행평가에서 직접 관찰·평가한 내용으로 입력합니다. 학생이 문장을 써 가는 방식은 맞지 않습니다.",
    html: '<p>기재요령은 학생부 서술형 항목을 교사가 직접 관찰·평가한 내용을 근거로 입력한다고 적습니다(PDF 33쪽, 인쇄 27쪽) ' + cite(1) + '. 학생이 작성한 자료 가운데 활용할 수 있는 것은 학교교육계획에 따라 교사 지도로 작성한 동료평가서, 자기평가서, 수업산출물(수행평가 결과물 포함), 소감문, 독후감으로 한정되고, 그 밖의 자료를 학생·학부모에게 요구하거나 받아서는 안 됩니다 ' + cite(1) + '.</p>' +
      '<p>과목 세특은 교과 담당 교사가 학생참여형 수업과 수업에 연계된 수행평가에서 관찰한 내용을 바탕으로 학기별로 입력합니다(PDF 123쪽, 인쇄 117쪽) ' + cite(1) + '. 학생이 할 수 있는 일은 수업 중 질문과 과정을 분명히 드러내는 것입니다.</p>',
    more: [["../posts/student-record-natural-connection.html", "탐구보고서와 세특 연결 기준"]] },
  { id: "length", short: "세특 글자 수", title: "세특 글자 수와 NEIS 바이트 기준은?",
    answer: "과목별 세특은 과목별 500자입니다. 2026학년도 1~2학년의 공통과목은 1과 2를 합쳐 500자이고, 행동특성 및 종합의견은 300자입니다.",
    html: guideTable("학생부 항목별 최대 글자 수 — 2026학년도 기재요령 PDF 214쪽, 인쇄 208쪽(한글 기준) " + cite(1), ["항목", "최대 글자 수"], [
      ["과목별 세부능력 및 특기사항", "과목별 500자 (2026학년도 1~2학년 공통과목은 1·2 합산 500자)"],
      ["진로활동 특기사항", "500자"],
      ["행동특성 및 종합의견", "300자"]]) +
      '<p>NEIS는 글자 수를 바이트로 셉니다. 한글 1자를 3바이트로 계산하는 방식에서 500자는 1,500바이트입니다. 표에 없는 다른 항목의 글자 수는 원문 같은 쪽에서 확인하세요.</p>',
    more: [["../posts/student-record-natural-connection.html", "세특에 남길 활동 사실 정리하기"]] },
  { id: "five-grade", short: "5등급제 내신", title: "5등급제 내신에서 수행평가는 어디에 반영되나?",
    answer: "2025학년도 고1부터 내신은 5등급 상대평가와 A~E 성취도를 함께 표기합니다. 수행평가는 지필평가와 함께 반영 비율만큼 과목 성적에 들어갑니다.",
    html: guideTable("5등급 석차등급 누적 비율 — 교육부 2028 대학입시제도 개편 확정안(2023-12-27) " + cite(2), ["등급", "석차 누적 비율", "수강자 100명일 때"], [
      ["1등급", "10% 이하", "10명"], ["2등급", "10% 초과 ~ 34% 이하", "24명"], ["3등급", "34% 초과 ~ 66% 이하", "32명"], ["4등급", "66% 초과 ~ 90% 이하", "24명"], ["5등급", "90% 초과 ~ 100%", "10명"]]) +
      '<p>100명 예시는 동점자 처리를 뺀 단순 계산입니다. 1등급 범위가 넓어진 만큼 상위권에서 점수 차이가 작아질 수 있으므로, 학기 초에 과목별 수행평가 반영 비율부터 확인해 두면 준비의 우선순위를 정하기 쉽습니다.</p>',
    more: [["../posts/2028-admission-changes-csat-school-record-guide.html", "2028 대입 변경사항 가이드"]] },
  { id: "record-law", short: "학생부 거래 금지", title: "2026년 7월 29일부터 학생부와 관련해 무엇이 금지됐나?",
    answer: "초·중등교육법 제25조의2가 시행되면서 학교생활기록부를 영업 목적으로 거래하거나 이용하는 행위가 금지됐습니다. 위반하면 5년 이하 징역 또는 5천만 원 이하 벌금에 처할 수 있습니다.",
    html: '<p>사교육 업체가 대입 상담에 쓰려고 졸업생 등의 학생부를 사들이고 모으는 문제가 드러나면서 마련된 규정입니다 ' + cite(3) + '. 학생이 동의하더라도 학생부를 상업적으로 이용하면 법 위반이 될 수 있다는 교육부 설명도 보도됐습니다 ' + cite(4) + '.</p>' +
      '<p>학생부 사본이나 입력 내용을 요구하는 상업 서비스는 신중하게 판단하세요. 탐구보고서 플러스는 학생부를 받거나 검토하지 않습니다. 정확한 조문은 국가법령정보센터의 초·중등교육법에서 확인하세요.</p>',
    more: [] }
];
// The guide is merged into the 세특으로 연결하기 course page. Its own FAQ already covers 기록 보장·소논문 작성·세특 문장 전달.
const RECORD_GUIDE_COURSE = "student-record-connection";
const RECORD_GUIDE_FAQ = [
  { q: "집에서 혼자 써 온 보고서도 수행평가 점수에 들어가나요?", a: "수행평가는 수업 중 실시가 원칙이고, 학교 밖에서 해 온 과제물을 채점하는 과제형 수행평가는 실시하지 않습니다. 집에서 읽고 조사한 내용은 수업 시간의 작성·발표에 쓰는 준비로 생각하세요." },
  { q: "소논문 실적 대신 특기사항을 쓸 수 있는 예외 과목은 무엇인가요?", a: "2026학년도 기재요령은 수학과제 탐구, 사회문제 탐구, 융합과학 탐구, 과학과제 연구, 사회과제 연구, 윤리문제 탐구를 들고 있습니다. 이때도 제목·연구 주제·참여인원·소요시간 같은 실적은 적지 않습니다." },
  { q: "공통과목 세특은 몇 자인가요?", a: "2026학년도 1~2학년이 듣는 공통과목은 1과 2를 합쳐 500자 안에서 기록됩니다(기재요령 PDF 214쪽, 인쇄 208쪽)." },
  { q: "수행평가에 생성형 AI를 써도 되나요?", a: "학교와 과제 안내가 먼저입니다. 허용되더라도 결과를 그대로 내지 말고, 무엇을 받았고 무엇을 직접 확인했는지 기록을 남기세요." },
  { q: "학원이나 업체에 학생부를 보내도 되나요?", a: "2026년 7월 29일부터 학생부를 영업 목적으로 거래·이용하는 행위가 금지됐습니다. 학생부를 요구하는 상업 서비스는 신중하게 판단하세요." }
];

function recordGuideBlock() {
  const summary = ["모든 수행평가는 수업 중 실시가 원칙이고 과제형 수행평가는 실시하지 않습니다.", "평가 영역·반영 비율·채점 기준은 학기 초 과목별 평가계획에서 확인합니다.", "소논문 실적은 세특에 쓸 수 없고, 수학과제 탐구 등 6개 과목만 실적을 뺀 특기사항이 예외입니다.", "과목별 세특은 500자, 2026학년도 1~2학년 공통과목은 1·2 합산 500자입니다.", "2026년 7월 29일부터 학생부를 영업 목적으로 거래·이용하는 행위가 금지됐습니다."];
  return '<section class="class-section record-guide" id="record-guide"><h2>2026학년도 기준 한눈에 보기</h2>' +
    '<p class="record-guide-meta">탐구보고서 플러스 편집팀 · 확인 2026.12.02 · 2026학년도 학교생활기록부 기재요령(고등학교) 기준</p>' +
    '<ol class="record-guide-summary">' + summary.map((item) => '<li>' + esc(item) + '</li>').join("") + '</ol>' +
    GUIDE_SECTIONS.map((section, index) => '<details class="record-guide-item" id="' + section.id + '"' + (index === 0 ? ' open' : '') + '><summary><span class="record-guide-no">' + pad2(index + 1) + '</span>' + esc(section.title) + '</summary>' +
      '<div class="record-guide-body"><div class="guide-answer"><p class="guide-answer-label">핵심 답변</p><p>' + esc(section.answer) + '</p></div>' + section.html +
      (section.more.length ? '<p class="guide-more">더 읽기: ' + section.more.map(([href, label]) => '<a href="' + href + '">' + esc(label) + '</a>').join(" · ") + '</p>' : '') + '</div></details>').join("") +
    '<div class="guide-refs"><h3 class="guide-refs-title">참고자료</h3><ol>' + GUIDE_SOURCES.map(([label, href], index) => '<li id="ref-' + (index + 1) + '"><a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + '</a></li>').join("") + '</ol></div>' +
    '<p class="record-guide-note">‘편집팀 학습 제안’이라고 적은 표와 원칙은 공식 규정이 아닙니다. 기재요령은 해마다 새로 발표되며, 실제 평가와 기록은 학교 학업성적관리규정과 담당 교사의 판단을 따릅니다.</p></section>';
}

// The contact page puts a "before you send" guide next to the form instead of the plain document layout.
const CONTACT_GUIDE = '<aside class="contact-guide" aria-label="보내기 전에 확인할 내용"><img src="../assets/images/classes/record-based-interview.webp" alt="" width="96" height="96" loading="lazy"><h2>보내기 전에</h2>' +
  '<section><h3>빨리 확인할 수 있는 문의</h3><ul><li>관련 글의 제목이나 주소</li><li>고쳐야 할 문장과 이유</li><li>근거가 되는 공식 자료의 위치</li></ul></section>' +
  '<section><h3>제공하지 않는 것</h3><ul><li>개별 합격 가능성 예측</li><li>학생부 문장 작성 대행</li><li>파일 첨부와 보고서 첨삭</li></ul></section>' +
  '<section><h3>답변 받는 방법</h3><p>답변은 문의 내용에 따라 입력하신 이메일로 안내합니다. 메일 수신 환경에 따라 스팸함도 확인해 주세요.</p></section></aside>';

// About page: the four original paragraphs, each given the form its content describes
// (a flow, three readers, a does/doesn't contrast, a four-step reading order).
function aboutBody(page) {
  const icon = (slug) => classIcon(classBySlug.get(slug), "../");
  const flow = ["과목 선택", "수업 활동", "탐구보고서", "세특 기록", "서류기반면접"];
  const readers = [
    ["first-research-report", "고등학생", "탐구 주제를 정하기 막막할 때", "first-research-report", "탐구보고서 처음 쓰기"],
    ["credit-system-course-selection", "학부모", "자녀의 과목 선택과 탐구 활동을 이해하고 싶을 때", "credit-system-course-selection", "고교학점제와 과목 선택"],
    ["record-based-interview", "세특·면접을 준비하는 학생", "보고서 내용을 세특과 면접 질문으로 연결할 때", "record-based-interview", "학생부 기반 면접 대비"]
  ];
  const criteria = ["학년", "과목", "진로·계열", "탐구 질문", "자료 조사", "한계와 보완", "세특 포인트", "면접 꼬리질문"];
  const steps = [["학년별 글", "현재 단계의 깊이 확인", "../categories/grade-guide.html"], ["과목별 글", "수업 개념과 연결한 질문 찾기", "../categories/subject-guide.html"], ["진로·계열별 글", "방향 좁히기", "../categories/track-guide.html"], ["면접 대비 글과 칼럼", "탐구를 말로 설명하는 연습", "../categories/interview.html"]];
  return '<section class="section about-hero"><div class="container about-hero-grid"><div><h1>' + esc(page.title) + '</h1><p class="lead">' + esc(page.description) + '</p>' +
    '<h2>이 사이트가 하는 일</h2><p>고교학점제에서는 과목 선택, 수업 활동, 탐구보고서, 세특 기록, 서류기반면접이 따로 움직이지 않습니다. 이 사이트는 학생이 한 번의 탐구를 보고서에서 끝내지 않고 학생부 기록과 면접 답변까지 설명할 수 있도록 흐름을 정리합니다.</p></div>' +
    '<ol class="about-flow" aria-label="하나로 이어지는 준비 흐름">' + flow.map((item) => '<li>' + item + '</li>').join("") + '</ol></div></section>' +
    '<section class="section about-readers"><div class="container"><h2>누구에게 도움이 되나요?</h2><p class="about-lead">탐구 주제를 정하기 막막한 고등학생, 자녀의 과목 선택과 탐구 활동을 이해하려는 학부모, 보고서 내용을 세특과 면접 질문으로 연결하려는 학생을 위해 구성했습니다.</p><div class="about-reader-grid">' +
    readers.map(([iconSlug, who, when, classSlug, classTitle]) => '<a class="about-reader" href="../classes/' + classSlug + '.html"><img src="' + icon(iconSlug) + '" alt="" width="72" height="72" loading="lazy"><strong>' + who + '</strong><span>' + when + '</span><em>' + classTitle + ' 코스</em></a>').join("") + '</div></div></section>' +
    '<section class="section about-criteria"><div class="container"><h2>콘텐츠 작성 기준</h2><p class="about-lead">특정 대학 합격이나 학생부 평가 결과를 보장하지 않습니다. 학년, 과목, 진로·계열, 탐구 질문, 자료 조사, 한계와 보완, 세특 포인트, 면접 꼬리질문을 현실적인 교육 정보 기준으로 연결합니다. 학생부 기재, 교육과정, 고교학점제에 관한 내용은 교육부의 지침과 공식 자료를, 대학별 전형에 관한 내용은 각 대학의 모집요강과 입학처 안내를 기준으로 작성되었습니다. 지역별 운영 방식은 시도교육청과 학교의 안내를 함께 확인해 주세요.</p>' +
    '<div class="about-contrast"><div class="about-not"><h3>보장하지 않는 것</h3><ul><li>특정 대학 합격</li><li>학생부 평가 결과</li></ul></div><div class="about-yes"><h3>연결하는 기준</h3><ul class="about-chips">' + criteria.map((item) => '<li>' + item + '</li>').join("") + '</ul></div></div></div></section>' +
    '<section class="section about-order"><div class="container"><h2>활용 순서</h2><p class="about-lead">학년별 글에서 현재 단계의 깊이를 확인하고, 과목별 글에서 수업 개념과 연결한 질문을 찾으세요. 진로·계열별 글로 방향을 좁힌 뒤 면접 대비 글과 칼럼으로 자신의 탐구를 말로 설명하는 연습을 이어가면 좋습니다.</p>' +
    '<ol class="about-steps">' + steps.map(([title, what, href], index) => '<li><a href="' + href + '"><span class="about-step-no" aria-hidden="true">' + (index + 1) + '</span><strong>' + title + '</strong><span>' + what + '</span></a></li>').join("") + '</ol>' +
    '<div class="about-next"><a class="pill-button primary" href="../classes/index.html">탐구 클래스 둘러보기</a><a class="pill-button" href="../author/index.html">운영자 소개</a></div></div></section>';
}

// The six 정보 pages share one tab bar so readers can move between them directly.
const INFO_PAGES = [["about", "소개"], ["author", "운영자"], ["contact", "문의하기"], ["privacy", "개인정보처리방침"], ["terms", "이용약관"], ["disclaimer", "면책고지"]];
function infoTabs(current) {
  return '<nav class="info-tabs" aria-label="사이트 정보"><div class="container">' + INFO_PAGES.map(([key, label]) => '<a href="../' + key + '/index.html"' + (key === current ? ' aria-current="page"' : '') + '>' + label + '</a>').join("") + '</div></nav>';
}

// 운영자 소개: the original five paragraphs as a profile card, two principle blocks, a quote and a limits note.
function authorBody(page) {
  const team = config.ownerName;
  return '<section class="section author-page"><div class="container"><div class="author-hero-card"><img src="../assets/icons/plus-literacy.svg?v=20261016" alt="" width="112" height="112"><div><p class="author-kicker">' + esc(page.title) + '</p><h1>' + esc(team) + '</h1>' +
    '<p>' + esc(team) + '은 고교학점제 환경에서 학생의 과목 선택, 탐구보고서 작성, 세특 기록, 서류기반면접 준비가 어떻게 연결되는지 학생과 학부모 눈높이로 정리합니다. 좋은 제목을 나열하기보다 학생이 자신의 탐구 과정을 이해하고 직접 설명하도록 구조화된 안내를 만드는 데 초점을 둡니다.</p>' +
    '<p class="author-facts"><span>탐구 글 ' + publishedPosts.length + '편</span><span>칼럼·이슈 ' + publishedColumns.length + '편</span><span>탐구 클래스 ' + classes.length + '개</span></p></div></div>' +
    '<div class="author-grid"><section class="author-block"><h2>전문성의 기준</h2><p>탐구보고서는 학년, 과목, 진로·계열, 수업 개념, 자료 조사 수준에 따라 방향이 달라집니다. 이 요소를 분리하지 않고 주제 선정부터 세특 포인트와 면접 꼬리질문까지 이어지는 흐름으로 검토합니다.</p></section>' +
    '<section class="author-block"><h2>콘텐츠 검토 관점</h2><p>합격을 보장하거나 성과를 과장하는 표현, 학생이 실제로 설명하기 어려운 문장을 피합니다. 대신 주제 선택 이유, 탐구 과정, 근거 자료, 한계와 보완점, 후속 질문처럼 학생이 직접 답할 수 있는 요소를 중심으로 안내합니다.</p>' +
    '<div class="author-avoid"><div><h3>피하는 것</h3>합격 보장, 성과 과장, 설명하기 어려운 문장</div><div><h3>중심에 두는 것</h3>선택 이유, 탐구 과정, 근거 자료, 한계와 보완, 후속 질문</div></div></section>' +
    '<section class="author-block author-quote"><h2>운영 철학</h2><blockquote>좋은 탐구는 멋진 제목보다 좋은 질문에서 시작합니다.</blockquote><p>이 사이트는 보고서를 대신 써주는 곳이 아닙니다. 좋은 탐구는 멋진 제목보다 좋은 질문에서 시작하고, 좋은 기록은 면접에서 자신의 말로 다시 설명할 수 있을 때 힘을 갖는다고 봅니다.</p></section>' +
    '<section class="author-block author-limits"><h2>제작 방식과 검토의 한계</h2><p>학생부 기재, 교육과정, 고교학점제에 관한 내용은 교육부의 지침과 공식 자료를, 대학별 전형에 관한 내용은 각 대학의 모집요강과 입학처 안내를 기준으로 작성되었습니다. 지역별 운영 방식은 시도교육청과 학교의 안내를 함께 확인해 주세요. 일부 가이드는 여러 자료를 모아 정리하며, 공식 자료와 코드·계산·화면 검사는 확인 가능한 범위에서 구분해 수행합니다. 설명용 가상 사례는 실제 학생의 활동·합격 사례가 아니며, 이 사이트의 자체 점검표도 대학 공식 평가표가 아닙니다. 오류 제보는 <a href="../contact/index.html">문의 페이지의 문의 양식</a>을 이용해 주세요.</p></section></div></div></section>';
}

// Policy documents: update badge, a sticky index of the numbered sections, and the text on a paper card.
function docBody(key, page) {
  const updated = (page.html.match(/<p class="doc-updated">([\s\S]*?)<\/p>/) || [])[1];
  let n = 0;
  const toc = [];
  const html = page.html.replace(/<p class="doc-updated">[\s\S]*?<\/p>/, "").replace(/<h2>([\s\S]*?)<\/h2>/g, (match, text) => {
    const id = "doc-" + (++n);
    toc.push('<li><a href="#' + id + '">' + text.replace(/^\s*\d+\.\s*/, "") + '</a></li>');
    return '<h2 id="' + id + '">' + text + '</h2>';
  });
  return '<section class="section doc-page"><div class="container"><header class="doc-head"><h1>' + esc(page.title) + '</h1><p class="lead">' + esc(page.description) + '</p>' + (updated ? '<p class="doc-badge">' + updated + '</p>' : '') + '</header>' +
    '<div class="doc-layout"><nav class="doc-toc" aria-label="' + esc(page.title) + ' 목차"><p>목차</p><ol>' + toc.join("") + '</ol></nav><article class="trust-content doc-body">' + html + '</article></div></div></section>';
}

function renderTrustPage(key, page) {
  const body = infoTabs(key) + (key === "about" ? aboutBody(page) : key === "author" ? authorBody(page) : key === "contact"
    ? '<section class="section contact-page"><div class="container"><h1>' + esc(page.title) + '</h1><p class="lead">' + esc(page.description) + '</p><div class="contact-layout">' + CONTACT_GUIDE + page.html + '</div></div></section>'
    : docBody(key, page));
  return documentHtml({ title: page.title, description: page.description, canonical: SITE_URL + "/" + key + "/", prefix: "../", body, page: key, ads: false });
}

// 404: GitHub Pages serves it at any missing path, so every link is root-relative ("/").
function renderNotFound() {
  const starts = [["/classes/index.html", "탐구 클래스", "목적별 코스로 순서대로 읽기"], ["/posts/index.html", "전체 탐구 글", publishedPosts.length + "편 검색하고 분류로 걸러 보기"], ["/categories/index.html", "분류별 가이드", "학년·과목·계열·세특·면접 기준"], ["/columns/index.html", "칼럼·이슈", "작성 관점과 입시·교육 해설"]];
  const body = '<section class="section nf-page"><div class="container nf-inner"><img src="/assets/images/classes/first-research-report.webp" alt="" width="160" height="160"><p class="nf-code">404</p><h1>찾는 페이지가 없습니다</h1>' +
    '<p class="lead">주소가 바뀌었거나 삭제된 페이지일 수 있습니다. 검색하거나 아래에서 다시 시작해 보세요.</p><p class="nf-search"><button type="button" class="pill-button primary" onclick="var b=document.querySelector(\'.search-open\'); if (b) b.click();">사이트 검색하기</button><a class="pill-button" href="/">홈으로</a></p>' +
    '<div class="nf-links">' + starts.map(([href, title, text]) => '<a href="' + href + '"><strong>' + title + '</strong><span>' + text + '</span></a>').join("") + '</div></div></section>';
  return documentHtml({ title: "페이지를 찾을 수 없습니다", description: "요청한 페이지를 찾을 수 없습니다.", canonical: SITE_URL + "/404.html", prefix: "/", body, page: "not-found", ads: false, robots: "noindex, nofollow" });
}

// HTML sitemap laid out as a site map: jump counts, posts grouped by course, categories, columns, info links.
function renderHtmlSitemap() {
  // Listed by publish date (the date shown), newest first.
  const byPublished = (list) => list.slice().sort((x, y) => String(y.publishedAt).localeCompare(String(x.publishedAt)));
  const writing = byPublished(publishedColumns.filter((item) => item.kind !== "issue"));
  const issues = byPublished(publishedColumns.filter((item) => item.kind === "issue"));
  const columnList = (title, list) => '<div class="map-col"><h3>' + title + ' <span>' + list.length + '</span></h3><ul class="map-list">' + list.map((item) => '<li><a href="../columns/' + esc(item.slug) + '.html">' + esc(item.title) + '</a><span>' + esc(dotDate(item.publishedAt)) + '</span></li>').join("") + '</ul></div>';
  const courses = classes.map((course) => '<section class="map-course"><a class="map-course-head" href="../classes/' + esc(course.slug) + '.html"><img src="' + classIcon(course, "../") + '" alt="" width="44" height="44" loading="lazy"><span><strong>' + esc(course.title) + '</strong><small>' + esc(course.level) + ' · ' + course.lessons.length + '개 글</small></span></a>' +
    '<ol class="map-list">' + course.lessons.map((slug) => '<li><a href="../posts/' + esc(slug) + '.html">' + esc(postBySlug.get(slug).title) + '</a></li>').join("") + '</ol></section>').join("");
  const jump = [["map-posts", classes.length, "개 코스", publishedPosts.length + "편 탐구 글"], ["map-categories", indexableCategories.length, "개 분류", "분류별 가이드"], ["map-columns", publishedColumns.length, "편", "칼럼·이슈"], ["map-info", 9, "개", "안내·정책"]];
  const info = [["/", "홈"], ["../classes/index.html", "탐구 클래스"], ["../posts/index.html", "전체 탐구 글"], ["../books/index.html", "추천도서"], ["../about/index.html", "사이트 소개"], ["../author/index.html", "운영자 소개"], ["../contact/index.html", "문의하기"]];
  const policy = [["../privacy/index.html", "개인정보처리방침"], ["../terms/index.html", "이용약관"], ["../disclaimer/index.html", "면책고지"]];
  const body = '<section class="section map-page"><div class="container"><h1>사이트맵</h1><p class="lead">탐구보고서 작성 가이드의 모든 주요 페이지를 한곳에서 확인할 수 있습니다.</p>' +
    '<nav class="map-jump" aria-label="사이트맵 구역">' + jump.map(([id, n, unit, label]) => '<a href="#' + id + '"><strong>' + n + '</strong><span>' + unit + '</span><em>' + label + '</em></a>').join("") + '</nav>' +
    '<section class="map-section" id="map-posts"><div class="map-head"><h2>탐구 클래스와 탐구 글</h2><p>글 ' + publishedPosts.length + '편을 읽는 순서에 맞춰 코스 ' + classes.length + '개로 묶었습니다.</p></div><div class="map-courses">' + courses + '</div></section>' +
    '<section class="map-section" id="map-categories"><div class="map-head"><h2>분류별 가이드</h2><p>같은 글도 내용에 따라 둘 이상의 분류에서 찾을 수 있습니다.</p></div><div class="map-categories">' +
    indexableCategories.map((item) => '<a href="../categories/' + esc(item.slug) + '.html"><strong>' + esc(item.name) + '</strong><span>' + esc(item.description) + '</span></a>').join("") + '</div></section>' +
    '<section class="map-section" id="map-columns"><div class="map-head"><h2>칼럼</h2><p>작성 칼럼과 입시·교육 이슈 해설, 최신순입니다.</p></div><div class="map-cols">' + columnList("탐구보고서 작성 칼럼", writing) + (issues.length ? columnList("입시·교육 이슈", issues) : '') + '</div></section>' +
    '<section class="map-section map-info" id="map-info"><div class="map-cols"><div class="map-col"><h2>주요 안내</h2><ul class="map-links">' + info.map(([href, label]) => '<li><a href="' + href + '">' + label + '</a></li>').join("") + '</ul></div>' +
    '<div class="map-col"><h2>운영 정책</h2><ul class="map-links">' + policy.map(([href, label]) => '<li><a href="' + href + '">' + label + '</a></li>').join("") + '</ul></div></div></section></div></section>';
  return documentHtml({ title: "사이트맵", description: "탐구보고서 작성 가이드의 분류, 글, 칼럼, 운영 정책 페이지 목록입니다.", canonical: SITE_URL + "/sitemap/", prefix: "../", body, ads: false });
}

function sitemapXml() {
  const staticUrls = [SITE_URL + "/", SITE_URL + "/categories/", ...indexableCategories.map((item) => SITE_URL + "/categories/" + item.slug + ".html"), SITE_URL + "/posts/", SITE_URL + "/columns/", SITE_URL + "/books/", SITE_URL + "/classes/", ...classes.map((item) => SITE_URL + "/classes/" + item.slug + ".html"), SITE_URL + "/author/", SITE_URL + "/about/", SITE_URL + "/contact/", SITE_URL + "/privacy/", SITE_URL + "/terms/", SITE_URL + "/disclaimer/", SITE_URL + "/subjects/", SITE_URL + "/sitemap/"];
  const entries = staticUrls.map((loc) => ({ loc }))
    .concat(publishedPosts.map((item) => ({ loc: SITE_URL + "/posts/" + item.slug + ".html", lastmod: cleanDate(item) })))
    .concat(publishedColumns.map((item) => ({ loc: SITE_URL + "/columns/" + item.slug + ".html", lastmod: cleanDate(item) })));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + entries.map((entry) => '  <url>\n    <loc>' + esc(entry.loc) + '</loc>' + (entry.lastmod ? '\n    <lastmod>' + esc(entry.lastmod) + '</lastmod>' : '') + '\n  </url>').join("\n") + '\n</urlset>\n';
}

pruneGenerated("posts", new Set(["index.html", "detail.html", ...publishedPosts.map((item) => item.slug + ".html")]));
pruneGenerated("columns", new Set(["index.html", "detail.html", ...publishedColumns.map((item) => item.slug + ".html")]));
pruneGenerated("classes", new Set(["index.html", ...classes.map((item) => item.slug + ".html")]));
pruneGenerated("categories", new Set(["index.html", ...indexableCategories.map((item) => item.slug + ".html")]));

const SEARCH_JSON = searchIndex();
const SEARCH_VERSION = crypto.createHash("sha256").update(SEARCH_JSON).digest("hex").slice(0, 10);
write("assets/search-index.json", SEARCH_JSON);
write("index.html", renderHome());
write("posts/index.html", renderPostIndex());
for (const post of publishedPosts) write("posts/" + post.slug + ".html", renderPost(post));
write("categories/index.html", renderCategoryIndex());
for (const category of indexableCategories) write("categories/" + category.slug + ".html", renderCategory(category));
write("columns/index.html", renderColumnIndex());
for (const column of publishedColumns) write("columns/" + column.slug + ".html", renderColumn(column));
for (const [key, page] of Object.entries(trustPages)) write(key + "/index.html", renderTrustPage(key, page));
write("subjects/index.html", renderSubjectPicker());
write("books/index.html", renderBooks());
write("classes/index.html", renderClassIndex());
for (const course of classes) write("classes/" + course.slug + ".html", renderClass(course));
write("sitemap/index.html", renderHtmlSitemap());
write("404.html", renderNotFound());
write("sitemap.xml", sitemapXml());

console.log("static posts: " + publishedPosts.length);
console.log("static columns: " + publishedColumns.length);
console.log(`static categories: ${indexableCategories.length}`);
console.log("sitemap urls: " + (sitemapXml().match(/<loc>/g) || []).length);
