<template>
  <section class="arena-preview" aria-label="竞技场助手">
    <div class="heading">
      <div>
        <h3>竞技场</h3>
        <span
          >我的排名 {{ board.rank ?? "—" }} · 积分 {{ board.score ?? "—" }} ·
          门票 {{ tickets ?? "—" }}</span
        >
      </div>
      <div class="actions">
        <button
          type="button"
          :disabled="loading || !connected"
          @click="load(false)"
        >
          {{ loading ? "处理中…" : queried ? "重新读取" : "读取对手" }}
        </button>
        <button
          type="button"
          class="secondary"
          :disabled="loading || !connected"
          @click="confirming = 'refresh'"
        >
          换一批
        </button>
      </div>
    </div>
    <div v-if="confirming === 'refresh'" class="confirm">
      <span>换一批可能消耗游戏资源，具体以游戏规则为准。</span>
      <button type="button" class="secondary" @click="confirming = null">
        取消
      </button>
      <button type="button" @click="load(true)">确认换人</button>
    </div>
    <p v-if="feedback" role="status">{{ feedback }}</p>
    <details v-if="queried" class="board">
      <summary>竞技场排行榜 · {{ board.list.length }} 人</summary>
      <p v-if="!board.list.length">
        {{ board.failed ? "排行榜读取失败，可重新读取" : "暂无榜单数据" }}
      </p>
      <div class="ranks">
        <div
          v-for="(player, index) in board.list"
          :key="index"
          :class="{ mine: player.id === Number(selfId) }"
        >
          <b>{{ player.rank ?? "—" }}</b
          ><span>{{ player.name }}</span
          ><strong>{{ player.score ?? "—" }} 分</strong>
        </div>
      </div>
    </details>
    <p v-if="!connected" role="status">请先连接当前角色。</p>
    <p v-else-if="error" role="alert">{{ error }}</p>
    <p v-else-if="queried && !loading && !rows.length" role="status">
      未读取到对手，请确认竞技场已开放后重试。
    </p>
    <div v-if="rows.length || selectedHeroes.length" class="hero-filter">
      <label
        >武将筛选
        <select v-model="filterMode" aria-label="匹配方式">
          <option value="any">包含任一</option>
          <option value="all">全部包含</option>
          <option value="exclude">排除所选</option>
        </select>
      </label>
      <NSelect
        v-model:value="selectedHeroes"
        multiple
        clearable
        filterable
        :options="heroOptions"
        placeholder="搜索武将，可多选"
        aria-label="筛选武将"
      />
    </div>
    <template v-if="rows.length">
      <p role="status">
        {{ time }} · 显示 {{ filteredRows.length }} / {{ rows.length }} 位对手 ·
        角色资料可能与竞技场防守阵容不同
      </p>
      <p v-if="selectedHeroes.length && unknownCount">
        {{ unknownCount }} 位对手阵容{{
          loading ? "读取中" : "未知"
        }}，暂未参与筛选。
      </p>
      <p v-if="!loading && !filteredRows.length">
        当前没有匹配的对手，可清空筛选或换一批。
      </p>
      <div class="opponents">
        <article v-for="row of filteredRows" :key="row.id">
          <div class="summary">
            <strong>{{ rows.indexOf(row) + 1 }}. {{ row.name }}</strong>
            <b v-if="row.heroes.length" class="reds">{{
              row.red == null ? "总红数未知" : `共 ${row.red} 红`
            }}</b>
            <b v-if="row.power != null">战力 {{ powerText(row.power) }}</b>
          </div>
          <div class="stats">
            <b>排名 {{ row.rank ?? ranks.get(row.id)?.rank ?? "—" }}</b>
            <b>{{ row.score ?? ranks.get(row.id)?.score ?? "—" }} 分</b>
            <span>{{
              row.pet ? `${row.pet.name} Lv.${row.pet.level ?? "—"}` : "宠物 —"
            }}</span>
          </div>
          <span
            >ID {{ row.id }}
            <template v-if="row.heroes.length">
              · {{ row.source }} · {{ getLineupType(row.heroes)
              }}{{ row.profileReds ? " · 红数参考角色资料" : "" }}</template
            ></span
          >
          <div v-if="row.heroes.length" class="heroes">
            <div
              v-for="hero in row.heroes"
              :key="hero.heroId"
              :class="{ matched: selectedHeroes.includes(hero.heroId) }"
            >
              <img
                v-if="HERO_DICT[hero.heroId]?.avatar && !missing[hero.heroId]"
                :src="HERO_DICT[hero.heroId].avatar"
                alt=""
                @error="missing[hero.heroId] = true"
              />
              <div v-else class="fallback">
                {{ HERO_DICT[hero.heroId]?.name?.[0] || "?" }}
              </div>
              {{ HERO_DICT[hero.heroId]?.name || hero.heroId }}
              <small :class="{ reds: hero.red != null }">{{
                hero.red == null ? "— 红" : `${hero.red} 红`
              }}</small>
              <small v-if="hero.level">Lv.{{ hero.level }}</small>
            </div>
          </div>
          <p v-else>{{ row.error || "正在读取阵容…" }}</p>
          <div v-if="confirming === row.id" class="confirm">
            <span>消耗门票挑战 {{ row.name }}？</span>
            <button type="button" class="secondary" @click="confirming = null">
              取消
            </button>
            <button type="button" :disabled="loading" @click="challenge(row)">
              确认挑战
            </button>
          </div>
          <button
            v-else
            class="challenge"
            type="button"
            :disabled="loading || tickets === 0"
            @click="confirming = row.id"
          >
            {{ tickets === 0 ? "门票不足" : "挑战" }}
          </button>
        </article>
      </div>
    </template>
  </section>
