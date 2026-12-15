import { matchTargets, normalizePlayers } from "./gameTargets.js";

const modes = {
  salt: /盐场|盐田|legionwar|saltfield/i,
  peach: /蟠桃园|蟠桃战场|payload|peachgarden/i,
};
const positive = (value) => /^[1-9]\d*$/.test(String(value));
const available = (node) =>
  node &&
  node.visible !== false &&
  node.onStage !== false &&
  node.alpha !== 0 &&
  node.node?.activeInHierarchy !== false;
const title = (node) => String(node.title || node.text || "").trim();
const marker = (node) =>
  [node.name, node.packageItem?.name, node.packageItem?.owner?.name].join(" ");

function clickable(root, button) {
  if (
    !available(button) ||
    button.touchable === false ||
    button.grayed ||
    button.enabled === false ||
    typeof button.fireClick !== "function" ||
    !(button.width > 0 && button.height > 0)
  )
    return false;
  const point = button.localToGlobal(button.width / 2, button.height / 2);
  if (!(
    point.x >= 0 &&
    point.y >= 0 &&
    point.x < root.width &&
    point.y < root.height
  ))
    return false;
  for (let hit = root.hitTest(point, true); hit; hit = hit.parent) {
    if (hit === button) return true;
  }
  return false;
}

// Use only controls belonging to a visible player row. Never click by coordinates.
export function readBattle(root, mode) {
  const entries = new Map();
  const results = [];
  let found = false;
  let count = 0;
  let busy = false;
  let ownLegion;
  function visit(node, inside, owner) {
    if (!available(node)) return;
    if (++count > 6000) throw new Error("战场控件过多，已暂停");
    const label = marker(node);
    const other = mode === "salt" ? "peach" : "salt";
    if (modes[other].test(label)) return;
    if (modes[mode].test(label)) inside = true;
    if (inside) {
      found = true;
      const data = node.data;
      const role = data?.roleInfo ?? data?.role ?? data;
      const id = role?.roleId ?? role?.roleID ?? data?.roleId;
      if (positive(id)) {
        const key = String(id);
        if (owner?.id !== key) owner = { id: key };
        if (data?.isSelf === true || role?.isSelf === true) owner.self = true;
        const legion = role?.legionId ?? role?.legionID ?? data?.legionID;
        if (positive(legion)) owner.legion = String(legion);
        if (owner.self && owner.legion) ownLegion = owner.legion;
        owner.enemy = data?.isEnemy ?? role?.isEnemy ?? owner.enemy;
        owner.state = data?.state ?? role?.state ?? owner.state;
        owner.name = role?.name ?? owner.name;
        owner.heroes =
          data?.battleHeroes ?? role?.heroes ?? data?.heroes ?? owner.heroes;
        owner.selected =
          node.selected === true || data?.selected === true || owner.selected;
      }
      if (owner) {
        if (!entries.has(owner.id)) entries.set(owner.id, new Set());
        entries.get(owner.id).add(owner);
        const text = title(node);
        if (typeof node.fireClick === "function") {
          if (/^(?:选中|选择|锁定|查看阵容|查看详情)$/.test(text)) {
            if (owner.select) owner.ambiguous = true;
            owner.select = node;
          }
          if (/^(?:挑战|发起挑战|进攻|攻击)$/.test(text)) {
            if (owner.fight) owner.ambiguous = true;
            owner.fight = node;
          }
          if (/^(?:取消锁定|已锁定)$/.test(text)) owner.selected = true;
        }
        if (/^(?:战斗胜利|战斗失败|挑战成功|挑战失败|胜利|失败)$/.test(text))
          results.push({ id: owner.id, text });
      }
      if (/^(?:战斗中|挑战中|匹配中)$/.test(title(node))) busy = true;
    }
    for (let i = 0; i < node.numChildren; i++)
      visit(node.getChildAt(i), inside, owner);
  }
  visit(root, false, null);
  const rows = [];
  let hasEnemy = false;
  let hasLineup = false;
  for (const group of entries.values()) {
    const actions = [...group].filter(
      (r) => r.select || r.fight || group.size === 1,
    );
    if (actions.length !== 1) continue;
    const row = actions[0];
    if (
      row.self ||
      row.ambiguous ||
      row.enemy === false ||
      (ownLegion && ownLegion === row.legion) ||
      !(row.enemy === true || (ownLegion && row.legion)) ||
      ["watching", "over", "dead", "reviving", "battle", "fighting"].includes(
        row.state,
      )
    )
      continue;
    hasEnemy = true;
    const [player] = normalizePlayers([row], "field");
    if (!player) continue;
    hasLineup = true;
    const select = clickable(root, row.select) ? row.select : null;
    const fight = clickable(root, row.fight) ? row.fight : null;
    if (!select && !fight) continue;
    rows.push({ ...player, select, fight, selected: !!row.selected });
  }
  const reason = !entries.size
    ? "未识别玩家编号"
    : !hasEnemy
      ? "未确认敌方身份或可操作状态"
      : !hasLineup
        ? "未读取到有效敌方阵容"
        : "未识别可点击的选敌或挑战按钮";
  return { found, rows, results, busy, reason };
}

export function gameRoot(frame, account) {
  const win = frame?.contentWindow;
  if (!account || win?.localStorage?.getItem("current_bin_id") !== account)
    return null;
  return win.fgui?.GRoot?.inst;
}

export function createBattleDriver() {
  let pending = null;
  let target = "";
  let cooldown = 0;
  let last = "";
  function tick(scene, options, now) {
    const { rule, hero, attack } = options;
    const state = (message, stop = false) => ({ message, stop, id: target });
    if (pending) {
      if (now - pending.at > 20000)
        return state("操作未确认，已停止。请核对游戏画面", true);
      if (pending.type === "fight") {
        const result = scene.results.find((r) => r.id === target);
        if (!result) return state("已点击挑战，等待战斗结果");
        pending = null;
        last = target;
        target = "";
        cooldown = now + 3000;
        return state(`${result.text}，等待下一位`);
      }
    }
    if (!scene.found) return state("等待打开对应战场");
    if (scene.busy || scene.results.length || now < cooldown)
      return state("等待战场就绪");
    const matches = matchTargets(scene.rows, rule, hero);
    const current = matches.find((r) => r.id === target);
    if (pending) {
      if (!current || !(current.selected || (!current.select && current.fight)))
        return state("等待游戏确认目标");
      pending = null;
    }
    const row = current ?? matches.find((r) => r.id !== last) ?? matches[0];
    target = row?.id ?? "";
    if (!row)
      return state(scene.rows.length ? "暂无符合条件的对手" : scene.reason);
    if (row.select && !row.selected) {
      pending = { type: "select", at: now };
      row.select.fireClick();
      return state("已点击选敌，等待确认");
    }
    if (!attack)
      return state(row.selected ? "游戏已选中目标" : "已锁定候选，未点击挑战");
    if (!row.fight) return state("等待目标的挑战按钮");
    pending = { type: "fight", at: now };
    row.fight.fireClick();
    return state("已点击挑战，等待战斗结果");
  }
  return { tick };
}
