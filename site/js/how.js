// How it works: each panel plays its one move when the row arrives. The
// questions arrive, the three themes are dealt, the layout is drawn over
// three times, and the linter findings are fixed one by one.
(function () {
  var how = document.querySelector("[data-how]");
  if (!how) return;
  var wire = how.querySelector("[data-wire]");
  var qs = Array.prototype.slice.call(how.querySelectorAll(".ask__qs li"));
  var issues = Array.prototype.slice.call(how.querySelectorAll(".lint__list li"));
  var ok = how.querySelector(".lint__ok");
  wire.dataset.l = "0";
  if (SG.reduce.matches || !("IntersectionObserver" in window)) {
    qs.forEach(function (q) { q.classList.add("is-on"); });
    issues.forEach(function (i) { i.classList.add("is-fixed"); });
    if (ok) ok.classList.add("is-on");
    return;
  }
  how.classList.add("is-armed");

  var timer = 0;
  var l = 0;
  var draw = function () { l = (l + 1) % 3; wire.dataset.l = String(l); };
  var play = function () {
    qs.forEach(function (q, i) {
      setTimeout(function () { q.classList.add("is-on"); }, 200 + i * 260);
    });
    setTimeout(function () { how.classList.add("is-dealt"); }, 350);
    issues.forEach(function (it, i) {
      setTimeout(function () { it.classList.add("is-fixed"); }, 700 + i * 380);
    });
    setTimeout(function () { ok.classList.add("is-on"); }, 700 + issues.length * 380);
    clearInterval(timer);
    timer = setInterval(draw, 1900);
  };
  var io = new IntersectionObserver(function (es) {
    var e = es[0];
    if (e.isIntersecting) {
      if (!how.classList.contains("is-dealt")) play();
      else { clearInterval(timer); timer = setInterval(draw, 1900); }
    } else { clearInterval(timer); }
  }, { threshold: 0.4 });
  io.observe(how);

  // The deal replays under the pointer.
  var deal = how.querySelector(".how__art--deal");
  deal.addEventListener("pointerenter", function () {
    how.classList.remove("is-dealt");
    setTimeout(function () { how.classList.add("is-dealt"); }, 260);
  });
})();