</template>
<script setup>
import { NSelect } from "naive-ui";
import { computed, onBeforeUnmount, onDeactivated, ref, watch } from "vue";
import { filterArenaRows, previewArena } from "@/utils/arenaPreview";
import { getLineupType, HERO_DICT } from "@/utils/HeroList";
const props = defineProps({
  account: String,
  tickets: Number,
  connected: Boolean,
  selfId: [String, Number],
  send: { type: Function, required: true },
});
const rows = ref([]);
const selectedHeroes = ref([]);
const filterMode = ref("any");
const heroOptions = computed(() => {
  const options = new Map(
    Object.entries(HERO_DICT).map(([id, hero]) => [Number(id), hero.name]),
  );
  for (const row of rows.value)
    for (const { heroId } of row.heroes) {
      if (!options.has(heroId)) options.set(heroId, `武将 ${heroId}`);
    }
  return Array.from(options, ([value, label]) => ({ value, label }));
});
const filteredRows = computed(() =>
  filterArenaRows(rows.value, selectedHeroes.value, filterMode.value),
);
const unknownCount = computed(
  () => rows.value.filter((row) => !row.heroes.length).length,
);
const missing = ref({});
const loading = ref(false);
const queried = ref(false);
const error = ref("");
const time = ref("");
const board = ref({ list: [] });
const ranks = computed(() => new Map(board.value.list.map((p) => [p.id, p])));
const confirming = ref(null);
const feedback = ref("");
watch([selectedHeroes, filterMode], () => {
  confirming.value = null;
});
watch(
  () => props.account,
  () => {
    selectedHeroes.value = [];
    filterMode.value = "any";
  },
);
let version = 0;
function reset() {
  version++;
  confirming.value = null;
  feedback.value = "";
  board.value = { list: [] };
  rows.value = [];
  loading.value = false;
  queried.value = false;
  error.value = "";
}
watch(() => [props.account, props.connected], reset, { flush: "sync" });
onBeforeUnmount(reset);
onDeactivated(reset);
function powerText(power) {
  const n = Number(power);
  if (!Number.isFinite(n)) return "未知";
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}亿`;
  if (n >= 1e4) return `${(n / 1e4).toFixed(1)}万`;
  return String(n);
}
async function challenge(row) {
  if (
    loading.value ||
    !props.connected ||
    confirming.value !== row.id ||
    !filteredRows.value.includes(row) ||
    props.tickets === 0
  )
    return;
  const current = version;
  const account = props.account;
  confirming.value = null;
  loading.value = true;
  feedback.value = "";
  try {
    const result = await props.send(
      account,
      "fight_startareaarena",
      { targetId: row.id },
      15000,
    );
    if (current !== version) return;
    const win = result?.battleData?.result?.isWin;
    const outcome =
      win === true || win === 1
        ? "胜利"
        : win === false || win === 0
          ? "落败"
          : "未返回胜负";
    props.send(account, "role_getroleinfo", {}, 5000).catch(() => {});
    loading.value = false;
    await load(false, `对阵 ${row.name} · ${outcome}`);
  } catch {
    if (current !== version) return;
    loading.value = false;
    rows.value = [];
    feedback.value = "挑战结果未确认，请重新读取后核对积分和门票。";
  }
}
async function load(refresh, notice = "") {
  if (loading.value || !props.account || !props.connected) return;
  reset();
  feedback.value = notice;
  const account = props.account;
  const current = version;
  const active = () =>
    current === version && props.connected && props.account === account;
  loading.value = true;
  queried.value = true;
  try {
    await previewArena(
      (cmd, params) => props.send(account, cmd, params, 5000),
      props.selfId,
      active,
      (list) => {
        if (!rows.value.length)
          time.value = new Date().toLocaleTimeString("zh-CN", {
            hour12: false,
          });
        rows.value = list.map((row) => ({ ...row }));
      },
      refresh,
      (data) => {
        board.value = {
          ...data,
          rank: data.rank ?? board.value.rank,
          score: data.score ?? board.value.score,
        };
      },
    );
  } catch {
    if (active())
      error.value = refresh
        ? "换人结果未确认，请先重新读取对手。"
        : "获取竞技场对手失败，请检查角色连接后重试。";
  } finally {
    if (active()) loading.value = false;
  }
}
</script>
<style scoped>
.arena-preview {
  grid-column: 1/-1;
  min-width: 0;
  padding: 14px;
  background: var(--bg-primary, #fff);
  border: 1px solid var(--border-color, #e0e8f3);
  border-radius: 16px;
  color: var(--text-primary, #192e49);
  overflow-wrap: anywhere;
}
.heading,
.summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
h3,
p {
  margin: 0;
}
h3 {
  font-size: 17px;
}
span,
p,
small {
  font-size: 12px;
  color: var(--text-secondary, #596e87);
}
p {
  margin-top: 8px;
}
button {
  min-height: 42px;
  padding: 0 16px;
  border: 0;
  border-radius: 10px;
  background: #2563eb;
  color: white;
  font-size: 14px;
  cursor: pointer;
}
button:disabled {
  opacity: 0.55;
  cursor: default;
}
.opponents {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(265px, 100%), 1fr));
  gap: 10px;
  margin-top: 10px;
}
article {
  min-width: 0;
  background: var(--bg-secondary, #f6f8fc);
  border-radius: 12px;
  padding: 12px;
}
strong {
  font-size: 14px;
}
b {
  font-size: 13px;
  color: var(--primary-color, #2563eb);
}
.heroes {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 4px;
  margin-top: 10px;
  text-align: center;
  font-size: 12px;
}
img,
.fallback {
  display: grid;
  place-items: center;
  aspect-ratio: 1;
  width: 100%;
  max-width: 54px;
  margin: 0 auto 4px;
  border-radius: 9px;
  object-fit: cover;
  background: var(--bg-tertiary, #e1ebff);
}
small {
  display: block;
  font-size: 10px;
}
.arena-preview .reds {
  color: #d63741;
  font-weight: 700;
  font-size: 12px;
}

.actions,
.stats,
.confirm {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.stats,
.confirm,
.board,
.challenge {
  margin-top: 10px;
}
.stats span {
  margin-left: auto;
}
.secondary,
.board {
  background: var(--bg-secondary, #eff4ff);
  color: var(--primary-color, #245ad5);
}
.board {
  border-radius: 10px;
  padding: 0 12px;
}
summary {
  cursor: pointer;
  font-size: 14px;
  line-height: 44px;
}
.ranks {
  max-height: 280px;
  overflow: auto;
}
.ranks > div {
  display: grid;
  grid-template-columns: 40px 1fr auto;
  gap: 8px;
  align-items: center;
  padding: 9px 2px;
  font-size: 13px;
}
.mine {
  background: #2563eb1a;
}
.challenge,
.confirm span {
  width: 100%;
}
.confirm {
  justify-content: flex-end;
}

.hero-filter {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 6px;
  margin-top: 12px;
}
.hero-filter label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 14px;
  font-weight: 600;
}
.hero-filter select {
  min-height: 38px;
  padding: 0 8px;
  border: 1px solid var(--border-color, #dae2ef);
  background: var(--bg-primary, #fff);
  color: inherit;
  border-radius: 9px;
  font: inherit;
  font-size: 13px;
}
.matched img,
.matched .fallback {
  outline: 2px solid #2563eb;
  outline-offset: -2px;
}
.matched {
  color: var(--primary-color, #2563eb);
  font-weight: 600;
}
</style>
