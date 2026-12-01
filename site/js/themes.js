// Themes: the genre filter, the show-all button, and the full page in a
// dialog, with the theme material line and its starting dials.
(function () {
  var grid = document.querySelector("[data-th-grid]");
  if (!grid) return;
  var items = Array.prototype.slice.call(grid.querySelectorAll(".th"));
  var filter = document.querySelector("[data-th-filter]");
  var more = document.querySelector("[data-th-more]");
  if (more) {
    more.addEventListener("click", function () {
      grid.classList.add("is-all");
      var next = grid.querySelector(".th:nth-child(11) .th__link");
      if (next) next.focus();
    });
  }

  filter.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    filter.querySelectorAll("button").forEach(function (x) {
      x.setAttribute("aria-pressed", String(x === b));
    });
    var g = b.dataset.genre;
    items.forEach(function (li) { li.hidden = g !== "all" && li.dataset.genre !== g; });
    if (g !== "all") grid.classList.add("is-all");
  });

  var dlg = document.querySelector("[data-th-dlg]");
  if (!dlg || !dlg.showModal) return;
  var dName = dlg.querySelector("[data-th-dlg-name]");
  var dMat = dlg.querySelector("[data-th-dlg-mat]");
  var dDials = dlg.querySelector("[data-th-dlg-dials]");
  var frame = dlg.querySelector("[data-th-dlg-frame]");
  var page = dlg.querySelector("[data-th-dlg-page]");

  // The live page, laid out at 1440 wide and scaled to the frame, scrolls
  // inside the dialog.
  var fit = function () {
    var w = frame.clientWidth;
    var h = frame.clientHeight;
    var k = w / 1440;
    page.style.transform = "scale(" + k + ")";
    page.style.height = (h / k) + "px";
  };
  if ("ResizeObserver" in window) new ResizeObserver(fit).observe(frame);
  var dOpen = dlg.querySelector("[data-th-dlg-open]");
  var from = null;
  var cur = null;

  var visible = function () {
    return Array.prototype.slice.call(grid.querySelectorAll(".th:not([hidden]) .th__link"))
      .filter(function (link) { return link.getClientRects().length > 0; });
  };
  var fillDlg = function (b) {
    cur = b;
    dName.textContent = b.dataset.name;
    dMat.textContent = b.dataset.mat;
    dDials.textContent = "Starting dials " + b.dataset.dials + "  |  " + b.dataset.genreName;
    frame.classList.add("is-loading");
    page.onload = function () { frame.classList.remove("is-loading"); };
    page.src = "themes/" + b.dataset.slug + "/";
    page.title = "The page built in the " + b.dataset.name + " theme";
    dOpen.href = "themes/" + b.dataset.slug + "/";
  };
  var step = function (k) {
    var v = visible();
    var n = v.indexOf(cur);
    fillDlg(v[(n + k + v.length) % v.length]);
  };
  grid.addEventListener("click", function (e) {
    var b = e.target.closest(".th__link");
    if (!b || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    from = b;
    fillDlg(b);
    dlg.showModal();
    fit();
  });
  dlg.querySelector("[data-th-dlg-prev]").addEventListener("click", function () { step(-1); });
  dlg.querySelector("[data-th-dlg-next]").addEventListener("click", function () { step(1); });
  dlg.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    else if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
  });
  dlg.querySelector("[data-th-dlg-close]").addEventListener("click", function () { dlg.close(); });
  dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener("close", function () {
    var v = visible();
    (v.includes(cur) ? cur : from).focus();
  });
})();
