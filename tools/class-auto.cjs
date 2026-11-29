// Picks a 탐구 클래스 course for a post that data/classes.js does not list.
// Used by tools/build-static.cjs (new posts are appended to the chosen course) and tools/test-class-auto.cjs.
// Rules run in order; the first that fires wins. Manual lessons in data/classes.js always take precedence.
"use strict";

// Keyword scores decide among the four track courses: a hit in the title counts 2, elsewhere 1;
// the highest score wins (ties: earlier entry).
const TRACK_KEYWORDS = [
  ["engineering-ai-data-inquiry", ["AI", "인공지능", "소프트웨어", "정보", "데이터", "머신러닝", "알고리즘", "공학계열", "코딩", "컴퓨터"]],
  ["bio-health-inquiry", ["의생명", "보건", "의약", "의학", "생명과학", "식품", "치의", "간호", "수의", "생명", "약학", "미생물", "효소", "소화", "세포", "DNA", "단백질"]],
  ["humanities-social-inquiry", ["인문", "사회", "상경", "경영", "경제", "법학", "법과", "정치와 법", "행정", "정치", "역사", "한국사", "문학", "국어", "영어", "교육", "미디어", "심리"]],
  ["science-math-inquiry", ["수학", "물리", "화학", "과학", "자연", "역학", "에너지"]]
];

function score(text, title = "") {
  let best = null;
  let top = 0;
  for (const [slug, words] of TRACK_KEYWORDS) {
    const hits = words.reduce((sum, word) => sum + (title.includes(word) ? 2 : 0) + (text.includes(word) ? 1 : 0), 0);
    if (hits > top) { top = hits; best = slug; }
  }
  return best;
}

function autoClassFor(post) {
  const primary = (Array.isArray(post.categorySlugs) && post.categorySlugs[0]) || post.categorySlug || "";
  const title = String(post.title || "");
  const subject = String(post.subject || "");
  const track = String(post.track || "");
  if (/도서|독서|책을|추천 도서/.test(title + " " + subject)) return "reading-inquiry";
  if (primary === "credit-system" || /반영과목|권장과목|학과 선택과목|선택과목 가이드|고등학교\?|고교 선택/.test(title)) return "credit-system-course-selection";
  if (primary === "interview") return "record-based-interview";
  if (primary === "student-record") {
    if (/서론|양식|루브릭|쓰는 법|작성법/.test(title)) return "first-research-report";
    if (/심화|빌드업/.test(title)) return "deeper-analysis-writing";
    return "student-record-connection";
  }
  if (/면접/.test(title)) return "record-based-interview";
  if (/오차|한계 분석|한계 쓰는|심화 이론|방어 논리|평가 루브릭/.test(title)) return "deeper-analysis-writing";
  return score(subject, title) || score(track) || "first-research-report";
}

module.exports = { autoClassFor };
