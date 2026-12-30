// Header behavior on every built page (tools/build-static.cjs adds this script):
// the "탐구보고서 분류" panel (click/tap, Escape, outside click) and site search over assets/search-index.json.
(function () {
  var script = document.currentScript;
  var root = (script && script.getAttribute("data-root")) || "";
  var version = (script && script.getAttribute("data-index")) || "";

  // Category panel. With a mouse on wide screens it opens on hover (closing shortly after the pointer leaves);
  // click/tap and keyboard always work, which is what touch screens and the narrow scrolling nav use.
  var hoverMenu = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1101px)");
  document.querySelectorAll(".nav-group").forEach(function (group) {
    var toggle = group.querySelector(".nav-toggle");
    var closeTimer = null, hoverOpenedAt = 0;
    function set(open) {
      clearTimeout(closeTimer);
      group.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
    }
    group.addEventListener("mouseenter", function () {
      if (!hoverMenu.matches) return;
      if (!group.classList.contains("is-open")) hoverOpenedAt = Date.now();
      set(true);
    });
    group.addEventListener("mouseleave", function () {
      if (!hoverMenu.matches) return;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(function () { set(false); }, 150);
    });
    toggle.addEventListener("click", function () {
      // A click right after hover opened the panel should not close it again.
      if (hoverMenu.matches && Date.now() - hoverOpenedAt < 400) return;
      set(!group.classList.contains("is-open"));
    });
    document.addEventListener("click", function (event) { if (!group.contains(event.target)) set(false); });
    group.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { set(false); toggle.focus(); }
    });
  });

  // Search dialog, built on first open so pages without JS keep plain links.
  var opener = document.querySelector(".search-open");
  if (!opener || typeof HTMLDialogElement !== "function") return;
  opener.hidden = false;
  var dialog, input, list, status, entries = null;

  function build() {
    dialog = document.createElement("dialog");
    dialog.className = "search-dialog";
    dialog.setAttribute("aria-label", "사이트 검색");
    dialog.innerHTML = '<form method="dialog" class="search-bar"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m16 16 4.5 4.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>' +
      '<input type="search" placeholder="글·칼럼·클래스 검색 (예: 서론, 면접, 생명과학)" aria-label="검색어" autocomplete="off"><button type="submit" class="search-close">닫기</button></form>' +
      '<p class="search-status" role="status" aria-live="polite"></p><ul class="search-results"></ul>';
    document.body.appendChild(dialog);
    input = dialog.querySelector("input");
    list = dialog.querySelector(".search-results");
    status = dialog.querySelector(".search-status");
    input.addEventListener("input", render);
    dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
  }

  function load() {
    if (entries) return Promise.resolve(entries);
    status.textContent = "검색 목록을 불러오는 중입니다.";
    return fetch(root + "assets/search-index.json?v=" + version).then(function (response) {
      if (!response.ok) throw new Error("index " + response.status);
      return response.json();
    }).then(function (data) {
      entries = data.map(function (item) { item.h = (item.t + " " + item.s + " " + item.x + " " + item.k).toLowerCase(); return item; });
      return entries;
    });
  }

  function escapeHtml(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function render() {
    if (!entries) return;
    var terms = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) { list.innerHTML = ""; status.textContent = "찾을 낱말을 입력하세요. 띄어 쓴 낱말은 모두 들어간 글만 보여 줍니다."; return; }
    // Title matches first, then everything else, keeping the newest-first order inside each group.
    var hits = entries.filter(function (item) { return terms.every(function (t) { return item.h.indexOf(t) >= 0; }); });
    hits.sort(function (a, b) {
      var at = terms.every(function (t) { return a.t.toLowerCase().indexOf(t) >= 0; }) ? 0 : 1;
      var bt = terms.every(function (t) { return b.t.toLowerCase().indexOf(t) >= 0; }) ? 0 : 1;
      return at - bt;
    });
    status.textContent = hits.length ? hits.length + "개를 찾았습니다." : "찾는 글이 없습니다. 다른 낱말로 검색해 보세요.";
    list.innerHTML = hits.slice(0, 30).map(function (item) {
      return '<li><a href="' + root + escapeHtml(item.u) + '"><span class="search-kind">' + escapeHtml(item.k) + '</span><strong>' + escapeHtml(item.t) + '</strong><span class="search-summary">' + escapeHtml(item.s) + '</span></a></li>';
    }).join("");
  }

  function open() {
    if (!dialog) build();
    dialog.showModal();
    input.focus();
    load().then(render, function () { status.textContent = "검색 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요."; });
  }

  opener.addEventListener("click", open);
  // "/" opens search when the reader is not typing in a field.
  document.addEventListener("keydown", function (event) {
    var tag = (event.target.tagName || "").toLowerCase();
    if (event.key === "/" && tag !== "input" && tag !== "textarea" && !event.target.isContentEditable) {
      event.preventDefault();
      open();
    }
  });
})();
