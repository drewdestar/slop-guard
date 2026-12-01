/* Ultraviolet: reveal on scroll, step highlight, hero settles once */
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const els = [...document.querySelectorAll("[data-reveal]")];
  if (reduce || !("IntersectionObserver" in window)) {
    els.forEach((el) => el.classList.add("is-in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, { threshold: 0.15 });
    els.forEach((el) => io.observe(el));
  }
  document.querySelectorAll(".step").forEach((step) => {
    step.addEventListener("click", () => {
      document.querySelectorAll(".step").forEach((s) => s.classList.remove("is-on"));
      step.classList.add("is-on");
    });
  });
})();
