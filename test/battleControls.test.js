import assert from "node:assert/strict";
import test from "node:test";
import {
  createBattleDriver,
  gameRoot,
  readBattle,
} from "../src/utils/battleControls.js";

function node(data, children = [], extra = {}) {
  return {
    data,
    numChildren: children.length,
    getChildAt: (i) => children[i],
    ...extra,
  };
}
function fixture(mode) {
  const clicks = [];
  const button = (title, id) =>
    node(null, [], {
      title,
      width: 60,
      height: 30,
      localToGlobal() {
        return { x: 50, y: 50, button: this };
      },
      fireClick() {
        clicks.push([id, title]);
      },
    });
  const enemy = (roleId, extra = {}) =>
    node(
      {
        roleId,
        isEnemy: true,
        heroes: [
          { heroId: 107, hp: 30 },
          { heroId: 101, hp: 0 },
        ],
        ...extra,
      },
      [button("锁定", roleId), button("挑战", roleId)],
    );
  const first = enemy(10);
  const second = enemy(20);
  const root = node(
    null,
    [
      first,
      second,
      enemy(30, { isEnemy: false }),
      enemy(40, { state: "dead" }),
      enemy(50, { isSelf: true }),
      enemy(60, { heroes: [{ heroId: 107, hp: 0 }] }),
    ],
    {
      name: mode === "salt" ? "LegionWar" : "Payload",
      width: 300,
      height: 500,
      hitTest: (p) => p.button,
    },
  );
  const driver = createBattleDriver();
  const tick = (now, attack = true) =>
    driver.tick(readBattle(root, mode), { rule: "damaged", attack }, now);
  return { root, first, second, clicks, tick };
}
for (const mode of ["salt", "peach"]) {
  test(`${mode} selects only an enemy and waits for matching outcome`, () => {
    const { root, first, second, clicks, tick } = fixture(mode);
    assert.deepEqual(
      readBattle(root, mode).rows.map((p) => p.id),
      ["10", "20"],
    );
    tick(0, false);
    tick(800);
    assert.deepEqual(clicks, [[10, "锁定"]]);
    first.selected = true;
    tick(1600, false);
    assert.equal(clicks.length, 1);
    tick(2400);
    tick(3200);
    second.text = "胜利";
    tick(4000);
    assert.deepEqual(clicks, [
      [10, "锁定"],
      [10, "挑战"],
    ]);
    second.text = "";
    first.text = "战斗胜利";
    tick(4800);
    first.text = "";
    tick(5600);
    assert.equal(clicks.length, 2);
    tick(8000);
    assert.deepEqual(clicks.at(-1), [20, "锁定"]);
  });
  test(`${
    mode
  } ignores other modes, covered buttons, incomplete data and hidden rows`, () => {
    const { root, first, second, tick, clicks } = fixture(mode);
    assert.equal(
      readBattle(root, mode === "salt" ? "peach" : "salt").found,
      false,
    );
    root.hitTest = () => null;
    tick(100);
    root.hitTest = (p) => p.button;
    first.visible = false;
    second.data.heroes[1].hp = null;
    tick(200);
    assert.equal(clicks.length, 0);
  });
  test(`${mode} does not retry unconfirmed attacks`, () => {
    const { first, tick, clicks } = fixture(mode);
    first.selected = true;
    tick(0);
    assert.equal(tick(21000).stop, true);
    assert.deepEqual(clicks, [[10, "挑战"]]);
  });
}
test("frame must be bound to the expected account", () => {
  const root = {};
  const frame = {
    contentWindow: {
      localStorage: { getItem: () => "a" },
      fgui: { GRoot: { inst: root } },
    },
  };
  assert.equal(gameRoot(frame, "b"), null);
  assert.equal(gameRoot(frame, "a"), root);
});
