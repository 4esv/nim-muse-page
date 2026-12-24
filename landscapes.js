/* landscapes.js: wakes the pictures, on the Landscapes page and on each week's
   own, and lets their edges keep falling. On a week's page a narrow screen is a
   window: the picture slides sideways behind it, starts at its subject (--look)
   and can be reached from a keyboard. */
(function () {
  "use strict";
  var box = document.querySelector(".frame");
  if (box) {
    document.documentElement.classList.add("pan");
    if (box.scrollWidth > box.clientWidth) {
      box.scrollLeft = box.scrollWidth * (parseFloat(getComputedStyle(box).getPropertyValue("--look")) || 0.5) - box.clientWidth / 2;
      box.tabIndex = 0;
      box.setAttribute("role", "region");
      box.setAttribute("aria-label", "landscape");
    }
  }

  // while the picture lives, a block lets go of its edge now and then and drops,
  // 8px at a time, and has landed before the picture rests
  function fall(art, img, left) {
    var n = Math.min(5 + Math.random() * 9 | 0, left * 2), b, g;
    if (left % 4 || !n) return;
    if (!art.ground) {
      g = document.createElement("canvas").getContext("2d");
      g.canvas.width = 64; g.canvas.height = 1;
      g.drawImage(img, 0, img.naturalHeight - 2, img.naturalWidth, 1, 0, 0, 64, 1);
      art.ground = g.getImageData(0, 0, 64, 1).data;
    }
    b = document.createElement("i");
    g = (Math.random() * 64 | 0) * 4;
    b.style.cssText = "position:absolute;z-index:1;width:8px;height:8px;pointer-events:none;left:" + 8 * (Math.random() * art.clientWidth / 8 | 0) + "px;top:" +
      (art.offsetTop + art.offsetHeight - 104 + 8 * (Math.random() * 5 | 0)) + "px;background:rgb(" + art.ground.slice(g, g + 3) + ")";
    art.parentNode.append(b);
    b.animate({ transform: ["none", "translateY(" + n * 8 + "px)"] }, { duration: n * 90, easing: "steps(" + n + ")" }).onfinish = function () { b.remove(); };
  }
  document.querySelectorAll(".land-art, .frame, .held-art").forEach(function (art) {
    var img = art.querySelector("img");
    if (window.Alive) Alive.watch(img, function (left) { fall(art, img, left); });
  });
})();
