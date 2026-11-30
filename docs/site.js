const hero = document.querySelector("#home");
const masthead = document.querySelector(".masthead");
const navLinks = [...document.querySelectorAll(".navigation a")];
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const story = document.querySelector("#story");
const headerOffset = masthead.offsetHeight;
const maxHeroScale = 0.06;
let lenis;

function updateNavigation(sectionId) {
  for (const link of navLinks) {
    if (link.hash === "#" + sectionId) {
      link.setAttribute("aria-current", "location");
    } else {
      link.removeAttribute("aria-current");
    }
  }
}

const storyObserver = story && new IntersectionObserver(([entry]) => {
  const storyReached = entry.boundingClientRect.top <= entry.rootBounds.top;
  updateNavigation(storyReached || entry.isIntersecting ? "story" : "home");
}, { rootMargin: `-${headerOffset}px 0px -55% 0px` });

function setMotion() {
  lenis?.destroy();
  lenis = undefined;
  hero?.style.removeProperty("--hero-scale");
  if (reducedMotion.matches || typeof window.Lenis !== "function") return;

  lenis = new window.Lenis({ autoRaf: true, anchors: true, lerp: 0.09 });
  if (!hero) return;
  lenis.on("scroll", ({ scroll }) => {
    const heroProgress = Math.min(1, Math.max(0, scroll / hero.offsetHeight));
    hero.style.setProperty("--hero-scale", 1 + heroProgress * maxHeroScale);
  });
}

storyObserver?.observe(story);
reducedMotion.addEventListener("change", setMotion);
setMotion();
window.addEventListener("pagehide", () => {
  storyObserver?.disconnect();
  reducedMotion.removeEventListener("change", setMotion);
  lenis?.destroy();
});
window.addEventListener("pageshow", ({ persisted }) => {
  if (!persisted) return;
  storyObserver?.observe(story);
  reducedMotion.addEventListener("change", setMotion);
  setMotion();
});
