// The hero headline edit. The page states "The quality gate that ends AI
// slop."; where motion is allowed, the inline script after the headline sets
// it as "A quality gate" before the first paint, and this file corrects it
// once the page has settled, the way a proofreader would: a stroke is drawn
// through the A, "The" is written small above it in the proof accent, then
// set into the line as the struck A drops out and the line opens round it.
(function () {
  var h = document.querySelector("[data-hl]");
  if (!h || !h.classList.contains("is-a")) return;
  var a = h.querySelector(".hl__a");
  var the = h.querySelector(".hl__the");
  var words = Array.prototype.slice.call(h.querySelectorAll(".hl__w"))
    .filter(function (w) { return w !== a && w !== the; });
  var accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim();
  var START = 950;
  var done = false;
  var anims = [];
  var ghosts = [];

  var boxOf = function (el) {
    var r = el.getBoundingClientRect();
    var hr = h.getBoundingClientRect();
    return { x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height };
  };

  var ghost = function (text, b) {
    var g = document.createElement("span");
    g.className = "hl__ghost";
    g.setAttribute("aria-hidden", "true");
    g.innerHTML = '<span class="hl__t"><span>' + text + "</span></span>";
    g.style.left = b.x + "px";
    g.style.top = b.y + "px";
    h.append(g);
    ghosts.push(g);
    return g;
  };

  // One timeline per animated property, written as [ms, value, easing] points.
  var track = function (el, prop, pts) {
    var end = pts[pts.length - 1][0];
    var an = el.animate(pts.map(function (p) {
      var frame = { offset: p[0] / end };
      frame[prop] = p[1];
      if (p[2]) frame.easing = p[2];
      return frame;
    }), { duration: end, fill: "both" });
    anims.push(an);
    return an;
  };

  var finish = function (soft) {
    if (done) return;
    done = true;
    h.classList.remove("is-a", "is-run");
    if (a.isConnected) a.remove();
    anims.forEach(function (an) { an.cancel(); });
    ghosts.forEach(function (g) {
      if (soft) {
        g.animate([{ opacity: getComputedStyle(g).opacity }, { opacity: 0 }],
          { duration: 180, fill: "forwards" }).finished.then(function () { g.remove(); });
      } else { g.remove(); }
    });
  };

  var run = function () {
    var size = parseFloat(getComputedStyle(h).fontSize);
    var before = new Map(words.map(function (w) { return [w, boxOf(w)]; }));
    var bA = boxOf(a);
    h.classList.remove("is-a");
    h.classList.add("is-run");
    var after = new Map(words.map(function (w) { return [w, boxOf(w)]; }));
    var fT = boxOf(the);
    var SET = "cubic-bezier(.32,0,.12,1)";

    // The struck A: a ghost copy so the real word can fall away cleanly.
    var gA = ghost("A", bA);
    var gAi = gA.firstChild.firstChild;
    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("class", "hl__slash");
    var sw = 0.07 * size;
    var yTop = -0.1 * size;
    var yBot = bA.h + 0.08 * size;
    svg.setAttribute("width", bA.w + sw * 2);
    svg.setAttribute("height", yBot - yTop);
    svg.setAttribute("viewBox", "0 0 " + (bA.w + sw * 2) + " " + (yBot - yTop));
    svg.style.left = (-sw) + "px";
    svg.style.top = yTop + "px";
    var path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", "M" + sw + " " + (yBot - yTop - sw) + " L" + (bA.w + sw) + " " + sw);
    path.setAttribute("pathLength", "1");
    path.style.strokeWidth = sw + "px";
    path.style.stroke = accent;
    svg.append(path);
    gA.append(svg);

    // Draw the stroke, knock the A, then drop it out of the line.
    track(path, "strokeDashoffset", [[0, 1, "cubic-bezier(.62,0,.24,1)"], [240, 0]]);
    track(gAi, "opacity", [[0, 1], [140, 1], [400, 0.3]]);
    track(gA, "transform", [[0, "none"], [740, "none", "cubic-bezier(.5,0,.75,0)"], [1100, "translateY(" + (0.5 * size) + "px) rotate(-6deg)"]]);
    track(gA, "opacity", [[0, 1], [740, 1], [1000, 0]]);

    // "The": written small above the A in accent, then set into the line.
    var gT = ghost("The", fT);
    var gTm = gT.firstChild;
    var gTi = gTm.firstChild;
    gTi.style.color = accent;
    var scale = 0.36;
    var tx = (bA.x + bA.w / 2) - (scale * fT.w) / 2 - fT.x;
    var ty = (bA.y - 0.55 * size) - fT.y;
    track(gT, "transform", [[0, "translateX(" + tx + "px)"], [880, "translateX(" + tx + "px)", SET], [1540, "none"]]);
    track(gTm, "transform", [[0, "translateY(" + ty + "px) scale(" + scale + ")"], [880, "translateY(" + ty + "px) scale(" + scale + ")", SET], [1540, "none"]]);
    track(gTi, "clipPath", [[0, "inset(-40% 104% -40% -6%)"], [340, "inset(-40% 104% -40% -6%)", "cubic-bezier(.35,.4,.2,1)"], [700, "inset(-40% -6% -40% -6%)"]]);
    track(gTi, "opacity", [[0, 0], [340, 0], [420, 1], [2139, 1], [2140, 0]]);

    // The ink: a copy over the accent, revealed left to right.
    var ink = document.createElement("span");
    ink.className = "hl__ink";
    ink.textContent = "The";
    gTm.append(ink);
    ["maskPosition", "webkitMaskPosition"].forEach(function (prop) {
      track(ink, prop, [[0, "100% 0"], [1660, "100% 0", "cubic-bezier(.45,0,.2,1)"], [2140, "0% 0"]]);
    });

    // The line opens round the new word.
    words.forEach(function (w, i) {
      var b = before.get(w);
      var f = after.get(w);
      var dx = b.x - f.x;
      var dy = b.y - f.y;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      track(w, "transform", [
        [0, "translate(" + dx.toFixed(2) + "px, " + dy.toFixed(2) + "px)"],
        [880 + i * 16, "translate(" + dx.toFixed(2) + "px, " + dy.toFixed(2) + "px)", SET],
        [1540 + i * 16, "none"]
      ]);
    });
    return 2140;
  };

  var go = function () {
    if (done) return;
    var r = h.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) { finish(); return; }
    var end = run();
    setTimeout(function () { finish(true); }, end + 40);
    var w0 = innerWidth;
    addEventListener("resize", function () { if (innerWidth !== w0) finish(); });
    document.fonts.addEventListener("loadingdone", function (e) {
      if (e.fontfaces.some(function (f) { return /Newsreader/.test(f.family); })) finish();
    });
  };

  var start = function () {
    var face = document.fonts.load("400 " + getComputedStyle(h).fontSize + " Newsreader")
      .then(function () { return document.fonts.ready; });
    Promise.race([face, new Promise(function (r) { setTimeout(r, 3000); })])
      .then(function () {
        setTimeout(function () { requestAnimationFrame(go); }, Math.max(0, START - performance.now()));
      });
  };

  if (document.hidden) {
    document.addEventListener("visibilitychange", function wake() {
      if (!document.hidden) { document.removeEventListener("visibilitychange", wake); start(); }
    });
  } else { start(); }
})();
