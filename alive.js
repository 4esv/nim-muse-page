/* alive.js: Alive.watch(img) makes a pixel landscape breathe. A worker (this
   same file) reads the picture's own pixels and finds what gives light: specks
   alone in the dark (stars, bubbles, snow) and long warm runs (veins, trails,
   beams). Specks wink, crossed stars flare, light runs along the gold, five
   steps a second on one clock. A picture lives for five seconds when it comes
   on screen, then rests; pointing at it, or focus, wakes it for five more.
   Never under reduced motion. */
(function () {
  "use strict";

  function scan(bmp) {
    // full art is 4 image pixels per art pixel, a -px file is 1
    var k = bmp.width > 1000 ? 4 : 1, W = Math.round(bmp.width / k), H = Math.round(bmp.height / k);
    var g = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true }), n = W * H, Q = W + 1, day = 0, i, z, p, l, q;
    g.imageSmoothingEnabled = false;
    g.drawImage(bmp, 0, 0, W, H);
    p = g.getImageData(0, 0, W, H).data;
    var L = new Float32Array(n), S = new Float64Array(Q * (H + 1)), V = S.slice(), lit = new Uint8Array(n), specks = [], runs = [];
    for (i = 0; i < n; i++) {
      l = L[i] = p[i * 4] * 0.3 + p[i * 4 + 1] * 0.59 + p[i * 4 + 2] * 0.11;
      q = i + (i / W | 0) + Q + 1; day += l / n;
      S[q] = l + S[q - 1] + S[q - Q] - S[q - Q - 1];
      V[q] = l * l + V[q - 1] + V[q - Q] - V[q - Q - 1];
    }
    // sum of T over the 11 by 11 around z; near.n is how many pixels that is
    function near(T, z) {
      var x = z % W, y = z / W | 0, a = Math.max(0, x - 5), b = Math.min(W, x + 6), u = Math.max(0, y - 5) * Q, v = Math.min(H, y + 6) * Q;
      near.n = (b - a) * (v - u) / Q;
      return T[v + b] - T[u + b] - T[v + a] + T[u + a];
    }
    // breadth first over one connected light
    function flood(from, mark) {
      var at = [from], far = [0], q, d, x, z;
      lit[from] = mark;
      for (q = 0; q < at.length; q++) for (d = 0; d < 9; d++) {
        x = at[q] % W + d % 3 - 1; z = at[q] + d % 3 - 1 + ((d / 3 | 0) - 1) * W;
        if (x < 0 || x >= W || !lit[z] || lit[z] === mark) continue;
        lit[z] = mark; at.push(z); far.push(far[q] + 1);
      }
      return { at: at, far: far, end: at[q - 1], len: far[q - 1] };
    }
    for (z = 0; z < n; z++) { l = near(S, z) / near.n; lit[z] = l < 120 && L[z] > l * 1.45 + 26; }
    for (z = 0; z < n; z++) if (lit[z] === 1) {
      var f = flood(z, 2), at = f.at, top = z, warm = 0, s = 0, v = 0;
      at.forEach(function (o) { warm += p[o * 4] - p[o * 4 + 2]; s += L[o]; v += L[o] * L[o]; if (L[o] > L[top]) top = o; });
      if (at.length < 15) {
        // alone in the dark: the rest of the 11 by 11 is even
        s = near(S, top) - s; v = near(V, top) - v; s /= near.n -= at.length;
        if (s > 90 || v / near.n - s * s > 260) continue;
        i = Math.max(0, z - W * 2 - 2) * 4;
        specks.push({ at: at, top: top, big: at.length > 4 && L[top] > 170, key: Math.imul(z + 1, 2654435761) >>> 0, sky: "rgb(" + p.slice(i, i + 3) + ")" });
      } else if (day < 105 && at.length > 24 && warm / at.length > 45) {
        // a line is lit from its lower end, a burst from its heart
        var e = flood(f.end, 3), r = flood(e.end, 4);
        runs.push(r.len * 3 < at.length ? flood(top, 5) : e.end > f.end ? r : flood(f.end, 5));
      }
    }
    specks.sort(function (a, b) { return a.key - b.key; });
    return { W: W, H: H, specks: specks.slice(0, day > 105 ? 3 : 170), runs: runs };
  }

  if (typeof document === "undefined") {
    self.onmessage = function (e) {
      fetch(e.data, { cache: "force-cache" }).then(function (r) { return r.blob(); }).then(createImageBitmap)
        .then(function (b) { postMessage({ src: e.data, lights: scan(b) }); }).catch(function () {});
    };
    return;
  }

  var LIFE = 25, all = [], t = 0, timer, worker, calm = matchMedia("(prefers-reduced-motion: reduce)"), GLOW = "#fff6d2", me = document.currentScript.src;

  // left is how many steps the picture still has: nothing starts that cannot end
  function paint(c, s, left) {
    var g = c.getContext("2d"), W = s.W, hush = Math.min(1, left / 4, (LIFE - left) / 4);
    function dot(z, a) { g.globalAlpha = a; g.fillRect(z % W, z / W | 0, 1, 1); }
    g.clearRect(0, 0, W, s.H);
    s.specks.forEach(function (o) {
      var now = (t + o.key % 997) % ((o.big ? 26 : 14) + o.key % 40), i;
      if (now > 2 || left + now < 3) return;
      g.fillStyle = o.big ? GLOW : o.sky;
      if (o.big) for (i = now === 1 ? 4 : 3; i--;) [i, -i, i * W, -i * W].forEach(function (d) { dot(o.top + d, 0.9 - i * 0.22); });
      else o.at.forEach(function (z) { dot(z, now === 1 ? 0.9 : 0.5); });
    });
    g.fillStyle = GLOW;
    s.runs.forEach(function (r) {
      var gap = Math.max(60, Math.min(130, r.len + 40));
      r.at.forEach(function (z, i) {
        var d = ((t * 2 - r.far[i]) % gap + gap) % gap;
        if (d < 8) dot(z, hush * (0.72 - d * 0.085));
      });
    });
  }

  // the canvas lies on the picture: same box, same crop
  function fit(o) {
    var a = o.img.getBoundingClientRect(), h = o.img.offsetParent || document.body, b = h.getBoundingClientRect(), s = getComputedStyle(o.img);
    var css = "position:absolute;margin:0;max-width:none;pointer-events:none;image-rendering:pixelated;left:" + (a.left - b.left - h.clientLeft + h.scrollLeft) +
      "px;top:" + (a.top - b.top - h.clientTop + h.scrollTop) + "px;width:" + a.width + "px;height:" + a.height + "px;object-fit:" + s.objectFit + ";object-position:" + s.objectPosition;
    if (css !== o.css) o.c.style.cssText = o.css = css;
  }
  function drop(o) { if (o.c) o.c.remove(); o.c = o.css = o.asked = 0; }
  function heard(e) {
    all.forEach(function (o) {
      if (o.asked !== e.data.src || o.c) return;
      o.s = e.data.lights;
      o.c = document.createElement("canvas");
      o.c.width = o.s.W; o.c.height = o.s.H;
      o.c.setAttribute("aria-hidden", "true");
      fit(o); // placed before it is inserted, or it shoves the page down
      o.img.after(o.c);
    });
  }
  function tick() {
    t++;
    all.forEach(function (o) {
      if (!o.left || !o.img.complete || !o.img.naturalWidth) return;
      o.left--;
      if (o.step) o.step(o.left);
      if (o.c) { fit(o); paint(o.c, o.s, o.left); }
      else if (!o.asked) {
        if (!worker) { worker = new Worker(me); worker.onmessage = heard; }
        worker.postMessage(o.asked = o.img.currentSrc);
      }
    });
    if (!all.some(living)) clock();
  }
  function living(o) { return o.left; }
  function clock() {
    clearInterval(timer);
    if (!document.hidden && !calm.matches && all.some(living)) timer = setInterval(tick, 200);
  }
  function wake(o) { o.left = LIFE; clock(); }
  // on screen means in the middle of it: a picture peeking in waits for its turn
  var io = new IntersectionObserver(function (es) {
    all = all.filter(function (o) { if (!o.img.isConnected) drop(o); return o.img.isConnected; });
    es.forEach(function (e) {
      all.forEach(function (o) { if (o.img === e.target && e.isIntersecting) wake(o); });
    });
  }, { rootMargin: "-20% 0px" });
  document.addEventListener("visibilitychange", clock);
  calm.addEventListener("change", function () { all.forEach(drop); clock(); });

  // step(left), if given, runs at each step of the picture's life
  window.Alive = { watch: function (img, step) {
    if (!window.Worker || !window.OffscreenCanvas || !img || all.some(function (o) { return o.img === img; })) return;
    var o = { img: img, step: step, left: 0 }, up = function () { wake(o); };
    all.push(o);
    img.addEventListener("load", function () { drop(o); });
    img.addEventListener("pointerenter", up);
    (img.closest(".frame, article") || img).addEventListener("focusin", up);
    io.observe(img);
  } };
})();
