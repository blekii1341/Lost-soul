import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../docs/intro.js", import.meta.url), "utf8");
const settle = () => new Promise((resolve) => setImmediate(resolve));

function startIntro({ hidden = false } = {}) {
  const root = { dataset: { intro: "loading" } };
  const timers = new Map();
  const progress = [];
  const skip = new EventTarget();
  let mainFocused = false;
  let nextTimer = 0;
  let decode;
  const art = new Promise((resolve) => { decode = resolve; });
  const intro = {
    contains: (element) => element === skip,
    querySelector: () => skip,
    style: { setProperty: (_, value) => progress.push(value) },
    getAnimations: () => [],
  };
  const window = new EventTarget();
  window.setTimeout = (callback, delay) => {
    timers.set(++nextTimer, { callback, delay });
    return nextTimer;
  };
  const document = Object.assign(new EventTarget(), {
    documentElement: root,
    readyState: "loading",
    hidden,
    querySelector: (selector) => selector === "#brand-intro" ? intro : { focus: () => { mainFocused = true; } },
    querySelectorAll: () => [{ decode: () => art }],
  });

  runInNewContext(script, {
    document, window, AbortController,
    clearTimeout: (id) => timers.delete(id),
    performance: { now: () => 0 },
  });

  const timer = (delay) => [...timers].find(([, job]) => job.delay === delay);
  return {
    root, document, window, skip, decode, progress,
    focused: () => mainFocused,
    timer,
    fire: (delay) => {
      const scheduled = timer(delay);
      assert(scheduled, `Expected a ${delay}ms timer`);
      timers.delete(scheduled[0]);
      scheduled[1].callback();
    },
  };
}

test("first entry waits for page load, decoded artwork and the logo hold", async () => {
  const intro = startIntro();
  intro.window.dispatchEvent(new Event("load"));
  await settle();
  assert.equal(intro.root.dataset.intro, "loading");
  assert.equal(intro.timer(1600), undefined);
  intro.decode();
  await settle();
  assert.equal(intro.progress.at(-1), "1");
  intro.fire(1600);
  await settle();
  assert.equal(intro.root.dataset.intro, undefined);
});

test("skip restores focus and cancels the loading deadline", async () => {
  const intro = startIntro();
  intro.document.activeElement = intro.skip;
  intro.skip.dispatchEvent(new Event("click"));
  await settle();
  assert.equal(intro.root.dataset.intro, undefined);
  assert.equal(intro.timer(4000), undefined);
  assert.equal(intro.focused(), true);
});

test("loading times out without a completed page load", async () => {
  const intro = startIntro();
  intro.fire(4000);
  await settle();
  assert.equal(intro.root.dataset.intro, undefined);
});

test("a tab loaded in the background keeps its full intro until visible", async () => {
  const intro = startIntro({ hidden: true });
  intro.window.dispatchEvent(new Event("load"));
  intro.decode();
  await settle();
  assert.equal(intro.root.dataset.intro, "loading");
  assert.equal(intro.timer(1600), undefined);
  assert.equal(intro.timer(4000), undefined);

  intro.document.hidden = false;
  intro.document.dispatchEvent(new Event("visibilitychange"));
  assert(intro.timer(1600));
  assert(intro.timer(4000));

  intro.document.hidden = true;
  intro.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(intro.timer(1600), undefined);
  intro.document.hidden = false;
  intro.document.dispatchEvent(new Event("visibilitychange"));
  intro.fire(1600);
  await settle();
  assert.equal(intro.root.dataset.intro, undefined);
});
