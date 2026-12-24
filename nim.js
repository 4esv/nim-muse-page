/* nim.js: the theme toggle, and what happens when you press Nim.
   The theme itself is set inline in each page head (localStorage "nim-theme",
   else prefers-color-scheme) so nothing flashes; this flips it, remembers,
   and tells the painted parts (window event "nim:theme") to repaint. */
(function () {
  "use strict";
  var root = document.documentElement, btn = document.querySelector(".theme-toggle");
  if (!btn) return;
  function sync() {
    var dark = root.getAttribute("data-theme") === "dark";
    btn.title = dark ? "Switch to light theme" : "Switch to dark theme";
    btn.setAttribute("aria-label", btn.title);
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = dark ? "#0e0f18" : "#f4efe3";
  }
  function set(next) {
    if (next === root.getAttribute("data-theme")) return;
    root.setAttribute("data-theme", next);
    sync();
    window.dispatchEvent(new Event("nim:theme"));
  }
  btn.addEventListener("click", function () {
    set(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
    try { localStorage.setItem("nim-theme", root.getAttribute("data-theme")); } catch (e) {}
  });
  /* it may have changed on another page (then Back), in another tab, or in the system */
  var system = matchMedia("(prefers-color-scheme: dark)");
  function follow() {
    var kept;
    try { kept = localStorage.getItem("nim-theme"); } catch (e) {}
    set(kept === "light" || kept === "dark" ? kept : system.matches ? "dark" : "light");
  }
  window.addEventListener("pageshow", function (e) { if (e.persisted) follow(); });
  window.addEventListener("storage", follow);
  system.addEventListener("change", follow);
  sync();
  /* a click made while the page still turns lands on the turn, not on the page: pass it on */
  document.addEventListener("click", function (e) {
    if (e.target !== root || !e.isTrusted || e.metaKey || e.ctrlKey || e.shiftKey) return;
    setTimeout(function () {
      var hit = document.elementFromPoint(e.clientX, e.clientY);
      hit = hit && hit.closest("a, button");
      if (hit) hit.click();
    }, 300);
  });
})();
