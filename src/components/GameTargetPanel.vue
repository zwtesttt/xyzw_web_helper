<template>
  <div ref="host" class="target-layer">
    <section
      ref="panel"
      class="target-panel"
      :style="{ left: `${x}px`, top: `${y}px` }"
      :class="{ expanded: open }"
      @wheel.stop
      @keydown.esc="open = false"
      aria-label="战场选敌"
    >
      <button
        v-if="!open"
        class="handle launcher"
        type="button"
        aria-label="打开选敌面板"
        @pointerdown="start"
        @pointermove="move"
        @pointerup="end"
        @pointercancel="drag = null"
        @click="toggle"
      >
        <svg
          width="19"
          height="19"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="3" />
          <path d="M12 0v5m0 14v5M0 12h5m14 0h5" />
        </svg>
        <span>{{
          replay
            ? "演练中"
            : autoLock
              ? autoFight
                ? "自动挑战"
                : "自动锁敌"
              : current?.name || "选敌"
        }}</span>
      </button>
      <template v-else>
        <header>
          <strong
            class="handle"
            @pointerdown="start"
            @pointermove="move"
            @pointerup="end"
            @pointercancel="drag = null"
            >⠿ 战场选敌</strong
          >
          <button type="button" aria-label="收起选敌面板" @click="open = false">
            收起
          </button>
        </header>
        <div class="body">
          <div class="modes">
            <button
              v-for="(name, id) in modes"
              :key="id"
              type="button"
              :aria-pressed="mode === id"
              @click="mode = id"
            >
              {{ name }}
            </button>
          </div>
          <select v-model="rule" aria-label="选敌条件">
            <option value="hero">阵容含指定武将</option>
            <option value="short">缺员阵容 · 上阵 1–4 人</option>
            <option value="damaged">战中残阵 · 有阵亡且仍存活</option>
          </select>
          <select v-if="rule === 'hero'" v-model="hero" aria-label="指定武将">
            <option
              v-for="(item, id) in HERO_DICT"
              :key="id"
              :value="String(id)"
            >
              {{ item.name }} · {{ item.type }}
            </option>
          </select>
          <template v-if="!replay">
            <div class="modes">
              <button
                type="button"
                :aria-pressed="autoLock"
                @click="autoLock ? stop() : startAuto()"
              >
                自动锁敌 {{ autoLock ? "开" : "关" }}
              </button>
              <button
                type="button"
                :disabled="!autoLock"
                :aria-pressed="autoFight"
                @click="autoFight ? (autoFight = false) : (confirming = true)"
              >
                自动挑战 {{ autoFight ? "开" : "关" }}
              </button>
            </div>
            <template v-if="confirming">
              <small
                >将持续点击匹配敌人的挑战按钮，可能消耗游戏次数。收起面板后仍运行。</small
              >
              <div class="modes">
                <button type="button" @click="confirming = false">取消</button>
                <button
                  type="button"
                  class="next"
                  @click="
                    confirming = false;
                    autoFight = true;
                  "
                >
                  确认开启
                </button>
              </div>
            </template>
            <p v-if="status" role="status">{{ status }}</p>
          </template>
          <button type="button" class="practice" @click="toggleReplay">
            {{ replay ? "退出离线演练" : "离线演练" }}
          </button>
          <button
            v-if="replay"
            type="button"
            class="next"
            @click="stage = (stage + 1) % replayStages.length"
          >
            下一步 · {{ replayStages[(stage + 1) % replayStages.length] }}
          </button>
          <p v-if="!snapshot && !autoLock">
            暂无有效数据。请先在本页「日常与功能」查询{{
              mode === "salt" ? "当天盐场匹配" : "当场蟠桃园对手"
            }}，再打开游戏。
          </p>
          <template v-else-if="snapshot">
            <p v-if="replay">
              模拟数据 · {{ stage + 1 }}/{{ replayStages.length }} ·
              {{ replayStages[stage] }}
            </p>
            <p v-else-if="autoLock">
              {{ modes[mode] }} · 当前可操作 {{ snapshot.players.length }} 人
            </p>
            <p v-else>
              {{ snapshot.source === "field" ? "战场快照" : "对手资料" }} ·
              {{ Math.max(0, Math.floor((now - snapshot.at) / 1000)) }} 秒前 ·
              已读取 {{ snapshot.players.length }} 人
            </p>
            <p
              v-if="
                rule === 'damaged' &&
                snapshot.players.length > 0 &&
                !snapshot.players.some((p) => p.alive !== null)
              "
            >
              未读取到战中血量，无法判断阵亡。
            </p>
            <p v-else-if="!current">
              {{ autoLock ? "当前无锁定目标" : "已读取的阵容中没有匹配玩家。" }}
            </p>
            <template v-else>
              <strong
                >候选 {{ index + 1 }} / {{ matches.length }} ·
                {{ current.name }}</strong
              >
              <small v-if="current.alive !== null"
                >存活 {{ current.alive }} /
                {{ current.heroes.length }} 人</small
              >
              <small
                >ID {{ current.id }} ·
                {{
                  current.heroes
                    .map((id) => HERO_DICT[id]?.name || id)
                    .join("、")
                }}</small
              >
              <button
                v-if="!autoLock && matches.length > 1"
                class="next"
                type="button"
                @click="chosen = matches[(index + 1) % matches.length].id"
              >
                下一位
              </button>
            </template>
          </template>
          <small>{{
            autoLock
              ? "仅操作当前游戏画面。切换玩法或筛选条件将停止。"
              : "自动操作仅使用当前战场可见控件，战报和演练不会发起挑战。"
          }}</small>
        </div>
      </template>
    </section>
  </div>
