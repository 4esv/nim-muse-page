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
    btn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = dark ? "#0e0f18" : "#f4efe3";
  }
  btn.addEventListener("click", function () {
    var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("nim-theme", next); } catch (e) {}
    sync();
    window.dispatchEvent(new Event("nim:theme"));
  });
  sync();
})();
