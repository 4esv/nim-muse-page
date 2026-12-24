/* essays.js: search, the month index and the ivy in the margin. The calendar
   is complete without it. */
(function () {
  "use strict";
  var $ = function (s, el) { return [].slice.call((el || document).querySelectorAll(s)); };
  var input = $("[data-search-input]")[0], calendar = $(".calendar")[0];
  if (!input || !calendar) return;
  var rows = $(".writing-row", calendar), months = $(".month", calendar), tabs = $(".month-index a", calendar);
  var status = $(".results-status")[0], empty = $(".empty-state")[0], saving;
  function plain(s) { return s.toLowerCase().replace(/[\u2018\u2019]/g, "'"); }
  var texts = rows.map(function (r) { return plain(r.getAttribute("data-search")); });

  function find() {
    var words = plain(input.value).split(/\s+/).filter(Boolean), left = 0;
    rows.forEach(function (r, i) {
      r.hidden = !words.every(function (w) { return texts[i].indexOf(w) >= 0; });
      if (!r.hidden) left++;
    });
    months.forEach(function (m) { m.hidden = !$(".writing-row:not([hidden])", m).length; });
    calendar.classList.toggle("finding", words.length > 0);
    empty.hidden = left > 0;
    status.textContent = left + (left === 1 ? " essay" : " essays");
    // Safari allows 100 history calls in 30 seconds, so write after a pause
    clearTimeout(saving);
    saving = setTimeout(function () {
      var url = new URL(location.href), q = input.value.trim();
      if (q) url.searchParams.set("q", q); else url.searchParams.delete("q");
      if (url.href !== location.href) history.replaceState(history.state, "", url.href);
    }, 300);
  }
  input.addEventListener("input", find);
  input.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { e.preventDefault(); if (input.value) { input.value = ""; find(); } else input.blur(); }
    if (e.key === "Enter") { var a = $(".writing-row:not([hidden]) h3 a", calendar)[0]; if (a) a.focus(); }
  });
  document.addEventListener("keydown", function (e) {
    calendar.classList.toggle("shut", e.key === "Escape");
    if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    e.preventDefault(); input.focus(); input.select();
  });
  calendar.addEventListener("pointerover", function () { calendar.classList.remove("shut"); });
  /* the month being read, marked in the index */
  var here = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var tab = tabs[months.indexOf(e.target)];
      if (!e.isIntersecting) return tab.removeAttribute("aria-current");
      tab.setAttribute("aria-current", "location");
      tab.parentNode.parentNode.scrollLeft = tab.offsetLeft - 60;
    });
  }, { rootMargin: "-40% 0px -59% 0px" });
  months.forEach(function (m) { here.observe(m); });

  input.value = new URLSearchParams(location.search).get("q") || input.value;
  if (input.value) find();

  /* the ivy: a gold leaf for each essay of the month, a blue flower for each
     landscape. It grows as far as the page has been read, in steps, and stays. */
  if (!window.Illum) return;
  var vines = [], queue = [], calm = matchMedia("(prefers-reduced-motion: reduce)");
  function plant() {
    var cv = queue.shift(), m = cv.parentNode, tall = cv.offsetHeight > cv.offsetWidth;
    if (m && cv.offsetWidth) {
      vines.push({ cv: cv, tall: tall, read: 0, ivy: Illum.border(cv, {
        sides: tall ? "l" : "b", band: (tall ? cv.offsetWidth : cv.offsetHeight) >> 1, seed: m.id,
        gold: +m.dataset.gold, blue: +m.dataset.blue, red: 0 }) });
      grow();
    }
    if (queue.length) requestAnimationFrame(plant);
  }
  function grow() {
    vines.forEach(function (v) {
      if (v.read === 1) return;
      var box = v.cv.getBoundingClientRect(), y = innerHeight * .85 - box.top;
      var r = calm.matches ? 1 : Math.min(1, Math.round((v.tall ? y / box.height : y / innerHeight * 2) * 60) / 60);
      if (box.height && r > v.read) { v.read = r; v.ivy.draw(r); }
    });
  }
  // a canvas hidden by a search never comes near, so it is planted once it shows
  var near = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      near.unobserve(e.target);
      if (queue.push(e.target) === 1) requestAnimationFrame(plant);
    });
  }, { rootMargin: "200px 0px" });
  function replant() {
    near.disconnect();
    vines = []; queue = [];
    $(".ivy", calendar).forEach(function (cv) { var c = cv.cloneNode(); cv.replaceWith(c); near.observe(c); });
  }
  var width = innerWidth, wait;
  addEventListener("scroll", grow, { passive: true });
  addEventListener("resize", function () {
    clearTimeout(wait);
    wait = setTimeout(function () { if (innerWidth !== width) { width = innerWidth; replant(); } }, 200);
  });
  replant();
})();
