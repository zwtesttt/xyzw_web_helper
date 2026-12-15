import assert from "node:assert/strict";
import test from "node:test";
import {
  beginTargets,
  fieldTargets,
  getTargets,
  matchTargets,
  nextCandidate,
  replayStages,
  replayTargets,
} from "../src/utils/gameTargets.js";

test("profile filters are isolated by account and mode and reject stale queries", () => {
  const old = beginTargets("a", "salt");
  const publish = beginTargets("a", "salt");
  publish(
    [
      {
        id: 1,
        heroes: [
          { heroId: 107, hp: 0 },
          { heroId: 103, hp: 1 },
        ],
      },
      { id: 2, heroes: [] },
      { id: 3, heroes: [{ heroId: 104, battleTeamSlot: -1 }] },
    ],
    100,
  );
  old([], 110);
  const { players } = getTargets("a", "salt", 120);
  assert.equal(players.length, 1);
  assert.equal(matchTargets(players, "hero", "107").length, 1);
  assert.equal(matchTargets(players, "hero", "104").length, 0);
  assert.equal(matchTargets(players, "short").length, 1);
  assert.equal(matchTargets(players, "damaged").length, 0);
  assert.equal(getTargets("b", "salt", 120), null);
  assert.equal(getTargets("a", "peach", 120), null);
  assert.equal(getTargets("a", "salt", 600100), null);
});

test("field ignores allies, spectators, eliminated teams and unknown HP", () => {
  const role = {
    legionID: 2,
    heroes: [
      { heroId: 107, hp: 0 },
      { heroId: 103, hp: 30 },
    ],
  };
  const roles = {
    1: role,
    2: { ...role, legionID: 1 },
    3: { ...role, state: "watching" },
    4: { ...role, heroes: [{ heroId: 101, hp: 0 }] },
    5: { ...role, heroes: [{ heroId: 101, hp: 0 }, { heroId: 102 }] },
  };
  const publish = beginTargets("z", "peach");
  fieldTargets("z", "peach", { roles }, "1");
  publish([{ id: 8, heroes: [{ heroId: 101 }] }]);
  const { players, at } = getTargets("z", "peach", Date.now());
  assert.deepEqual(
    players.map((p) => p.id),
    ["1", "5"],
  );
  assert.deepEqual(
    matchTargets(players, "damaged").map((p) => p.id),
    ["1"],
  );
  assert.equal(getTargets("z", "peach", at + 30000).source, "profile");
  fieldTargets("z", "peach", { roles: {} }, "1");
  assert.equal(getTargets("z", "peach", Date.now()).players.length, 0);
});

test("replay follows survivors, revivals and departures without publishing mock players", () => {
  let chosen = "";
  const ids = replayStages.map((_, index) => {
    const matches = matchTargets(replayTargets(index).players, "damaged");
    chosen = nextCandidate(matches, chosen);
    return chosen;
  });
  assert.deepEqual(ids, ["1", "2", "2", "", "1"]);
  const first = replayTargets(0).players;
  assert.equal(nextCandidate(first, "2"), "2");
  assert.equal(nextCandidate([...first].reverse(), "1"), "1");
  assert.equal(getTargets("offline", "salt", Date.now()), null);
});
