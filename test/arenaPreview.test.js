import assert from "node:assert/strict";
import test from "node:test";
import {
  arenaRanking,
  arenaRows,
  filterArenaRows,
  previewArena,
} from "../src/utils/arenaPreview.js";

test("arena order, duplicate and own roles, hero slot ordering", () => {
  const heroes = [
    { heroId: 104, battleTeamSlot: 2 },
    { heroId: 105, battleTeamSlot: -1 },
    { heroId: 101, battleTeamSlot: 0 },
  ];
  const rows = arenaRows(
    {
      targetList: [
        { roleId: 1 },
        { roleId: "2", heroes },
        { id: 2 },
        { targetId: 3 },
      ],
    },
    1,
  );
  assert.deepEqual(
    rows.map((r) => r.id),
    [2, 3],
  );
  assert.deepEqual(
    rows[0].heroes.map((h) => h.heroId),
    [101, 104],
  );
  assert.deepEqual(arenaRows({ rankList: [] }), []);
});
test("preview never challenges, reuses existing heroes and tolerates partial failures", async () => {
  const cmds = [];
  let rows;
  const send = async (cmd, params) => {
    cmds.push([cmd, params]);
    if (cmd === "arena_getareatarget")
      return {
        rankList: [
          {
            roleId: 1,
            showPet: { petId: 101, level: 3 },
            heroes: [{ heroId: 105, equipment: [{ quenches: [] }] }],
          },
          2,
          3,
          4,
        ],
      };
    if (params.roleId === 2) throw new Error("模拟超时");
    if (params.roleId === 3) return { roleInfo: { roleId: 44 } };
    if (params.roleId === 4)
      return { roleInfo: { roleId: 4, heroes: { 107: { heroId: 107 } } } };
  };
  await previewArena(
    send,
    0,
    () => true,
    (list) => {
      rows = list;
    },
  );
  assert.deepEqual(
    cmds.map(([cmd]) => cmd),
    [
      "arena_startarea",
      "arena_getareatarget",
      "rank_getroleinfo",
      "rank_getroleinfo",
      "rank_getroleinfo",
    ],
  );
  assert.equal(cmds[1][1].refresh, false);
  assert.equal(rows[0].red, 0);
  assert.equal(rows[0].source, "竞技场");
  assert.ok(rows[1].error && rows[2].error);
  assert.equal(rows[3].source, "角色资料");
  assert.equal(rows[3].heroes[0].heroId, 107);
});
test("switching roles discards pending replies", async () => {
  let active = true;
  let updates = 0;
  await previewArena(
    async (cmd) => {
      if (cmd === "arena_getareatarget") return [1, 2];
      if (cmd === "rank_getroleinfo") active = false;
    },
    0,
    () => active,
    () => updates++,
  );
  assert.equal(updates, 1);
});

test("red counts combine arena and matching profile equipment without changing lineup", async () => {
  const hero = (heroId, ...colors) => ({
    heroId,
    equipment: { 1: { quenches: colors.map((colorId) => ({ colorId })) } },
  });
  let rows;
  await previewArena(
    async (cmd, { roleId }) => {
      if (cmd === "arena_getareatarget")
        return [
          { roleId: 1, heroes: [hero(107, 6, "6", 3), { heroId: 101 }] },
          { roleId: 2, heroes: [{ heroId: 104 }] },
        ];
      if (cmd === "rank_getroleinfo")
        return {
          roleInfo: {
            roleId,
            heroes: [hero(101, 6), hero(107, 1), hero(109, 6)],
          },
        };
    },
    0,
    () => true,
    (list) => {
      rows = list;
    },
  );
  assert.equal(rows[0].red, 3);
  assert.equal(rows[0].profileReds, true);
  assert.deepEqual(
    rows[0].heroes.map((h) => [h.heroId, h.red]),
    [
      [107, 2],
      [101, 1],
    ],
  );
  assert.equal(rows[1].red, null);
  assert.equal(rows[1].heroes[0].red, null);
});

test("ranking uses returned ranks and preserves zero scores", () => {
  const board = arenaRanking(
    {
      list: {
        a: { roleId: 20, rank: 12, score: 0 },
        b: { roleId: 10, rank: 4, score: 100 },
      },
    },
    "20",
  );
  assert.equal(board.rank, 12);
  assert.equal(board.score, 0);
  assert.deepEqual(
    board.list.map((p) => p.rank),
    [4, 12],
  );
  assert.equal(arenaRanking({ list: [{ roleId: 1 }] }, 2).rank, undefined);
});
test("explicit replacement reads pet level even when reds are complete and leaderboard fails", async () => {
  let rows;
  let board;
  let refreshes = 0;
  await previewArena(
    async (cmd, params) => {
      if (cmd === "arena_getarearank") throw new Error("模拟超时");
      if (cmd === "arena_getareatarget") {
        if (params.refresh) refreshes++;
        return [
          {
            roleId: 2,
            score: 0,
            heroes: [{ heroId: 101, equipment: [{ quenches: [] }] }],
          },
        ];
      }
      if (cmd === "rank_getroleinfo")
        return { roleInfo: { roleId: 2 }, showPet: { petId: 101, level: 58 } };
    },
    1,
    () => true,
    (list) => {
      rows = list;
    },
    true,
    (data) => {
      board = data;
    },
  );
  assert.equal(refreshes, 1);
  assert.equal(board.failed, true);
  assert.equal(rows[0].pet.level, 58);
  assert.equal(rows[0].red, 0);
  assert.equal(rows[0].score, 0);
  assert.equal(
    arenaRows([{ roleId: 2, pet: { petId: 101 } }])[0].pet.level,
    null,
  );
});

test("hero filters preserve target identity and order and never infer missing teams", () => {
  const rows = arenaRows([
    { roleId: 1, heroes: [{ heroId: 107 }, { heroId: 105 }] },
    {
      roleId: 2,
      heroes: [{ heroId: 105 }, { heroId: 107, battleTeamSlot: -1 }],
    },
    { roleId: 3 },
    { roleId: 4, heroes: [{ heroId: 101 }] },
  ]);
  const filter = (mode) => filterArenaRows(rows, [107, 105], mode);
  assert.deepEqual(filter("any"), rows.slice(0, 2));
  assert.deepEqual(filter("all"), [rows[0]]);
  assert.deepEqual(filter("exclude"), [rows[3]]);
  assert.equal(filterArenaRows(rows, [107], "any")[0], rows[0]);
  assert.equal(filterArenaRows(rows, [], "exclude"), rows);
  assert.deepEqual(filterArenaRows(rows, [12345], "any"), []);
});
