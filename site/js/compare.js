// With and without the gate: the same prompt built twice, the two whole
// pages one over the other. Drag the divider, or move it with the arrow
// keys. The frame stays put while the page scrolls, and that scroll reads
// both pages from top to bottom, so the wheel never gets caught inside.
(function () {
  var stage = document.querySelector("[data-cmp]");
  if (!stage) return;
  var D = JSON.parse(document.querySelector("[data-cmp-data]").textContent);
  var handle = stage.querySelector("[data-cmp-handle]");
  var bare = stage.querySelector("[data-cmp-bare]");
  var hm = stage.querySelector("[data-cmp-hm]");
  var fBare = stage.querySelector("[data-f-bare]");
  var fHm = stage.querySelector("[data-f-hm]");
  var space = stage.querySelector("[data-cmp-space]");
  var pin = document.querySelector("[data-cmp-pin]");
  var reduce = SG.reduce;
  var pair = D[0];
  var travel = 0;

  // Both pages scroll at once and arrive at their ends at once: the frame
  // never shows past either page.
  var fit = function () {
    var W = stage.clientWidth;
    var H = stage.clientHeight;
    space.style.height = H + "px";
    var over = Math.max(W * pair.bareH / 1440, W * pair.hmH / 1440) - H;
    travel = Math.round(Math.min(Math.max(over * 0.55, innerHeight * 0.6), innerHeight * 1.6));
    pin.style.height = (H + travel) + "px";
    stage.style.top = Math.max(84, (innerHeight - H) / 2 + 24) + "px";
    move();
  };

  var move = function () {
    var W = stage.clientWidth;
    var H = stage.clientHeight;
    var r = pin.getBoundingClientRect();
    var top = parseFloat(getComputedStyle(stage).top) || 0;
    var p = travel > 0 ? Math.min(1, Math.max(0, (top - r.top) / travel)) : 0;
    bare.style.transform = "translateY(" + (-p * Math.max(0, W * pair.bareH / 1440 - H)).toFixed(1) + "px)";
    hm.style.transform = "translateY(" + (-p * Math.max(0, W * pair.hmH / 1440 - H)).toFixed(1) + "px)";
  };
  addEventListener("scroll", function () { requestAnimationFrame(move); }, { passive: true });
  addEventListener("resize", fit);
  if ("ResizeObserver" in window) new ResizeObserver(fit).observe(stage);
  fit();

  var at = 50, touched = false, sweep = 0;
  var set = function (v) {
    at = Math.max(0, Math.min(100, v));
    stage.style.setProperty("--at", at + "%");
    handle.setAttribute("aria-valuenow", String(Math.round(at)));
    handle.setAttribute("aria-valuetext", Math.round(at) + " percent shows the page without the gate");
  };
  var mine = function () { touched = true; cancelAnimationFrame(sweep); };
  var fromX = function (x) {
    var r = stage.getBoundingClientRect();
    set(((x - r.left) / r.width) * 100);
  };

  var drag = false;
  stage.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    if (e.pointerType === "touch" && !e.target.closest("[data-cmp-handle]")) return;
    e.preventDefault();
    mine();
    drag = true;
    stage.classList.add("is-drag");
    try { stage.setPointerCapture(e.pointerId); } catch (err) {}
    fromX(e.clientX);
  });
  stage.addEventListener("pointermove", function (e) { if (drag) fromX(e.clientX); });
  var end = function () { drag = false; stage.classList.remove("is-drag"); };
  stage.addEventListener("pointerup", end);
  stage.addEventListener("pointercancel", end);
  handle.addEventListener("keydown", function (e) {
    var step = e.shiftKey ? 10 : 2;
    var v = null;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") v = at - step;
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") v = at + step;
    else if (e.key === "Home") v = 0;
    else if (e.key === "End") v = 100;
    if (v !== null) { e.preventDefault(); mine(); set(v); }
  });

  // One quick sweep, right then left then home, when the frame first arrives.
  var runSweep = function () {
    if (touched || reduce.matches) return;
    var keys = [[0, 50], [360, 74], [800, 30], [1100, 50]];
    var ease = function (x) { return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
    var t0 = performance.now();
    var tick = function (now) {
      if (touched) return;
      var t = now - t0;
      var k = 1;
      while (k < keys.length - 1 && t > keys[k][0]) k++;
      var ta = keys[k - 1][0], va = keys[k - 1][1];
      var tb = keys[k][0], vb = keys[k][1];
      set(va + (vb - va) * ease(Math.min(1, Math.max(0, (t - ta) / (tb - ta)))));
      if (t < keys[keys.length - 1][0]) sweep = requestAnimationFrame(tick);
    };
    sweep = requestAnimationFrame(tick);
  };
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (e) { return e.isIntersecting; })) {
        io.disconnect();
        setTimeout(runSweep, 150);
      }
    }, { threshold: 0.55 });
    io.observe(stage);
  }

  var say = function (n) { return n + " " + (n === 1 ? "issue" : "issues"); };

  // Every pair is fetched ahead, so a tab never swaps to a page still on
  // its way. A failed fetch retries once.
  var ready = {};
  var fetchPair = function (p) {
    if (ready[p.id]) return ready[p.id];
    ready[p.id] = Promise.all(["bare", "guard"].map(function (k) {
      return new Promise(function (res) {
        var im = new Image();
        var tries = 0;
        var go = function () { im.src = "assets/cmp/" + p.id + "-" + k + "-full.webp" + (tries ? "?r=" + tries : ""); };
        im.onload = function () { res(im.src); };
        im.onerror = function () { if (tries++ < 1) setTimeout(go, 400); else res(null); };
        go();
      });
    }));
    return ready[p.id];
  };
  var warm = function () { D.forEach(fetchPair); };
  if ("requestIdleCallback" in window) requestIdleCallback(warm, { timeout: 3000 });
  else setTimeout(warm, 1500);

  SG.tabs(document.querySelector("[data-cmp-tabs]"), function (n) {
    var p = D[n];
    var swap = function (srcs) {
      bare.src = srcs[0] || ("assets/cmp/" + p.id + "-bare-full.webp");
      bare.height = p.bareH;
      hm.src = srcs[1] || ("assets/cmp/" + p.id + "-guard-full.webp");
      hm.height = p.hmH;
      bare.alt = "Without the gate: the whole " + p.label.toLowerCase() + " page built from the prompt alone.";
      hm.alt = "With the gate: the whole " + p.label.toLowerCase() + " page built from the same prompt.";
      fBare.textContent = say(p.bare);
      fHm.textContent = say(p.hm);
      pair = p;
      fit();
    };
    if (reduce.matches) { fetchPair(p).then(swap); return; }
    stage.classList.add("is-swap");
    Promise.all([fetchPair(p), new Promise(function (r) { setTimeout(r, 180); })])
      .then(function (out) {
        swap(out[0]);
        Promise.all([bare, hm].map(function (im) {
          return im.decode ? im.decode().catch(function () {}) : null;
        })).then(function () { stage.classList.remove("is-swap"); });
      });
  });
})();
