import { shallowReactive } from "vue";

// Only keep the latest query in this workspace. Do not persist opponents or HP.
const snapshots = shallowReactive(new Map());
const key = (account, mode, source) =>
  JSON.stringify([String(account), mode, source]);
const validId = (id) => /^[1-9]\d*$/.test(String(id));

export function beginTargets(account, mode, source = "profile") {
  const id = key(account, mode, source);
  const request = {};
  snapshots.set(id, request);
  return (rows, at = Date.now()) => {
    if (!account || snapshots.get(id) !== request) return;
    snapshots.set(id, { players: normalizePlayers(rows, source), at, source });
  };
}

export function normalizePlayers(rows, source) {
  const players = new Map();
  for (const row of rows) {
    if (!validId(row?.id)) continue;
    const heroes = Object.values(row.heroes ?? {});
    const ids = heroes.map((h) => String(h?.heroId));
    if (
      !ids.length ||
      ids.length > 5 ||
      !ids.every(validId) ||
      new Set(ids).size !== ids.length
    )
      continue;
    const active = heroes.filter(
      (h) => h.battleTeamSlot == null || Number(h.battleTeamSlot) >= 0,
    );
    if (!active.length) continue;
    const knownHp =
      source === "field" &&
      active.every((h) => Number.isFinite(h.hp) && h.hp >= 0);
    const alive = knownHp ? active.filter((h) => h.hp > 0).length : null;
    if (alive === 0) continue;
    players.set(String(row.id), {
      id: String(row.id),
      name: row.name || String(row.id),
      heroes: active.map((h) => String(h.heroId)),
      alive,
    });
  }
  return [...players.values()];
}

export function fieldTargets(account, mode, field, ownLegion) {
  if (!validId(ownLegion) || !field?.roles) return;
  const rows = battlefieldRows(field, ownLegion);
  if (rows.length || snapshots.has(key(account, mode, "field"))) {
    beginTargets(account, mode, "field")(rows);
  }
}

function battlefieldRows(field, ownLegion) {
  const rows = [];
  for (const [id, role] of Object.entries(field.roles)) {
    const legion = role?.legionID ?? role?.legionId;
    if (
      !validId(legion) ||
      String(legion) === String(ownLegion) ||
      ["watching", "over"].includes(role.state) ||
      !role.heroes
    )
      continue;
    rows.push({
      id: role.roleId ?? (Array.isArray(field.roles) ? undefined : id),
      name: role.name,
      heroes: role.heroes,
    });
  }
  return rows;
}

export function getTargets(account, mode, now) {
  const field = snapshots.get(key(account, mode, "field"));
  if (field?.players && now - field.at < 30000) return field;
  const profile = snapshots.get(key(account, mode, "profile"));
  return profile?.players && now - profile.at < 600000 ? profile : null;
}

export function matchTargets(players, rule, hero) {
  return players
    .filter((p) => {
      if (rule === "hero") return p.heroes.includes(String(hero));
      if (rule === "short") return p.heroes.length < 5;
      return p.alive !== null && p.alive > 0 && p.alive < p.heroes.length;
    })
    .sort(
      (a, b) => (a.alive ?? a.heroes.length) - (b.alive ?? b.heroes.length),
    );
}

// Local replay never publishes to the account snapshot cache.
export const replayStages = [
  "两队残阵",
  "甲队全灭",
  "甲队复活满员",
  "乙队离场",
  "甲队再次减员",
];

export function replayTargets(stage) {
  const role = (name, hp) => ({
    name,
    legionID: 2,
    heroes: hp.map((value, i) => ({
      heroId: [107, 103, 105, 108, 101][i],
      hp: value,
    })),
  });
  const roles = {
    1: role(
      "模拟甲队",
      [
        [50, 0, 0, 0, 0],
        [0, 0, 0, 0, 0],
        [100, 100, 100, 100, 100],
        [100, 100, 100, 100, 100],
        [40, 30, 0, 0, 0],
      ][stage],
    ),
  };
  if (stage < 3) roles[2] = role("模拟乙队", [60, 40, 0]);
  return {
    source: "replay",
    players: normalizePlayers(battlefieldRows({ roles }, 1), "field"),
  };
}

export function nextCandidate(matches, previous) {
  return (
    matches.find((player) => player.id === previous)?.id ?? matches[0]?.id ?? ""
  );
}
