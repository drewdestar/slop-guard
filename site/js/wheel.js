// Made with slop guard: the finished pages on a wheel. Drag or swipe to
// turn it, and it carries on a little and settles on a page. Use the arrows
// or the keyboard, or click a page at the side to bring it round. The page
// in front opens in a new tab. While nobody touches it, the wheel turns
// slowly on its own, and stops for good once it is touched.
(function () {
  var wheel = document.querySelector("[data-wheel]");
  if (!wheel) return;
  var ring = wheel.querySelector("[data-wheel-ring]");
  var cards = Array.prototype.slice.call(ring.querySelectorAll(".wheel__card"));
  var n = cards.length;
  var step = 360 / n;
  var cap = document.querySelector("[data-wheel-cap]");
  var reduce = SG.reduce.matches;
  wheel.style.setProperty("--n", n);

  var turn = 0, vel = 0, target = null, drag = false;
  var lastX = 0, lastT = 0, moved = 0, idle = !reduce, front = -1, raf = 0, visible = false;

  var radius = function () {
    var w = wheel.querySelector(".wheel__stage").getBoundingClientRect().width;
    wheel.style.setProperty("--r3d", ((w / 2 + Math.max(16, w * 0.04)) / Math.tan(Math.PI / n)) + "px");
  };
  radius();
  addEventListener("resize", radius);

  var frontOf = function (t) { return ((Math.round(-t / step) % n) + n) % n; };
  var paint = function () {
    ring.style.setProperty("--turn", turn + "deg");
    cards.forEach(function (c, k) {
      var a = (((k * step + turn) % 360) + 540) % 360 - 180;
      var d = Math.min(1, Math.abs(a) / 80);
      c.style.filter = "brightness(" + (1 - d * 0.55) + ") saturate(" + (1 - d * 0.3) + ")";
      c.style.setProperty("--lift", ((1 - Math.min(1, Math.abs(a) / step)) * 90) + "px");
      c.tabIndex = Math.abs(a) < step / 2 ? 0 : -1;
    });
    var f = frontOf(turn);
    if (f !== front) {
      front = f;
      var c = cards[f];
      cap.innerHTML = "";
      var aEl = document.createElement("a");
      aEl.href = c.getAttribute("href");
      aEl.target = "_blank";
      aEl.rel = "noopener";
      var b = document.createElement("b");
      b.textContent = c.dataset.name;
      var s = document.createElement("span");
      s.textContent = c.dataset.meta + " \u2197";
      aEl.append(b, s);
      cap.append(aEl);
    }
  };

  var loop = function () {
    raf = 0;
    if (drag) { paint(); raf = requestAnimationFrame(loop); return; }
    if (target !== null) {
      var d = target - turn;
      turn += d * 0.14;
      if (Math.abs(d) < 0.05) { turn = target; target = null; }
    } else if (Math.abs(vel) > 0.02) {
      turn += vel;
      vel *= 0.93;
      if (Math.abs(vel) <= 0.02) target = Math.round(turn / step) * step;
    } else if (idle && visible) {
      turn -= 0.06;
    }
    paint();
    if (target !== null || Math.abs(vel) > 0.02 || (idle && visible)) raf = requestAnimationFrame(loop);
  };
  var go = function () { if (!raf) raf = requestAnimationFrame(loop); };
  var to = function (k) {
    idle = false;
    vel = 0;
    var cur = Math.round(-turn / step);
    var d = ((k - cur) % n + n) % n;
    if (d > n / 2) d -= n;
    target = -(cur + d) * step;
    go();
  };
  paint();

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (visible) go();
    }, { threshold: 0.2 }).observe(wheel);
  }

  wheel.addEventListener("pointerdown", function (e) {
    if (e.button !== 0) return;
    drag = true;
    idle = false;
    target = null;
    vel = 0;
    moved = 0;
    lastX = e.clientX;
    lastT = performance.now();
    wheel.classList.add("is-drag");
    try { wheel.setPointerCapture(e.pointerId); } catch (err) {}
    go();
  });
  wheel.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var now = performance.now();
    var dx = e.clientX - lastX;
    var deg = dx * (step / (cards[0].offsetWidth * 0.9));
    turn += deg;
    moved += Math.abs(dx);
    vel = deg / Math.max(1, now - lastT) * 16;
    lastX = e.clientX;
    lastT = now;
  });
  var release = function () {
    if (!drag) return;
    drag = false;
    wheel.classList.remove("is-drag");
    if (Math.abs(vel) < 0.3) { vel = 0; target = Math.round(turn / step) * step; }
    go();
  };
  wheel.addEventListener("pointerup", release);
  wheel.addEventListener("pointercancel", release);
  wheel.addEventListener("lostpointercapture", release);

  // A drag never opens a page; a click on a side page brings it round.
  wheel.addEventListener("click", function (e) {
    var c = e.target.closest(".wheel__card");
    if (!c) return;
    if (moved > 6) { e.preventDefault(); return; }
    var k = cards.indexOf(c);
    if (k !== frontOf(turn)) { e.preventDefault(); to(k); }
  }, true);

  // A horizontal swipe on a trackpad turns it too.
  wheel.addEventListener("wheel", function (e) {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    idle = false;
    target = null;
    vel = -e.deltaX * 0.02;
    go();
  }, { passive: false });

  wheel.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); to(frontOf(turn) + 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); to(frontOf(turn) - 1); }
  });
  cards.forEach(function (c, k) {
    c.addEventListener("focus", function () { if (k !== frontOf(turn)) to(k); });
  });
  document.querySelector("[data-wheel-prev]").addEventListener("click", function () { to(frontOf(turn) - 1); });
  document.querySelector("[data-wheel-next]").addEventListener("click", function () { to(frontOf(turn) + 1); });
})();
