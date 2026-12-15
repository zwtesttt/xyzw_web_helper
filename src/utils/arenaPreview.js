import { getShowPet } from "./PetList.js";

function petInfo(data) {
  const role = data?.roleInfo ?? data;
  const showPet = data?.showPet ?? role?.showPet;
  const pet = getShowPet({ roleInfo: role, showPet });
  if (!pet) return null;
  return {
    name: pet.name,
    id: pet.petId,
    level:
      showPet?.level ??
      (String(role?.pet?.petId) === String(pet.petId)
        ? role.pet.level
        : null) ??
      null,
  };
}

export function arenaRanking(data, selfId) {
  const list = Object.values(data?.list ?? data?.rankList ?? {})
    .filter(Boolean)
    .map((item) => ({
      id: Number(item.roleId ?? item.id),
      name: item.name || String(item.roleId ?? item.id ?? "未知"),
      rank: item.rank,
      score: item.score,
    }))
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  const mine =
    list.find((r) => r.id === Number(selfId)) ??
    data?.myRankInfo ??
    data?.selfRank ??
    data?.myRank;
  return {
    list,
    rank: mine?.rank ?? (typeof mine === "number" ? mine : null) ?? data?.rank,
    score: mine?.score ?? data?.myScore ?? data?.score,
  };
}

function countReds(equipment) {
  const pieces = Object.values(equipment ?? {});
  if (!pieces.length) return null;
  let total = 0;
  for (const piece of pieces) {
    if (!piece?.quenches || typeof piece.quenches !== "object") return null;
    for (const slot of Object.values(piece.quenches)) {
      if (slot?.colorId == null) return null;
      if (Number(slot.colorId) === 6) total++;
    }
  }
  return total;
}

function teamReds(heroes) {
  if (!heroes.length || heroes.some((h) => h.red == null)) return null;
  return heroes.reduce((total, h) => total + h.red, 0);
}

function lineup(data) {
  const source = data?.heroes ?? data?.heroList;
  const heroes = Object.values(source ?? {}).filter(
    (h) => h && (h.battleTeamSlot == null || Number(h.battleTeamSlot) >= 0),
  );
  if (
    heroes.length > 5 ||
    heroes.some(
      (h) => !Number.isSafeInteger(Number(h.heroId)) || Number(h.heroId) <= 0,
    )
  )
    return [];
  if (new Set(heroes.map((h) => String(h.heroId))).size !== heroes.length)
    return [];
  return heroes
    .sort((a, b) => (a.battleTeamSlot ?? 99) - (b.battleTeamSlot ?? 99))
    .map((h) => ({
      heroId: Number(h.heroId),
      level: h.level,
      red: countReds(h.equipment),
    }));
}

export function arenaRows(response, selfId) {
  const groups = [
    response?.rankList,
    response?.roleList,
    response?.targets,
    response?.targetList,
    response?.list,
  ];
  const list = Array.isArray(response)
    ? response
    : (groups.find((v) => Array.isArray(v) && v.length) ?? [response]);
  const seen = new Set();
  const rows = [];
  for (const item of list) {
    const role = item?.roleInfo ?? item;
    const id = Number(
      role?.roleId ??
        item?.roleId ??
        item?.targetId ??
        item?.id ??
        role?.id ??
        item,
    );
    if (
      !Number.isSafeInteger(id) ||
      id <= 0 ||
      id === Number(selfId) ||
      seen.has(id)
    )
      continue;
    seen.add(id);
    const heroes = lineup(role);
    rows.push({
      id,
      name: role?.name || item?.name || String(id),
      rank: item?.rank ?? role?.rank,
      score: item?.score ?? role?.score,
      pet: petInfo(item),
      power: role?.power ?? item?.power,
      heroes,
      red: teamReds(heroes),
      source: "竞技场",
    });
  }
  return rows;
}

// Same-command responses may not carry a role ID. Request profiles in order.
export async function previewArena(
  send,
  selfId,
  active,
  update,
  refresh = false,
  onRanking,
) {
  const start = await send("arena_startarea", {});
  if (!active()) return;
  let ranking;
  if (onRanking) {
    onRanking(arenaRanking(start, selfId));
    ranking = send("arena_getarearank", {})
      .then((data) => {
        if (active()) onRanking(arenaRanking(data, selfId));
      })
      .catch(() => {
        if (active()) onRanking({ list: [], failed: true });
      });
    if (!active()) return;
  }
  const response = await send("arena_getareatarget", { refresh });
  if (!active()) return;
  const rows = arenaRows(response, selfId);
  update(rows);
  for (const row of rows) {
    if (!active()) return;
    if (row.red != null && row.pet?.level != null) continue;
    try {
      const res = await send("rank_getroleinfo", {
        roleId: row.id,
        bottleType: 0,
        includeBottleTeam: false,
        isSearch: false,
        includeHero: true,
        includeHeroDetail: true,
      });
      if (!active()) return;
      const role = res?.roleInfo;
      if (!role || (role.roleId != null && Number(role.roleId) !== row.id))
        throw new Error("角色资料不匹配");
      const pet = petInfo(res);
      if (
        pet &&
        (!row.pet ||
          (row.pet.level == null && String(row.pet.id) === String(pet.id)))
      )
        row.pet = pet;
      const profile = lineup(role);
      if (row.heroes.length) {
        // Preserve arena order and only fill equipment for matching heroes.
        row.heroes = row.heroes.map((hero) => {
          const detail = profile.find((h) => h.heroId === hero.heroId);
          if (hero.red != null || detail?.red == null) return hero;
          row.profileReds = true;
          return { ...hero, red: detail.red };
        });
      } else {
        row.heroes = profile;
        row.source = "角色资料";
      }
      row.red = teamReds(row.heroes);
      row.name = role.name || row.name;
      row.power = row.power ?? role.power;
      if (!row.heroes.length) row.error = "暂无可用阵容";
    } catch {
      if (!active()) return;
      if (!row.heroes.length) row.error = "资料读取失败";
    }
    update(rows);
  }
  await ranking;
}

export function filterArenaRows(rows, ids, mode) {
  if (!ids.length) return rows;
  return rows.filter((row) => {
    if (!row.heroes.length) return false;
    const lineupIds = new Set(row.heroes.map((hero) => Number(hero.heroId)));
    const contains = (id) => lineupIds.has(Number(id));
    if (mode === "all") return ids.every(contains);
    if (mode === "exclude") return !ids.some(contains);
    return ids.some(contains);
  });
}
