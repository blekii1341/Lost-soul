import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";

const script = readFileSync(new URL("../docs/intro.js", import.meta.url), "utf8");
const settle = () => new Promise((resolve) => setImmediate(resolve));

function startIntro({ reduced = false, storageBlocked = false } = {}) {
  const root = { dataset: { intro: "loading" } };
  const timers = new Map();
  const progress = [];
  const storage = new Map();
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
    querySelector: (selector) => selector === "#brand-intro" ? intro : { focus: () => { mainFocused = true; } },
    querySelectorAll: () => [{ decode: () => art }],
  });

  runInNewContext(script, {
    document, window, AbortController,
    clearTimeout: (id) => timers.delete(id),
    matchMedia: () => ({ matches: reduced }),
    performance: { now: () => 0 },
    sessionStorage: { setItem: (key, value) => {
      if (storageBlocked) throw new Error("Storage blocked");
      storage.set(key, value);
    } },
  });

  const timer = (delay) => [...timers].find(([, job]) => job.delay === delay);
  return {
    root, document, window, skip, decode, progress, storage,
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
  assert.equal(intro.timer(1050), undefined);
  intro.decode();
  await settle();
  assert.equal(intro.progress.at(-1), "1");
  intro.fire(1050);
  await settle();
  assert.equal(intro.root.dataset.intro, undefined);
  assert.equal(intro.storage.get("lost-soul.blekii-intro"), "1");
});

test("skip restores focus and cancels the loading deadline", async () => {
  const intro = startIntro({ reduced: true });
  intro.document.activeElement = intro.skip;
  intro.skip.dispatchEvent(new Event("click"));
  await settle();
  assert.equal(intro.root.dataset.intro, undefined);
  assert.equal(intro.timer(4000), undefined);
  assert.equal(intro.focused(), true);
});

test("loading times out even without storage or a completed page load", async () => {
  const intro = startIntro({ storageBlocked: true });
  intro.fire(4000);
  await settle();
  assert.equal(intro.root.dataset.intro, undefined);
  assert.equal(intro.storage.size, 0);
});
