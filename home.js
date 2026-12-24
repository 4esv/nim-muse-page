/* home.js: Nim hauls the painting, the card follows the title you point at,
   and the border grows. Everything here is garnish; the page reads without it. */
(function () {
  "use strict";
  var calm = matchMedia("(prefers-reduced-motion: reduce)");
  function one(q) { return document.querySelector(q); }

  /* the painting */
  var strip = one(".strip"), nim = one(".open-nim"), haul = one(".haul"), plates = [].slice.call(strip.children), rest, pulling, aim = null, last = 0;
  // the landscape under the left gutter
  function at() {
    var x = strip.scrollLeft + 2, i = plates.length - 1;
    while (i && start(i) > x) i--;
    return i;
  }
  // a phone sees a third of a landscape at once, so it starts past the seam
  function start(i) { return plates[i].offsetLeft + (strip.clientWidth < 700 ? 96 : 0); }
  function stop() { clearInterval(pulling); strip.style.scrollSnapType = ""; aim = null; }
  // hand over hand: eight pulls to a landscape
  function go(i) {
    i = Math.max(0, Math.min(plates.length - 1, i));
    var from = strip.scrollLeft, n = 0, to = Math.min(start(i), strip.scrollWidth - strip.clientWidth);
    stop();
    aim = i;
    strip.style.scrollSnapType = "none";         // resting places would catch it halfway
    pulling = setInterval(function () {
      n = calm.matches ? 8 : n + 1;
      strip.scrollLeft = n === 8 ? to : Math.round((from + (to - from) * n / 8) / 8) * 8;
      if (n === 8) stop();
    }, calm.matches ? 0 : 70);
  }
  // one landscape on or back, counted from where he is already pulling to
  function step(on) {
    var i = aim === null ? at() : aim;
    go(on ? i + 1 : aim === null && strip.scrollLeft > start(i) + 4 ? i : i - 1);
  }
  function ends() {
    haul.children[0].setAttribute("aria-disabled", strip.scrollLeft < start(0) + 4);
    haul.children[1].setAttribute("aria-disabled", strip.scrollLeft > strip.scrollWidth - strip.clientWidth - 4);
  }
  haul.hidden = false;
  haul.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (b) step(b.dataset.by > 0);
  });
  strip.addEventListener("keydown", function (e) {
    if (e.target !== strip || e.altKey || e.ctrlKey || e.metaKey || !/^Arrow(Left|Right)$/.test(e.key)) return;
    e.preventDefault();
    step(e.key === "ArrowRight");
  });
  strip.addEventListener("scroll", function () {
    if (Math.abs(strip.scrollLeft - last) > 47) {
      last = strip.scrollLeft;
      nim.classList.toggle("pull");
    }
    clearTimeout(rest);
    rest = setTimeout(function () { nim.classList.remove("pull"); ends(); }, 120);
  }, { passive: true });
  ["wheel", "pointerdown"].forEach(function (t) { strip.addEventListener(t, stop, { passive: true }); });
  strip.addEventListener("focusin", function (e) {
    var p = e.target.closest(".plate");
    if (p && e.target.matches(":focus-visible")) go(plates.indexOf(p));
  });
  last = strip.scrollLeft = start(0);
  ends();
  var near = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var img = e.target.querySelector("img");
      if (!e.isIntersecting || !img) return;
      img.loading = "eager";
      if (window.Alive) window.Alive.watch(img);
      near.unobserve(e.target);
    });
  }, { root: strip, rootMargin: "0px 1200px" });
  plates.forEach(function (p) { near.observe(p); });

  /* the card in the margin */
  var run = one(".run"), gloss = one(".gloss"), card = one(".gloss-card"), on, wait;
  function show(a) {
    if (a === on) return;
    if (on) on.classList.remove("on");
    on = a;
    on.classList.add("on");
    card.href = a.href;
    one(".gloss-when").textContent = a.dataset.when;
    one(".gloss-title").textContent = a.textContent;
    one(".gloss-deck").textContent = a.dataset.deck;
    one(".gloss-min").textContent = a.dataset.min + " min read";
    gloss.classList.remove("swap");
    void gloss.offsetWidth;
    gloss.classList.add("swap");
  }
  on = run.querySelector("a");
  on.classList.add("on");
  function point(e) {
    var a = e.target.closest("a");
    clearTimeout(wait);
    if (a) wait = setTimeout(show, e.type === "focusin" ? 0 : 70, a);
  }
  run.addEventListener("pointerover", point);
  run.addEventListener("focusin", point);

  /* the border: it grows ahead of the reader and never faster than twelve steps a second */
  var page = one(".page"), canvas = one(".page-border"), vine, grown = 0, tick;
  // a canvas is planned for the box it has, and again when slow fonts or a turned phone change that box
  function keep(canvas, plan) {
    var t;
    new ResizeObserver(function () { clearTimeout(t); t = setTimeout(plan, 100); }).observe(canvas);
  }
  // under 1160px it is one band below the text, as tall as its leaves need, 840 square px each, and whole from the start
  function foot() {
    if (matchMedia("(min-width: 1160px)").matches) return 0;
    var d = page.dataset, h = 2 * Math.ceil(420 * (+d.essays + +d.landscapes + +d.experiments) / canvas.offsetWidth);
    page.style.setProperty("--foot", h + "px");
    return h;
  }
  function plan() {
    var h = foot();
    vine = window.Illum.border(canvas, {
      sides: h ? "b" : "lb", band: h ? h / 2 : 84, seed: "home",
      gold: +page.dataset.essays, blue: +page.dataset.landscapes, red: +page.dataset.experiments
    });
    vine.draw(h || calm.matches ? grown = 1 : grown);
  }
  function grow() {
    var b = canvas.getBoundingClientRect(), left = innerHeight - b.bottom;
    var goal = left > -40 ? 1 : (innerHeight - b.top) / (b.height + b.width);
    if (vine && grown < goal && !document.hidden) vine.draw(grown = Math.min(1, goal, grown + Math.max(0.012, (goal - grown) / 10)));
    if (grown >= 1) clearInterval(tick);
  }
  if (window.Illum) {
    foot();                                      // the room is kept before anything is drawn
    keep(canvas, plan);
    new IntersectionObserver(function (es) {
      clearInterval(tick);
      if (es[es.length - 1].isIntersecting && grown < 1) tick = setInterval(grow, 83);
    }, { rootMargin: "200px" }).observe(canvas);
  }

  /* the first letter of the newest title, illuminated, and a tailpiece at the end */
  if (window.Illum) document.fonts.load('42px "Jacquard 12"').then(function () {
    var first = run.querySelector("a"), name = first.textContent, cap = document.createElement("span"), box = document.createElement("canvas");
    if (!/^[a-z]/i.test(name)) return;
    first.setAttribute("aria-label", name);
    cap.className = "run-cap";
    cap.textContent = name.charAt(0);
    first.firstChild.data = first.firstChild.data.slice(1);
    first.prepend(cap);
    box.className = "run-initial";
    box.setAttribute("aria-hidden", "true");
    first.before(box);
    keep(box, function () {
      window.Illum.initial(box, name.charAt(0).toUpperCase(), { seed: first.href, size: box.offsetWidth < 200 ? 44 : 88 }).draw(1);
    });
  });
  if (window.Illum) window.Illum.border(one(".end-mark"), { sides: "b", band: 36, seed: "end", gold: 9, blue: 2, red: 1 }).draw(1);
})();
