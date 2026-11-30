import assert from "node:assert/strict";
import test from "node:test";
import { getState, parry, playTurn, startRun, timings } from "../docs/encounters.js";

test("gate: correct counters win, repeated mistakes end the run", () => {
  const victory = startRun("gate");
  for (const action of [1, 2, 0, 1, 2, 0]) playTurn(victory, action);
  assert.equal(getState(victory).result, "won");
  assert.equal(getState(victory).value, 0);
  assert.equal(victory.health, victory.maxHealth);

  const defeat = startRun("gate");
  for (let i = 0; i < defeat.maxHealth; i++) playTurn(defeat, 0);
  assert.equal(getState(defeat).result, "lost");
  assert.equal(playTurn(defeat, 1), null);
});

test("crypt: every starting room can clear, lanterns and failed paths are limited", () => {
  for (let offset = 0; offset < 4; offset++) {
    const run = startRun("crypt", offset);
    const firstRoom = getState(run).room;
    const wrong = (firstRoom.safe + 1) % 3;
    assert.equal(playTurn(run, wrong).effect, "harm");
    assert.equal(playTurn(run, wrong), null);
    assert.match(playTurn(run, 3).message, new RegExp(firstRoom.paths[firstRoom.safe]));
    playTurn(run, 3);
    assert.equal(playTurn(run, 3), null);
    assert.equal(run.lanterns, 0);
    for (let i = 0; i < 4; i++) playTurn(run, getState(run).room.safe);
    assert.equal(getState(run).result, "won");
    assert.equal(run.health, 2);
  }
});

test("sanctuary: parry windows advance the boss, early and late actions both cost health", () => {
  const run = startRun("sanctuary");
  assert.equal(parry(run, timings[0].open - .01).effect, "harm");
  assert.equal(parry(run, timings[0].close + .01).effect, "harm");
  assert.equal(run.health, 1);
  for (const timing of timings) {
    assert.equal(parry(run, (timing.open + timing.close) / 2).effect, "block");
  }
  assert.equal(getState(run).result, "won");
  assert.equal(parry(run, .5), null);
});
