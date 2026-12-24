/* pages.js: grows the border of the About page, in steps, from the counts
   grow.py stamps on the canvas: gold leaves, blue flowers, red strawberries.
   A wide leaf has one border all round. A phone has two strips, head and foot,
   that share the counts; each is drawn when it is about to be seen. */
(function () {
  "use strict";
  var head = document.querySelector(".vellum-border"), foot = document.querySelector(".vellum-foot");
  if (!head || !window.Illum) return;
  var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches, width = 0, grown = new Map();
  // without motion the border arrives whole, so it must not arrive late
  var idle = still ? function (f) { f(); } : window.requestIdleCallback || function (f) { setTimeout(f, 30); };

  function paint(cv) {
    var small = foot.clientWidth > 0, share = cv === foot ? Math.floor : Math.ceil, t = grown.get(cv) || (still ? 1 : 0);
    function part(n) { return small ? share(n / 2) : +n; }
    var art = window.Illum.border(cv, { sides: small ? "t" : "tlbr", band: small ? cv.clientHeight / 2 : 54, seed: "colophon" + (cv === foot ? 2 : ""),
      gold: part(head.dataset.essays), blue: part(head.dataset.landscapes), red: part(head.dataset.experiments) });
    (function step() {
      grown.set(cv, t = Math.min(1, t + 1 / 30)); art.draw(t);
      if (t < 1) setTimeout(step, 83);
    })();
  }

  var seen = new IntersectionObserver(function (all) {
    all.forEach(function (e) { if (e.isIntersecting && e.target.clientWidth) { seen.unobserve(e.target); idle(function () { paint(e.target); }, { timeout: 400 }); } });
  }, { rootMargin: "25% 0px" });
  function watch() { width = head.clientWidth; seen.observe(head); seen.observe(foot); }
  window.addEventListener("resize", function () { if (head.clientWidth !== width) watch(); });
  watch();
})();
