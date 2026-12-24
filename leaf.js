/* leaf.js: paints the initial, levels each gloss with the line that cites it
   (or opens it under that line on a narrow screen), and grows the ivy as far as
   you have read. The essay reads the same without it. */
(function () {
  "use strict";
  var root = document.documentElement, page = document.querySelector(".page"), art = page && page.querySelector("article");
  if (!art) return;
  page.classList.add("laid");
  // the whole leaf is the main landmark; the header stands inside it, so it is no banner
  page.setAttribute("role", "main");
  var head = page.querySelector(".site-header");
  if (head) head.setAttribute("role", "group");
  var $ = function (s) { return Array.prototype.slice.call(art.querySelectorAll(s)); };
  var slug = location.pathname.split("/").pop().replace(/\.html$/, "");
  var wide = matchMedia("(min-width: 1080px)"), inner = matchMedia("(min-width: 700px)");
  var still = matchMedia("(prefers-reduced-motion: reduce)");
  function canvas(cls, host) {
    var c = document.createElement("canvas");
    c.className = cls; c.setAttribute("aria-hidden", "true"); host.appendChild(c);
    return c;
  }

  /* the initial, painted in place of the first letter, which stays in the text. A quote or a digit gets none */
  var first = $(":scope > p")[0], cap = first && /^\s*([A-Za-z])/.exec(first.textContent), versal;
  if (first && !cap) {
    // its box goes, and the paragraph keeps its height, so nothing under it moves
    first.style.minHeight = first.offsetHeight + "px";
    first.classList.add("plain");
  }
  // a quotation mark and a capital are too wide for the space kept beside a section's letter
  $(":scope > h2 + p").forEach(function (p) { if (/^\s*[^\w\s]/.test(p.textContent)) p.classList.add("plain"); });
  function illuminate() {
    if (!cap || !window.Illum) return;
    if (versal) versal.remove();
    versal = canvas("versal", first);
    Illum.initial(versal, cap[1].toUpperCase(), { seed: slug, size: inner.matches ? 72 : 52 }).ready.then(function (paint) {
      var t = still.matches ? 14 : 0;
      first.classList.add("painted");
      (function step() { paint.draw(t / 14); if (t++ < 14) setTimeout(step, 80); })();
    });
  }

  /* the glosses */
  var deck = page.querySelector(".deck"), end = page.querySelector(".essay-nav") || page.querySelector(".essay-foot");
  // the portrait at the end is large, so it is fetched only as you come to it
  if (end) new IntersectionObserver(function (es, io) {
    if (es.some(function (e) { return e.isIntersecting; })) { end.classList.add("near"); io.disconnect(); }
  }, { rootMargin: "100% 0px" }).observe(end);
  // how far down the page an element starts, or the page's own height when there is none
  function down(el) {
    var p = page.getBoundingClientRect();
    return (el ? el.getBoundingClientRect().top : p.bottom) - p.top;
  }
  var notes = $(".footnotes p[id]").map(function (el) {
    return { el: el, refs: $('a.fn[href="#' + el.id + '"]') };
  }).filter(function (n) { return n.refs.length; });
  var all = notes.length === $(".footnotes p").length;
  function gloss() {
    var side = wide.matches && all;
    // hidden for the frame in which they move, so nothing is seen to jump
    if (side && !root.classList.contains("glossed")) {
      root.classList.add("setting");
      requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.remove("setting"); }); });
    }
    root.classList.toggle("glossed", side);
    notes.forEach(function (n) { n.el.style.top = ""; });
    if (!side) return;
    var y = deck ? down(deck) + deck.offsetHeight + 40 : 0, max = down(end) - 32, h;
    var col = notes.map(function (n) {
      return { n: n, at: down(n.refs[0]), h: n.el.offsetHeight + 24 };
    }).sort(function (a, b) { return a.at - b.at; });
    col.forEach(function (c) { c.y = y = Math.max(y, c.at); y += c.h; });
    for (h = col.length; h--;) { col[h].y = Math.min(col[h].y, max - col[h].h); max = col[h].y; }
    if (col.length && col[0].y < 0) { root.classList.remove("glossed"); return; }
    col.forEach(function (c) {
      c.n.el.style.top = Math.round(c.y) + "px";
      c.n.el.style.setProperty("--tie", Math.max(0, Math.round(c.y - c.at)) + "px");
    });
  }
  function pair(el) {
    var id = el && el.closest && (el.closest("a.fn[href^='#fn']") || el.closest(".footnotes p[id]"));
    return id && notes.filter(function (n) { return n.el === id || n.refs.indexOf(id) >= 0; })[0];
  }
  function light(e) {
    var now = pair(e.target);
    if (!root.classList.contains("glossed")) now = null;
    notes.forEach(function (n) {
      n.refs.concat(n.el).forEach(function (el) { el.classList.toggle("lit", n === now); });
    });
  }
  ["mouseover", "focusin"].forEach(function (t) { page.addEventListener(t, light); });

  function close(ref) { ref.setAttribute("aria-expanded", "false"); ref.nextNote.remove(); ref.nextNote = null; }
  art.addEventListener("click", function (e) {
    var a = e.target.closest("a.fn"), n = a && pair(a), back = a && a.closest(".note");
    if (back) { e.preventDefault(); a = back.ref; close(a); a.focus({ preventScroll: true }); return; }
    if (!n || e.metaKey || e.ctrlKey) return;
    if (root.classList.contains("glossed")) {
      e.preventDefault();
      var to = n.el;
      if (a.closest(".footnotes")) to = n.from || n.refs[0]; else n.from = a;
      to.focus({ preventScroll: true });
      to.scrollIntoView({ block: "nearest" });
      return;
    }
    if (a.closest(".footnotes")) return;
    e.preventDefault();
    if (a.nextNote) { close(a); return; }
    var box = document.createElement("span");
    box.className = "note"; box.setAttribute("role", "note"); box.innerHTML = n.el.innerHTML;
    box.ref = a; a.nextNote = box; a.after(box); a.setAttribute("aria-expanded", "true");
  });
  notes.forEach(function (n) { n.el.tabIndex = -1; });

  /* the ivy: its tip runs a little ahead of the reading, in steps, and what has grown stays.
     The first bed is short, so it shows soon; each later one is planned before it is reached. */
  var bar = document.getElementById("progress"), beds = [], tall, fin, tick, read = 0, goal = 0, TOP = 96;
  function plant() {
    clearTimeout(tick);
    beds.forEach(function (b) { if (b.cv) b.cv.remove(); });
    beds = []; tick = read = goal = 0;
    var on = inner.matches && window.Illum, y, h;
    root.classList.toggle("ivied", !!on);
    if (!on) return follow();
    tall = down(page.querySelector(".essay-nav a:last-child") || end) - 24 - TOP >> 1 << 1;
    fin = art.getBoundingClientRect().bottom + scrollY;
    for (y = 0; y < tall; y += h) {
      h = y ? 2400 : 1200;
      if (tall - y - h < 800) h = tall - y;
      beds.push({ y: y, h: h });
    }
    sow(beds[0], 0).ready.then(follow);
  }
  function sow(b, i) {
    b.cv = canvas("ivy", page);
    b.cv.style.cssText = "top:" + (TOP + b.y) + "px;height:" + (b.h + 12) + "px";
    return b.vine = Illum.border(b.cv, { sides: "l", band: b.cv.offsetWidth >> 1, seed: slug + i, gold: b.h / 30, blue: b.h / 260, red: b.h / 1200 });
  }
  function follow() {
    if (beds.length) {
      goal = scrollY + innerHeight >= fin ? tall + 12 : Math.max(goal, Math.ceil((scrollY + innerHeight * .7 - TOP) / 16) * 16);
      if (goal > read && !tick) grow();
      return;
    }
    var far = root.scrollHeight - innerHeight, now = far > 0 ? Math.round(scrollY / far * 48) / 48 : 0;
    if (bar && now !== read) bar.style.setProperty("--read", read = now);
  }
  function grow() {
    read = still.matches ? goal : Math.min(goal, Math.max(read, goal - innerHeight) + Math.max(24, (goal - read) >> 2));
    beds.forEach(function (b, i) {
      if (!b.vine && read > b.y - 1000) sow(b, i);
      if (read > b.y) b.vine.draw((read - b.y) / (b.h + 12));
    });
    tick = read < goal ? setTimeout(grow, 70) : 0;
  }
  addEventListener("scroll", follow, { passive: true });

  var width, high, wait;
  function set() {
    width = innerWidth; high = art.offsetHeight;
    gloss(); illuminate(); plant();
    // code that scrolls sideways can be reached from the keyboard
    $("pre").forEach(function (p) { if (p.scrollWidth > p.clientWidth) p.tabIndex = 0; });
  }
  addEventListener("resize", function () {
    clearTimeout(wait);
    wait = setTimeout(function () { if (innerWidth === width) return follow();
      if (first) first.style.minHeight = "";
      set();
    }, 120);
  });
  matchMedia("(min-height: 501px)").addEventListener("change", set);
  addEventListener("load", function () { if (high && art.offsetHeight !== high) set(); });
  function start() {
    set();
    var to = notes.filter(function (n) { return "#" + n.el.id === location.hash; })[0];
    if (to) to.el.scrollIntoView({ block: "center" });
  }
  document.fonts.load('42px "Jacquard 12"').then(function () { return document.fonts.ready; }).then(start, start);
})();