</template>

<script setup>
import { useNow, useResizeObserver } from "@vueuse/core";
import {
  computed,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  ref,
  shallowRef,
  watch,
} from "vue";
import {
  createBattleDriver,
  gameRoot,
  readBattle,
} from "@/utils/battleControls";
import {
  getTargets,
  matchTargets,
  nextCandidate,
  replayStages,
  replayTargets,
} from "@/utils/gameTargets";
import { HERO_DICT } from "@/utils/HeroList";

const props = defineProps({
  active: { type: Boolean, default: true },
  account: { type: String, required: true },
});
const modes = { salt: "盐场", peach: "蟠桃园" };
const mode = ref("salt");
const rule = ref("hero");
const hero = ref("107");
const chosen = ref("");
const replay = ref(false);
const stage = ref(0);
let saved;
function toggleReplay() {
  if (replay.value) {
    replay.value = false;
    rule.value = saved.rule;
    hero.value = saved.hero;
  } else {
    saved = { rule: rule.value, hero: hero.value };
    stage.value = 0;
    replay.value = true;
    rule.value = "damaged";
  }
}
const autoLock = ref(false);
const autoFight = ref(false);
const confirming = ref(false);
const status = ref("");
const live = shallowRef(null);
let timer, driver, root;
function stop(message = "") {
  clearInterval(timer);
  autoLock.value = false;
  autoFight.value = false;
  confirming.value = false;
  status.value = message;
  live.value = null;
  root = null;
  driver = null;
}
function tick() {
  if (!autoLock.value) return;
  if (
    !props.active ||
    document.hidden ||
    !host.value?.getClientRects().length
  ) {
    stop("画面不可见，已停止");
    return;
  }
  try {
    const frame = host.value.parentElement?.querySelector(":scope > iframe");
    const next = gameRoot(frame, props.account);
    if (!next || (root && next !== root)) {
      stop("游戏或账号未就绪，请进入战场后重试");
      return;
    }
    root = next;
    const scene = readBattle(root, mode.value);
    const result = driver.tick(
      scene,
      { rule: rule.value, hero: hero.value, attack: autoFight.value },
      Date.now(),
    );
    if (result.stop) {
      stop(result.message);
      return;
    }
    status.value = result.message;
    live.value = { players: scene.rows, source: "screen" };
    chosen.value = result.id;
  } catch {
    stop("无法确认游戏控件，已停止自动操作");
  }
}
function startAuto() {
  if (replay.value || autoLock.value) return;
  driver = createBattleDriver();
  autoLock.value = true;
  timer = setInterval(tick, 800);
  tick();
}
function hide() {
  if (document.hidden && autoLock.value) stop("页面已隐藏，已停止");
}
onMounted(() => document.addEventListener("visibilitychange", hide));
onBeforeUnmount(() => {
  stop();
  document.removeEventListener("visibilitychange", hide);
});
onDeactivated(() => stop());
watch(
  [mode, rule, hero, replay, () => props.account, () => props.active],
  () => stop(),
  { flush: "sync" },
);
const now = useNow({ interval: 1000 });
const snapshot = computed(() =>
  replay.value
    ? replayTargets(stage.value)
    : autoLock.value
      ? live.value
      : getTargets(props.account, mode.value, now.value.getTime()),
);
const matches = computed(() =>
  matchTargets(snapshot.value?.players ?? [], rule.value, hero.value),
);
const index = computed(() =>
  Math.max(
    autoLock.value ? -1 : 0,
    matches.value.findIndex((p) => p.id === chosen.value),
  ),
);
const current = computed(() => matches.value[index.value]);
watch([mode, rule, hero, replay, () => props.account], () => {
  chosen.value = "";
});
watch(
  matches,
  (list) => {
    if (autoLock.value) return;
    chosen.value = nextCandidate(list, chosen.value);
  },
  { immediate: true },
);

