(() => {
  const root = document.documentElement;
  if (root.dataset.intro !== "loading") return;

  const intro = document.querySelector("#brand-intro");
  if (!intro) {
    delete root.dataset.intro;
    return;
  }

  const events = new AbortController();
  const { signal } = events;
  const minHold = matchMedia("(prefers-reduced-motion: reduce)").matches ? 480 : 1050;
  const maxHold = 4000;
  const started = performance.now();
  let readyTimer;

  function enter() {
    clearTimeout(readyTimer);
    clearTimeout(waitLimit);
    if (signal.aborted) return;
    events.abort();
    if (root.dataset.intro !== "loading") return;

    try {
      sessionStorage.setItem("lost-soul.blekii-intro", "1");
    } catch {}

    const focusWasInside = intro.contains(document.activeElement);
    root.dataset.intro = "leaving";
    intro.inert = true;
    if (focusWasInside) document.querySelector("#main")?.focus({ preventScroll: true });

    const animations = intro.getAnimations?.() ?? [];
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      delete root.dataset.intro;
    });
  }

  const waitLimit = window.setTimeout(enter, maxHold);
  intro.querySelector("#intro-skip").addEventListener("click", enter, { signal });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") enter();
  }, { signal });

  const pageLoaded = document.readyState === "complete" ? Promise.resolve() : new Promise((resolve) => {
    window.addEventListener("load", resolve, { once: true, signal });
  });

  intro.style.setProperty("--intro-progress", ".34");
  pageLoaded.then(async () => {
    if (signal.aborted) return;
    const art = Array.from(document.querySelectorAll("[data-intro-image]"), (image) => image.decode?.());
    await Promise.allSettled([...art, document.fonts?.ready]);
    if (signal.aborted) return;
    intro.style.setProperty("--intro-progress", "1");
    readyTimer = window.setTimeout(enter, Math.max(0, minHold - (performance.now() - started)));
  });
})();
