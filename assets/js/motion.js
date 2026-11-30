// Scroll interactions on every page (tools/build-static.cjs adds this script):
// reveal-on-scroll for cards/sections, header shadow, back-to-top button, reading progress on posts,
// and the home card carousels. Content is fully visible without JS; reduced-motion users get no animation.
(function () {
  var root = document.documentElement;
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Reveal: hide only after JS runs, so no-JS and crawlers see everything.
  var targets = document.querySelectorAll(".section-title-center, .feature-card, .landing-band .card, .class-card, .post-row, .class-group-head, .list-block, main .grid > .card, .aside-block, .class-section");
  if (!reduce && "IntersectionObserver" in window && targets.length) {
    root.classList.add("motion-ready");
    var siblingIndex = function (el) { var i = 0; while ((el = el.previousElementSibling)) i++; return i; };
    var done = function (el) { el.classList.remove("reveal", "is-visible"); el.style.transitionDelay = ""; };
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);
        el.classList.add("is-visible");
        // Drop the reveal classes afterwards so hover transforms on cards keep working.
        setTimeout(function () { done(el); }, 900 + (parseFloat(el.style.transitionDelay) || 0) * 1000);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    targets.forEach(function (el) {
      if (el.closest(".article-body") || el.hidden) return;
      el.classList.add("reveal");
      el.style.transitionDelay = Math.min(siblingIndex(el), 4) * 0.07 + "s";
      io.observe(el);
    });
    // Fast scrolls or anchor jumps can skip the observer; anything that has reached the screen is shown anyway.
    var sweep = function () {
      document.querySelectorAll(".reveal:not(.is-visible)").forEach(function (el) {
        if (el.getBoundingClientRect().top < window.innerHeight) {
          io.unobserve(el);
          el.classList.add("is-visible");
          setTimeout(function () { done(el); }, 900);
        }
      });
    };
    var sweepTimer = null;
    window.addEventListener("scroll", function () { clearTimeout(sweepTimer); sweepTimer = setTimeout(sweep, 120); }, { passive: true });
    window.addEventListener("hashchange", sweep);
  }

  // Home relay track: the rail draws once, stage by stage, when the section comes into view.
  if (!reduce && "IntersectionObserver" in window) {
    document.querySelectorAll(".chain").forEach(function (chain) {
      chain.classList.add("chain--pending");
      var watch = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        chain.classList.remove("chain--pending");
        watch.disconnect();
      }, { threshold: 0.35 });
      watch.observe(chain);
    });
  }

  // Header shadow, back-to-top and reading progress share one passive scroll listener.
  var header = document.querySelector(".site-header");
  var top = document.createElement("button");
  top.type = "button";
  top.className = "to-top";
  top.setAttribute("aria-label", "맨 위로");
  top.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  document.body.appendChild(top);
  var article = /^(post|column)-detail$/.test(document.body.getAttribute("data-page") || "") ? document.querySelector(".article-body") : null;
  var bar = null;
  if (article) {
    bar = document.createElement("div");
    bar.className = "read-progress";
    bar.setAttribute("aria-hidden", "true");
    document.body.appendChild(bar);
  }
  var ticking = false;
  function update() {
    ticking = false;
    var y = window.scrollY || root.scrollTop;
    if (header) header.classList.toggle("is-scrolled", y > 8);
    top.classList.toggle("is-shown", y > 600);
    if (bar) {
      var rect = article.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var ratio = total > 0 ? Math.min(1, Math.max(0, -rect.top / total)) : 1;
      bar.style.transform = "scaleX(" + ratio + ")";
    }
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  update();

  // Home carousels: arrows move one page of cards; the page dots (active page drawn as a bar) show
  // that more cards follow and let readers jump to a page.
  document.querySelectorAll(".carousel").forEach(function (carousel) {
    var track = carousel.querySelector(".carousel-track");
    var buttons = carousel.querySelectorAll(".carousel-btn");
    var dots = document.createElement("div");
    dots.className = "carousel-dots";
    carousel.appendChild(dots);
    var perPage = 1, step = 1, pages = 1;
    function measure() {
      var card = track.firstElementChild;
      if (!card) return;
      var gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      step = card.getBoundingClientRect().width + gap;
      perPage = Math.max(1, Math.round((track.clientWidth + gap) / step));
      var count = Math.max(1, Math.ceil(track.children.length / perPage));
      if (count !== pages || !dots.children.length) {
        pages = count;
        dots.textContent = "";
        for (var i = 0; i < pages; i++) {
          var dot = document.createElement("button");
          dot.type = "button";
          dot.setAttribute("aria-label", (i + 1) + " / " + pages + " 페이지");
          dot.addEventListener("click", go.bind(null, i));
          dots.appendChild(dot);
        }
      }
      dots.hidden = pages < 2;
      sync();
    }
    function go(page) {
      track.scrollTo({ left: Math.min(page * perPage * step, track.scrollWidth - track.clientWidth), behavior: reduce ? "auto" : "smooth" });
    }
    function current() {
      if (track.scrollLeft >= track.scrollWidth - track.clientWidth - 2) return pages - 1;
      return Math.min(pages - 1, Math.round(track.scrollLeft / (perPage * step)));
    }
    function sync() {
      var max = track.scrollWidth - track.clientWidth - 2;
      buttons[0].disabled = track.scrollLeft <= 2;
      buttons[1].disabled = track.scrollLeft >= max;
      var active = current();
      [].forEach.call(dots.children, function (dot, i) {
        if (i === active) dot.setAttribute("aria-current", "true"); else dot.removeAttribute("aria-current");
      });
    }
    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        go(current() + Number(button.getAttribute("data-dir")));
      });
    });
    track.addEventListener("scroll", sync, { passive: true });
    window.addEventListener("resize", measure);
    measure();
  });
})();
