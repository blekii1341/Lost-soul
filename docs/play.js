import { chapters, startRun, getState, playTurn, timings, parry } from "./encounters.js";
import { sound, soundAvailable, setSound } from "./encounter-audio.js";

const byId = (id) => document.getElementById(id);
const scene = byId("scene");
const art = byId("scene-art");
const title = byId("scene-title");
const description = byId("scene-description");
const sceneEffects = byId("effects");
const cue = byId("cue");
const feedback = byId("feedback");
const controls = [byId("primary"), byId("secondary"), byId("tertiary"), byId("utility")];
const stats = byId("stats");
const healthValue = byId("health-value");
const progressLabel = byId("progress-label");
const progressValue = byId("progress-value");
const timingBar = byId("timing");
const marker = byId("timing-marker");
const soundButton = byId("sound");
const soundState = byId("sound-state");
const chapterButtons = [...document.querySelectorAll("[data-chapter][aria-pressed]")];
const chapterOrder = Object.keys(chapters);
const chapterArtwork = {
  gate: "gate-helmet.webp",
  crypt: "crypt.webp",
  sanctuary: "sanctuary-helmet.webp",
};
let chapter = "gate";
let run = null;
let attack = null;
let animationFrame = 0;

function showOptions(options, closedPaths) {
  for (const [index, button] of controls.entries()) {
    button.hidden = index >= options.length;
    button.textContent = options[index] ?? "";
    const disabled = closedPaths?.has(index) || (index === 3 && run?.lanterns === 0);
    button.setAttribute("aria-disabled", String(Boolean(disabled)));
  }
}

function nextChapter() {
  return chapterOrder[chapterOrder.indexOf(chapter) + 1];
}

function render(message = "") {
  stats.hidden = !run;
  if (!run) {
    cue.textContent = chapters[chapter].instructions;
    showOptions(["체험 시작"]);
  } else {
    const state = getState(run);
    healthValue.textContent = `${run.health} / ${run.maxHealth}`;
    healthValue.parentElement.style.setProperty("--value", run.health / run.maxHealth);
    progressLabel.textContent = state.label;
    progressValue.textContent = `${state.value} / ${state.goal}`;
    progressValue.parentElement.style.setProperty("--value", state.value / state.goal);
    cue.textContent = state.result ? state.result === "won" ? "체험 완료" : "체험 실패" : state.cue;
    const options = state.result === "won" && nextChapter() ? [...state.options, "다음 체험"] : state.options;
    showOptions(options, state.closed);
  }
  feedback.textContent = message;
}

function effect(name) {
  const shape = document.createElement("span");
  shape.className = "effect effect--" + name;
  sceneEffects.replaceChildren(shape);
  sound(name);
}

function stopAttack() {
  cancelAnimationFrame(animationFrame);
  attack = null;
  timingBar.hidden = true;
}

function selectChapter(next, fromUrl = false) {
  if (!Object.hasOwn(chapters, next) || next === chapter) return;
  stopAttack();
  chapter = next;
  run = null;
  for (const button of chapterButtons) {
    button.setAttribute("aria-pressed", String(button.dataset.chapter === chapter));
  }
  scene.dataset.chapter = chapter;
  title.textContent = chapters[chapter].title;
  description.textContent = chapters[chapter].description;
  art.src = `assets/encounters/${chapterArtwork[chapter]}`;
  render();
  if (!fromUrl) {
    history.replaceState(null, "", "#" + chapter);
    playEntry();
  }
}

function playEntry() {
  scene.classList.remove("is-entering");
  requestAnimationFrame(() => scene.classList.add("is-entering"));
  effect("ready");
}

function applyTurn(result, action) {
  if (!result) return;
  const current = getState(run);
  render(current.result ? current.cue : result.message);
  effect(current.result === "won" ? "clear" : result.effect);
  if (current.result && action && document.activeElement === action && action.hidden) {
    controls[0].focus({ preventScroll: true });
  }
}

function receiveAttack(fraction) {
  stopAttack();
  applyTurn(parry(run, fraction), controls[0]);
}

function trackAttack(now) {
  if (!attack) return;
  const fraction = Math.max(0, (now - attack.start) / attack.timing.duration);
  if (fraction >= 1) {
    receiveAttack(1);
    return;
  }
  marker.style.setProperty("--marker", `${(fraction - 1) * 100}%`);
  if (fraction >= attack.timing.open && fraction <= attack.timing.close && !attack.prompted) {
    attack.prompted = true;
    cue.textContent = "지금 막기";
    feedback.textContent = "막을 타이밍입니다.";
    sound("cue");
  } else if (fraction > attack.timing.close && cue.textContent === "지금 막기") {
    cue.textContent = "방어 구간 종료";
  }
  animationFrame = requestAnimationFrame(trackAttack);
}

function beginAttack() {
  const timing = timings[run.progress];
  attack = { start: performance.now(), timing, prompted: false };
  timingBar.hidden = false;
  timingBar.style.setProperty("--timing-start", `${timing.open * 100}%`);
  timingBar.style.setProperty("--timing-width", `${(timing.close - timing.open) * 100}%`);
  marker.style.setProperty("--marker", "-100%");
  showOptions(["막기"]);
  cue.textContent = "전령이 다가온다. 신호를 기다리세요.";
  feedback.textContent = "";
  effect("ready");
  animationFrame = requestAnimationFrame(trackAttack);
}

for (const button of [...chapterButtons, ...controls]) button.disabled = false;
for (const button of chapterButtons) {
  button.addEventListener("click", () => selectChapter(button.dataset.chapter));
}
for (const [index, button] of controls.entries()) {
  button.addEventListener("click", () => {
    if (button.getAttribute("aria-disabled") === "true") return;
    const result = run && getState(run).result;
    if (result === "won" && index === 1 && nextChapter()) {
      selectChapter(nextChapter());
      controls[0].focus({ preventScroll: true });
    } else if (!run || result) {
      run = startRun(chapter);
      render("체험 시작.");
      playEntry();
    } else if (chapter !== "sanctuary") {
      applyTurn(playTurn(run, index), button);
    } else if (attack) {
      receiveAttack((performance.now() - attack.start) / attack.timing.duration);
    } else {
      beginAttack();
    }
  });
}

art.addEventListener("error", () => {
  if (!art.src.endsWith("/ruined-kingdom.webp")) art.src = "assets/ruined-kingdom.webp";
});

soundButton.disabled = !soundAvailable;
if (!soundAvailable) soundState.textContent = "사용 불가";
soundButton.addEventListener("click", async () => {
  soundButton.disabled = true;
  const enable = soundButton.getAttribute("aria-pressed") !== "true";
  const active = await setSound(enable);
  soundButton.setAttribute("aria-pressed", String(active));
  soundState.textContent = active ? "켜짐" : enable ? "사용 불가" : "꺼짐";
  soundButton.disabled = false;
  if (active) sound("cue");
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && attack) {
    stopAttack();
    render("방어가 일시 중지됐다. 공격을 다시 유도할 수 있습니다.");
  }
});

selectChapter(location.hash.slice(1), true);
window.addEventListener("hashchange", () => selectChapter(location.hash.slice(1), true));
render();
