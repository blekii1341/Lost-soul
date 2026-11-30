export const chapters = {
  gate: {
    title: "무너진 성문",
    description: "성문을 지키는 파수꾼이 한스의 앞을 가로막습니다.",
    instructions: "파수꾼의 자세를 보고 공격하거나 방어하세요.",
    clear: "파수꾼이 물러났다. 무너진 성문 너머로 길이 열렸다.",
    progress: "파수꾼 체력",
    goal: 5,
  },
  crypt: {
    title: "잠긴 지하묘지",
    description: "물에 잠긴 묘지에서 교단이 남긴 흔적을 찾아냅니다.",
    instructions: "물길과 촛불의 흔적을 읽으세요. 등불은 두 번 밝힐 수 있습니다.",
    clear: "숨겨진 통로에서 교단의 밀랍 인장을 발견했다.",
    progress: "통과한 방",
    goal: 4,
  },
  sanctuary: {
    title: "잿빛 대성당",
    description: "깨진 종 아래, 교단의 전령이 한스의 길을 막아섭니다.",
    instructions: "‘지금 막기’ 신호에 맞춰 세 번 받아내세요.",
    clear: "마지막 공격을 받아냈다. 종소리가 끊기고 전령이 쓰러졌다.",
    progress: "성공한 받아치기",
    goal: 3,
  },
};

const maxHealth = 3;
const gatePhases = [
  { cue: "파수꾼이 방패를 들어 몸을 숨긴다. 큰 충격을 주면 가드가 무너질 것 같다.", action: 1, damage: 1, effect: "strike", result: "강공이 방패를 밀어냈다." },
  { cue: "파수꾼이 칼을 높이 들어 올린다. 다음 동작은 내려치기다.", action: 2, damage: 0, effect: "block", result: "방패로 내려치기를 받아냈다." },
  { cue: "파수꾼이 중심을 잃고 비틀거린다. 짧고 빠른 일격을 넣을 틈이다.", action: 0, damage: 2, effect: "strike", result: "빈틈에 빠른 일격을 꽂았다." },
];

const cryptRooms = [
  { cue: "촛농이 굳은 자국이 벽을 따라 이어진다. 물 위 널빤지는 반쯤 가라앉아 있다.", paths: ["물 위 널빤지", "촛농 묻은 벽", "잠긴 철문"], safe: 1 },
  { cue: "마른 발자국이 계단 위로 이어진다. 물결 아래 기포가 올라온다.", paths: ["마른 돌계단", "물결 아래 통로", "무너진 기둥"], safe: 0 },
  { cue: "바람이 드는 틈 앞에서 불꽃이 한쪽으로 기운다. 관 뚜껑에는 녹슨 사슬이 감겨 있다.", paths: ["사슬 묶인 관", "검은 수로", "바람 부는 틈"], safe: 2 },
  { cue: "벽면의 긁힌 자국이 반쯤 열린 문을 향한다. 빈 아치 아래 바닥은 내려앉았다.", paths: ["빈 아치", "반쯤 열린 문", "침수된 제단"], safe: 1 },
];

export const timings = [
  { duration: 2550, open: .52, close: .8 },
  { duration: 2850, open: .62, close: .88 },
  { duration: 2350, open: .43, close: .72 },
];

export function startRun(chapter, roomOffset = Math.floor(Math.random() * cryptRooms.length)) {
  return { chapter, health: maxHealth, maxHealth, progress: 0, phase: 0, lanterns: 2, roomOffset, closedPaths: new Set() };
}

export function getState(run) {
  const { chapter, phase, progress, health, roomOffset } = run;
  const { goal, progress: label } = chapters[chapter];
  const result = health === 0 ? "lost" : progress >= goal ? "won" : null;
  const value = chapter === "gate" ? goal - progress : progress;
  const details = { result, label, value, goal };
  if (result) {
    return { ...details, cue: result === "won" ? chapters[chapter].clear : "한스가 더 이상 나아갈 수 없다. 다시 도전할 수 있습니다.", options: ["다시 도전"] };
  }
  if (chapter === "gate") {
    return { ...details, cue: gatePhases[phase].cue, options: ["빠른 일격", "강공", "방어"] };
  }
  if (chapter === "crypt") {
    const room = cryptRooms[(roomOffset + progress) % cryptRooms.length];
    return { ...details, cue: room.cue, options: [...room.paths, `등불 ${run.lanterns}회`], closed: run.closedPaths, room };
  }
  return { ...details, cue: "종이 울리면 전령이 움직인다. 방어 구간까지 기다리세요.", options: ["공격 유도"] };
}

export function playTurn(run, action) {
  const state = getState(run);
  if (state.result) return null;

  if (run.chapter === "gate") {
    const phase = gatePhases[run.phase];
    if (action !== phase.action) {
      run.health--;
      return { effect: "harm", message: "자세가 흐트러졌다. 체력 1 감소." };
    }
    run.progress = Math.min(state.goal, run.progress + phase.damage);
    run.phase = (run.phase + 1) % gatePhases.length;
    return { effect: phase.effect, message: phase.result };
  }

  if (run.chapter !== "crypt") return null;

  if (action === 3 && run.lanterns) {
    run.lanterns--;
    return { effect: "ready", message: `등불이 안전한 길을 비춘다. ${state.room.paths[state.room.safe]}.` };
  }
  if (action < 0 || action > 2 || run.closedPaths.has(action)) return null;
  if (action !== state.room.safe) {
    run.health--;
    run.closedPaths.add(action);
    return { effect: "harm", message: "돌바닥이 내려앉았다. 체력 1 감소." };
  }
  run.progress++;
  run.closedPaths.clear();
  return { effect: "step", message: "통로를 지나 다음 방에 도착했다." };
}

export function parry(run, fraction) {
  if (run.chapter !== "sanctuary" || getState(run).result) return null;
  const timing = timings[run.progress];
  if (fraction >= timing.open && fraction <= timing.close) {
    run.progress++;
    return { effect: "block", message: "정확한 타이밍에 받아냈다." };
  }
  run.health--;
  return { effect: "harm", message: fraction < timing.open ? "너무 빨리 막았다. 체력 1 감소." : "막는 타이밍을 놓쳤다. 체력 1 감소." };
}
