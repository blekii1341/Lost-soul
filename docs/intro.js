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
  const minHold = 1600;
  const maxHold = 4000;
  let shownAt;
  let ready = false;
  let readyTimer;
  let waitLimit;

  function enter() {
    clearTimeout(readyTimer);
    clearTimeout(waitLimit);
    if (signal.aborted) return;
    events.abort();
    if (root.dataset.intro !== "loading") return;

    const focusWasInside = intro.contains(document.activeElement);
    root.dataset.intro = "leaving";
    intro.inert = true;
    if (focusWasInside) document.querySelector("#main")?.focus({ preventScroll: true });

    const animations = intro.getAnimations?.() ?? [];
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      delete root.dataset.intro;
    });
  }

  function enterWhenVisible() {
    if (!document.hidden) enter();
  }

  function scheduleEntry() {
    readyTimer = window.setTimeout(enterWhenVisible, Math.max(0, minHold - (performance.now() - shownAt)));
  }

  function watchVisibleTime() {
    clearTimeout(readyTimer);
    clearTimeout(waitLimit);
    if (document.hidden) return;

    shownAt = performance.now();
    waitLimit = window.setTimeout(enterWhenVisible, maxHold);
    if (ready) scheduleEntry();
  }

  document.addEventListener("visibilitychange", watchVisibleTime, { signal });
  watchVisibleTime();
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
    ready = true;
    intro.style.setProperty("--intro-progress", "1");
    if (!document.hidden) scheduleEntry();
  });
})();
