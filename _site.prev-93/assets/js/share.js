// Share bar (tools/build-static.cjs shareBar). Naver/Band/Facebook/X are plain links.
// KakaoTalk has no web share URL without the Kakao SDK, so the button opens the phone's share sheet
// (KakaoTalk is listed there) and falls back to copying the link on desktop.
// shortcut: no Kakao SDK; add Kakao.Share with a JS app key if a desktop KakaoTalk card is needed.
(function () {
  var canShare = typeof navigator.share === "function";
  var canCopy = !!(navigator.clipboard && navigator.clipboard.writeText);
  document.querySelectorAll(".share-bar").forEach(function (bar) {
    var data = { title: bar.getAttribute("data-share-title"), url: bar.getAttribute("data-share-url") };
    var status = bar.querySelector(".share-status");
    function say(text) { status.textContent = text; }
    function copy(done) {
      navigator.clipboard.writeText(data.url).then(function () { say(done); }, function () { say("복사하지 못했습니다. 주소창의 링크를 복사해 주세요."); });
    }
    function show(cls, handler) {
      var button = bar.querySelector(".share-" + cls);
      if (!button) return;
      button.hidden = false;
      button.addEventListener("click", handler);
    }
    if (canShare || canCopy) show("kakao", function () {
      if (canShare) navigator.share(data).catch(function () {});
      else copy("링크를 복사했습니다. 카카오톡 대화창에 붙여 넣어 보내 주세요.");
    });
    if (canCopy) show("link", function () { copy("링크를 복사했습니다."); });
    if (canShare) show("more", function () { navigator.share(data).catch(function () {}); });
  });
})();
