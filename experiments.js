/* experiments.js: cuts each cover into a hole in the parchment and hems it.
   Drawn at one art pixel per 2 CSS px. The thread runs round once, when a hole
   scrolls into view; pointing at a hole, or focusing it, opens it wider.
   Both move in whole steps, and neither moves under reduced motion.
   Holes are cut one at a time, when idle, and only near the screen. */
(function () {
  "use strict";
  var PAD = 14, OPEN = 8, POINTS = 240, still = window.matchMedia("(prefers-reduced-motion: reduce)");
  var THREADS = [["green", "leaf"], ["rubric-fill", "leaf"], ["lapis-fill", "leaf"], ["leaf", "rubric-fill"]];
  var LONG = [9, 6, 7, 6], SOON = { timeout: 400 }, idle = window.requestIdleCallback || function (f) { setTimeout(f, 30); };
  var colors = {}, queue = [], busy = false;

  function ink(name) { return colors[name] || (colors[name] = getComputedStyle(document.documentElement).getPropertyValue("--" + name).trim()); }
  function later(job) { queue.push(job); if (!busy) { busy = true; idle(next, SOON); } }
  function next() { queue.shift()(); if (queue.length) idle(next, SOON); else busy = false; }

  function random(seed) {
    var s = 2166136261;
    for (var i = 0; i < seed.length; i++) s = Math.imul(s ^ seed.charCodeAt(i), 16777619) >>> 0;
    return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }

  function hole(card, n) {
    var cover = card.querySelector(".project-cover");
    if (!cover || !cover.querySelector("img")) return;
    var cv = document.createElement("canvas"), g = cv.getContext("2d"), W = 0, H = 0, shapes = {};
    var thread = 1, wide = 0, goal = 0, timer = 0;
    cv.className = "hole";
    cv.setAttribute("aria-hidden", "true");

    // the outline: walk out from the middle until the edge, all the way round
    function shape(w) {
      if (shapes[w]) return shapes[w];
      var rnd = random(card.querySelector("a[href]").getAttribute("href").replace(/^.*=/, "")), size = Math.min(1, H / 260);
      var waves = [2, 3, 4, 5, 7, 11].map(function (k) { return [k, size * (k > 5 ? 1.2 : 3) * (0.4 + rnd() * 0.9), rnd() * 6.283]; });
      var hw = W / 2 - PAD - 12 + w, hh = H / 2 - PAD - 12 + w, r = Math.min(hw, hh) * 0.42, bx = W / 2 - PAD - 1, by = H / 2 - PAD - 1;
      var ring = [], i, j, a, c, s, wob, lo, hi, m, qx, qy, d;
      for (i = 0; i < POINTS; i++) {
        a = i / POINTS * 6.2832 - 1.9; c = Math.cos(a); s = Math.sin(a); wob = 0;
        var at = Math.atan2(s / hh, c / hw);
        for (j = 0; j < 6; j++) wob += waves[j][1] * Math.sin(waves[j][0] * at + waves[j][2]);
        for (lo = 0, hi = W, j = 0; j < 11; j++) {
          m = (lo + hi) / 2; qx = Math.abs(c * m) - hw + r; qy = Math.abs(s * m) - hh + r;
          d = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r + wob;
          // never past the edge of the picture itself
          if (Math.max(d, Math.abs(c * m) - bx, Math.abs(s * m) - by) < 0) lo = m; else hi = m;
        }
        ring.push([W / 2 + c * lo, H / 2 + s * lo]);
      }
      // the hole as one run of pixels in every row and in every column, and every stitch in the order it is sewn
      var left = new Array(H + 8).fill(W), right = new Array(H + 8).fill(0), top = new Array(W + 8).fill(H), foot = new Array(W + 8).fill(0), sewn = [[], []], run = 0, k = 0;
      for (i = 0; i < POINTS; i++) {
        var p = ring[i], q = ring[(i + 1) % POINTS], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1, steps = Math.ceil(len * 1.5);
        for (j = 0; j < steps; j++) {
          var x = p[0] + dx * j / steps, y = p[1] + dy * j / steps, col = Math.floor(x), row = Math.floor(y), when = i + j / steps, silk = Math.floor(k / 12) % 2;
          left[row] = Math.min(left[row], col); right[row] = Math.max(right[row], col + 1);
          top[col] = Math.min(top[col], row); foot[col] = Math.max(foot[col], row + 1);
          sewn[silk].push([when, col, row]);
          run += len / steps;
          if (run < 4) continue;
          run = 0; k++;
          for (m = 1; m < LONG[k % 4]; m++) sewn[silk].push([when, Math.floor(x + dy / len * m), Math.floor(y - dx / len * m)]);
        }
      }
      return (shapes[w] = { left: left, right: right, top: top, foot: foot, sewn: sewn });
    }

    function fill(color, rects) {
      g.fillStyle = color; g.beginPath();
      for (var i = 0; i < rects.length; i++) if (rects[i][2] > 0 && rects[i][3] > 0) g.rect(rects[i][0], rects[i][1], rects[i][2], rects[i][3]);
      g.fill();
    }

    function sew(from, to) {
      shape(wide).sewn.forEach(function (list, c) {
        g.fillStyle = ink(THREADS[n % THREADS.length][c]); g.beginPath();
        for (var i = 0; i < list.length; i++) if (list[i][0] >= from * POINTS && list[i][0] < to * POINTS) g.rect(list[i][1], list[i][2], 1, 1);
        g.fill();
      });
    }

    // everything outside the hole, line by line: paper, then the lip, one light pixel and one dark
    function around(lo, hi, lines, size, rect) {
      var page = [], lip = [], edge = [], i, j, b, l, r;
      for (i = 0; i < lines; i++) {
        if (lo[i] >= size) { if (lines === H) page.push(rect(i, 0, size)); continue; }
        l = [lo[i], size, size]; r = [hi[i], 0, 0];
        for (b = 1; b < 3; b++) for (j = -b; j <= b; j++) if (lo[i + j] < size) { l[b] = Math.min(l[b], lo[i + j] - b); r[b] = Math.max(r[b], hi[i + j] + b); }
        page.push(rect(i, 0, l[2]), rect(i, r[2], size));
        lip.push(rect(i, l[2], l[1]), rect(i, r[1], r[2]));
        edge.push(rect(i, l[1], l[0]), rect(i, r[0], r[1]));
      }
      fill(ink("paper"), page); fill(ink("line"), lip); fill(ink("stem"), edge);
    }
    function across(y, from, to) { return [from, y, to - from, 1]; }
    function down(x, from, to) { return [x, from, 1, to - from]; }

    function draw() {
      var s = shape(wide), shade = [], i;
      // the page is thicker than it looks: it shades the world at the top left
      for (i = 4; i < H; i++) if (s.left[i] < W) shade.push(across(i, s.left[i], Math.min(s.right[i], (s.left[i - 4] < W ? s.left[i - 4] : W) + 2)));
      for (i = 2; i < W; i++) if (s.top[i] < H) shade.push(down(i, s.top[i], Math.min(s.foot[i], (s.top[i - 2] < H ? s.top[i - 2] : H) + 4)));
      g.clearRect(0, 0, W, H);
      fill("rgba(0,0,0,.55)", shade);
      around(s.left, s.right, H, W, across);
      around(s.top, s.foot, W, H, down);
      sew(0, thread);
    }

    function measure() {
      var w = Math.round(cover.clientWidth / 2) + 2 * PAD, h = Math.round(cover.clientHeight / 2) + 2 * PAD;
      if (w === W && h === H) return false;
      W = w; H = h; shapes = {};
      return true;
    }
    function cut() { cv.width = W; cv.height = H; draw(); if (!cv.parentNode) cover.appendChild(cv); }

    function tick() {
      timer = 0;
      if (wide !== goal) {
        wide = still.matches ? goal : wide + (goal > wide ? 2 : -2);
        thread = 1; draw();
      } else if (thread < 1) {
        var from = thread;
        thread = Math.min(1, thread + 1 / 14); sew(from, thread);
      }
      if (thread < 1 || wide !== goal) timer = setTimeout(tick, 70);
    }
    function open(on) { goal = on ? OPEN : 0; if (W && !timer) tick(); }

    card.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") open(true); });
    card.addEventListener("pointerleave", function () { open(false); });
    card.addEventListener("focusin", function () { open(true); });
    card.addEventListener("focusout", function () { open(false); });
    window.addEventListener("nim:theme", function () { colors = {}; if (W) draw(); }); // at once, or the old parchment flashes
    window.addEventListener("resize", function () { if (W && measure()) later(cut); });

    // cut it a screen early; sew it when it arrives. What is on screen at the start is already sewn.
    var atStart = true;
    new IntersectionObserver(function (seen, io) {
      if (!seen[0].isIntersecting) { atStart = false; return; }
      io.disconnect();
      if (!atStart && !still.matches) thread = 0;
      later(function () { measure(); shape(wide); }); // two slots: tracing the outline, then painting it
      later(cut);
      if (thread) return;
      new IntersectionObserver(function (seen, io) {
        if (!seen[0].isIntersecting) return;
        io.disconnect(); if (!timer) timer = setTimeout(tick, 70);
      }, { threshold: 0.3 }).observe(cover);
    }, { rootMargin: "60% 0px" }).observe(cover);
  }

  document.querySelectorAll(".experiments .project-card").forEach(hole);
})();
