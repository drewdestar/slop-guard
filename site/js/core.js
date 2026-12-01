// Shared bits: copy buttons, a tab-list helper, the agent tabs, section
// entrances, the nav stuck state, and the GitHub star count.
(function () {
  var reduce = matchMedia("(prefers-reduced-motion: reduce)");
  window.SG = { reduce: reduce };

  // Copy: each [data-copy-root] keeps its text in [data-copy-text]. The
  // button flips to a tick for a moment after a successful copy.
  var live = document.createElement("p");
  live.className = "sr";
  live.setAttribute("role", "status");
  document.body.append(live);
  document.querySelectorAll("[data-copy-root]").forEach(function (root) {
    var btn = root.querySelector("[data-copy]");
    var src = root.querySelector("[data-copy-text]");
    if (!btn || !src) return;
    var timer = null;
    btn.addEventListener("click", function () {
      var text = src.textContent.trim();
      var done = function (ok) {
        btn.classList.toggle("is-done", ok);
        live.textContent = ok ? "Copied" : "Select the text and copy it";
        clearTimeout(timer);
        timer = setTimeout(function () {
          btn.classList.remove("is-done");
          live.textContent = "";
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
      } else {
        var range = document.createRange();
        range.selectNodeContents(src);
        var sel = getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        try { done(document.execCommand("copy")); } catch (err) { done(false); }
      }
    });
  });

  // Tabs: arrows, Home and End walk a tab list. select(i, tab) is the caller.
  SG.tabs = function (list, select) {
    var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
    var go = function (i, focus) {
      tabs.forEach(function (t, j) {
        t.setAttribute("aria-selected", String(i === j));
        t.tabIndex = i === j ? 0 : -1;
      });
      if (focus) tabs[i].focus();
      select(i, tabs[i]);
    };
    tabs.forEach(function (t, i) {
      t.addEventListener("click", function () { go(i); });
      t.addEventListener("keydown", function (e) {
        var k = e.key, n = null;
        if (k === "ArrowRight" || k === "ArrowDown") n = (i + 1) % tabs.length;
        else if (k === "ArrowLeft" || k === "ArrowUp") n = (i - 1 + tabs.length) % tabs.length;
        else if (k === "Home") n = 0;
        else if (k === "End") n = tabs.length - 1;
        if (n !== null) { e.preventDefault(); go(n, true); }
      });
    });
    return { tabs: tabs, go: go };
  };

  // Agent tabs in the footer: one panel per agent.
  var ag = document.querySelector("[data-ag-tabs]");
  if (ag) {
    SG.tabs(ag, function (i, tab) {
      document.querySelectorAll("[data-ag-panel]").forEach(function (p) {
        p.hidden = p.dataset.agPanel !== tab.dataset.ag;
      });
    });
  }

  // Entrance: each section rises once as it arrives on screen.
  if (!reduce.matches && "IntersectionObserver" in window) {
    var blocks = Array.prototype.slice.call(
      document.querySelectorAll(".sec > .wrap, .made > .wrap")
    ).filter(function (b) { return b.getBoundingClientRect().top > innerHeight; });
    blocks.forEach(function (b) { b.classList.add("reveal"); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      });
    }, { rootMargin: "0px 0px -12% 0px" });
    blocks.forEach(function (b) { io.observe(b); });
  }

  // The nav takes a paper bar once the page moves, and turns dark over the
  // ink sections so the brand stays readable.
  var nav = document.querySelector("[data-nav]");
  var dark = Array.prototype.slice.call(document.querySelectorAll(".made, .foot"));
  var stuck = function () {
    nav.classList.toggle("is-stuck", scrollY > 8);
    var y = nav.offsetHeight - 1;
    nav.classList.toggle("is-dark", dark.some(function (d) {
      var r = d.getBoundingClientRect();
      return r.top <= y && r.bottom > y;
    }));
  };
  addEventListener("scroll", stuck, { passive: true });
  stuck();

  // The GitHub button: live star count from the repo, or nothing on failure.
  var gh = document.querySelector("[data-gh]");
  if (gh && window.fetch) {
    fetch("https://api.github.com/repos/drewdestar/slop-guard", {
      headers: { Accept: "application/vnd.github+json" }
    })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) {
        var n = d && d.stargazers_count;
        if (typeof n !== "number") return;
        var txt = n >= 1000
          ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k"
          : String(n);
        var box = gh.querySelector("[data-gh-count]");
        var out = gh.querySelector("[data-gh-n]");
        box.hidden = false;
        gh.setAttribute("aria-label", "slop guard on GitHub, " + n.toLocaleString("en-GB") + " stars");
        out.textContent = "";
        Array.prototype.forEach.call(txt, function (ch, k) {
          if (!/\d/.test(ch)) {
            var s = document.createElement("span");
            s.textContent = ch;
            out.append(s);
            return;
          }
          var w = document.createElement("span");
          w.className = "odo";
          var col = document.createElement("span");
          col.className = "odo__col";
          for (var d2 = 0; d2 <= 9; d2++) {
            var digit = document.createElement("span");
            digit.textContent = d2;
            col.append(digit);
          }
          w.append(col);
          out.append(w);
          var shift = "translateY(" + (-Number(ch) * 1.2) + "em)";
          if (reduce.matches) { col.style.transform = shift; return; }
          col.style.transitionDelay = (k * 90) + "ms";
          requestAnimationFrame(function () {
            requestAnimationFrame(function () { col.style.transform = shift; });
          });
        });
      })
      .catch(function () {});
  }
})();
