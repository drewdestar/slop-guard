// The hero fan: desktop and phone pages along one shallow arc, desk, phone,
// desk, phone. Dealt up on arrival, a card lifts under the pointer, and
// "Deal again" gathers the hand and deals nine other themes from the pool.
(function () {
  var fan = document.querySelector("[data-fan]");
  if (!fan) return;
  var hero = fan.closest(".hero");
  var hand = fan.querySelector("[data-fan-hand]");
  var pool = JSON.parse(fan.querySelector("[data-fan-pool]").textContent);
  var reduce = SG.reduce.matches;
  var cards = Array.prototype.slice.call(hand.querySelectorAll(".card"));
  var desks = cards.filter(function (c) { return c.dataset.kind === "desk"; });
  var phones = cards.filter(function (c) { return c.dataset.kind === "phone"; });
  // Left to right: desk, phone, desk, phone, and a desk to finish.
  var row = [];
  desks.forEach(function (d, i) { row.push(d); if (phones[i]) row.push(phones[i]); });
  var mid = (row.length - 1) / 2;
  var up = null;

  // Each card's place: its slot centre along the row, a shallow arc, a lean.
  var place = function () {
    var W = desks[0].offsetWidth || 400;
    var P = phones[0] ? phones[0].offsetWidth : W * 0.3;
    var gap = Math.max(14, W * 0.07);
    var xs = [];
    var x = 0;
    row.forEach(function (c, k) {
      var w = c.dataset.kind === "desk" ? W : P;
      if (k) x += gap;
      xs.push(x + w / 2);
      x += w;
    });
    var c0 = xs[Math.round(mid)];
    return row.map(function (c, k) {
      var dx = xs[k] - c0;
      var u = dx / W;
      return { c: c, x: dx, y: u * u * W * 0.055, r: u * 2.9 };
    });
  };

  var layout = function () {
    var W = desks[0].offsetWidth || 400;
    var spots = place();
    var ui = up ? row.indexOf(up) : -1;
    spots.forEach(function (spot, k) {
      var c = spot.c, x = spot.x, y = spot.y, r = spot.r;
      if (ui >= 0) {
        if (k === ui) { y -= W * 0.1; r *= 0.4; }
        else x += Math.sign(k - ui) * W * (Math.abs(k - ui) === 1 ? 0.06 : 0.035);
      }
      c.style.setProperty("--t", "translate(" + x.toFixed(1) + "px, " + y.toFixed(1) + "px) rotate(" + r.toFixed(2) + "deg)");
      c.style.zIndex = String(20 - Math.round(Math.abs(k - mid) * 2));
      c.classList.toggle("is-up", c === up);
    });
  };

  var gather = function () {
    row.forEach(function (c, k) {
      c.style.setProperty("--t", "translate(" + ((k - mid) * 4) + "px, 170%) rotate(" + ((k - mid) * 1.2) + "deg)");
      c.classList.remove("is-up");
    });
  };

  var deal = function (delay) {
    delay = delay || 0;
    row.forEach(function (c, k) {
      c.style.transitionDelay = reduce ? "0ms" : (delay + Math.abs(k - mid) * 55) + "ms";
    });
    requestAnimationFrame(function () { requestAnimationFrame(layout); });
    setTimeout(function () {
      row.forEach(function (c) { c.style.transitionDelay = ""; });
    }, delay + 1100);
  };

  requestAnimationFrame(function () { requestAnimationFrame(function () { hero.classList.add("is-in"); }); });
  if (reduce) { layout(); } else { gather(); deal(200); }

  var lift = function (c) { if (c === up) return; up = c; layout(); };
  hand.addEventListener("pointerover", function (e) {
    var c = e.target.closest(".card");
    if (c) lift(c);
  });
  hand.addEventListener("focusin", function (e) {
    var c = e.target.closest(".card");
    if (c) lift(c);
  });
  hand.addEventListener("pointerleave", function () { up = null; layout(); });
  hand.addEventListener("focusout", function (e) {
    if (!hand.contains(e.relatedTarget)) { up = null; layout(); }
  });
  addEventListener("resize", layout);
  if ("ResizeObserver" in window) new ResizeObserver(function () { layout(); }).observe(desks[0]);

  if (!reduce) {
    hero.addEventListener("pointermove", function (e) {
      var dx = (e.clientX / innerWidth - 0.5) * 2;
      hand.style.transform = "translateX(" + (dx * 10).toFixed(1) + "px)";
    });
  }

  // A plain click opens the theme in the gallery below; a modified click
  // follows the card link to the theme page itself.
  hand.addEventListener("click", function (e) {
    var c = e.target.closest(".card");
    if (!c || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    var link = document.querySelector('.th__link[data-slug="' + c.dataset.slug + '"]');
    if (!link) return;
    e.preventDefault();
    link.click();
  });

  // Deal again: nine themes not on the table, same desk and phone kinds.
  var busy = false;
  var btn = fan.querySelector("[data-fan-deal]");
  btn.addEventListener("click", function () {
    if (busy) return;
    busy = true;
    btn.setAttribute("aria-busy", "true");
    var now = new Set(cards.map(function (c) { return c.dataset.slug; }));
    var rest = pool.filter(function (p) { return !now.has(p.slug); });
    for (var i = rest.length - 1; i > 0; i--) {
      var j = (Math.random() * (i + 1)) | 0;
      var tmp = rest[i]; rest[i] = rest[j]; rest[j] = tmp;
    }
    var next = row.map(function (c, k) {
      return { slug: rest[k].slug, name: rest[k].name, kind: c.dataset.kind };
    });
    var imgs = next.map(function (p) {
      var im = new Image();
      im.src = "assets/" + p.kind + "/" + p.slug + ".webp";
      return im;
    });
    up = null;
    row.forEach(function (c, k) {
      c.style.transitionDelay = reduce ? "0ms" : ((mid - Math.abs(k - mid)) * 30) + "ms";
    });
    gather();
    var wait = Promise.all(imgs.map(function (im) {
      return im.decode ? im.decode().catch(function () {}) : null;
    }).concat([new Promise(function (r) { setTimeout(r, reduce ? 0 : 560); })]));
    wait.then(function () {
      row.forEach(function (c, k) {
        var p = next[k];
        c.dataset.slug = p.slug;
        c.href = "themes/" + p.slug + "/";
        var img = c.querySelector("img");
        img.src = imgs[k].src;
        img.alt = "A " + (p.kind === "desk" ? "desktop" : "phone") + " page in the " + p.name + " theme";
        c.querySelector(".card__name").textContent = p.name;
      });
      deal(0);
      setTimeout(function () { busy = false; btn.removeAttribute("aria-busy"); }, 1000);
    });
  });
})();