const host = ref(null);
const panel = ref(null);
const open = ref(false);
const x = ref(0);
const y = ref(0);
let drag = null;
let moved = false;
let initialized = false;
function place(left, top) {
  const w = host.value.clientWidth;
  const h = host.value.clientHeight;
  if (!w || !h) return;
  x.value = Math.max(0, Math.min(left, w - panel.value.offsetWidth));
  y.value = Math.max(0, Math.min(top, h - panel.value.offsetHeight));
}
useResizeObserver([host, panel], () => {
  if (!host.value?.clientWidth || !panel.value) return;
  place(
    initialized ? x.value : host.value.clientWidth,
    initialized ? y.value : host.value.clientHeight * 0.32,
  );
  initialized = true;
});
function start(e) {
  if (!e.isPrimary || e.button !== 0) return;
  moved = false;
  e.currentTarget.setPointerCapture(e.pointerId);
  drag = {
    id: e.pointerId,
    x: e.clientX,
    y: e.clientY,
    left: x.value,
    top: y.value,
  };
}
function move(e) {
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 5) moved = true;
  if (moved) place(drag.left + dx, drag.top + dy);
}
function end(e) {
  if (drag?.id === e.pointerId) drag = null;
}
function toggle(e) {
  if (!moved || !e.detail) open.value = true;
}
</script>

<style scoped>
.target-layer {
  position: absolute;
  inset: 6px;
  pointer-events: none;
  z-index: 110;
  overflow: hidden;
}
.target-panel {
  position: absolute;
  pointer-events: auto;
  max-width: 100%;
  max-height: 100%;
  display: flex;
  flex-direction: column;
  background: rgba(15, 27, 47, 0.93);
  border: 1px solid #ffffff42;
  color: #fff;
  border-radius: 22px;
  box-sizing: border-box;
  overflow: hidden;
  font:
    14px/1.5 system-ui,
    sans-serif;
  overflow-wrap: anywhere;
}
.expanded {
  width: 268px;
  border-radius: 16px;
}
button,
select {
  font: inherit;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
  min-height: 40px;
  padding: 0 10px;
}
.handle {
  touch-action: none;
  user-select: none;
  cursor: grab;
  display: flex;
  align-items: center;
}
.launcher {
  gap: 5px;
  max-width: 124px;
}
.launcher span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
svg {
  color: #8ddcff;
  flex: none;
}
header,
.modes {
  display: flex;
  align-items: center;
  background: #ffffff12;
}
header strong {
  padding-left: 14px;
  flex: 1;
  min-height: 44px;
}
header button {
  color: #a7d7ff;
}
.body {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 9px;
  padding: 12px;
  overflow: auto;
  overscroll-behavior: contain;
}
.modes,
button,
select {
  border-radius: 9px;
}
.modes button:disabled {
  opacity: 0.5;
  cursor: default;
}
.modes button {
  flex: 1;
}
button[aria-pressed="true"],
.next {
  background: #2563eb;
}
.practice {
  border: 1px solid #ffffff38;
  color: #a7d7ff;
}
select {
  width: 100%;
  background: #253752;
  border: 1px solid #ffffff38;
}
p,
small {
  margin: 0;
  color: #c8d6e9;
  font-size: 12px;
}
.body strong {
  color: #8ff2ce;
}
</style>
