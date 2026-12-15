<template>
  <n-config-provider :theme="workspaceNaiveTheme" :theme-overrides="themeOverrides">
    <div
      class="hosted-page workspace-shell"
      :class="{
        'workspace-shell--immersive': isImmersiveActive,
        'workspace-shell--dark': isDark,
      }"
    >
      <header v-show="!isImmersiveActive" class="workspace-header">
        <button class="workspace-brand" type="button" aria-label="返回工作台总览" @click="setTab('overview')">
          <span class="brand-mark" aria-hidden="true">
            <img src="/icons/xiaoyugan.png" alt="" />
          </span>
          <span class="brand-copy">
            <span class="brand-kicker">咸鱼助手</span>
            <strong>工作台</strong>
          </span>
        </button>

        <label class="account-switcher">
          <i
            class="account-switcher__dot"
            :class="`account-switcher__dot--${selectedToken ? connectionTone : 'idle'}`"
            aria-hidden="true"
          ></i>
          <select
            :value="tokenStore.selectedTokenId"
            aria-label="选择本地游戏角色"
            @change="selectAccount"
          >
            <option value="">未选择角色</option>
            <option v-for="token in tokenStore.gameTokens" :key="token.id" :value="token.id">
              {{ token.name }}{{ token.server ? ` · ${token.server}` : "" }}
            </option>
          </select>
          <svg class="account-switcher__chevron" viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </label>

        <nav class="desktop-tabs" aria-label="工作区导航">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            :aria-current="activeTab === tab.id ? 'page' : undefined"
            @click="setTab(tab.id)"
          >
            {{ tab.label }}
          </button>
        </nav>

        <button
          type="button"
          class="theme-toggle-btn"
          :title="isDark ? '切换到浅色模式' : '切换到深色模式'"
          :aria-label="isDark ? '切换到浅色模式' : '切换到深色模式'"
          @click="toggleTheme"
        >
          <svg v-if="isDark" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
          </svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true">
            <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
          </svg>
        </button>
      </header>

      <main class="workspace-main">
        <section v-show="activeTab === 'overview'" class="workspace-overview" aria-labelledby="overview-title">
          <div class="overview-heading">
            <div>
              <h1 id="overview-title">{{ selectedToken ? "总览" : "你好，先添加一个角色" }}</h1>
              <p class="overview-subtitle">
                {{ selectedToken ? `${selectedToken.name}${selectedToken.server ? ` · ${selectedToken.server}` : ""}` : "游戏、任务和账号管理集中在一个页面里。" }}
              </p>
            </div>
            <button
              v-if="selectedToken"
              type="button"
              class="connection-pill"
              :class="`connection-pill--${connectionTone}`"
              :title="connectionStatus === 'connected' ? '点击跳转日常功能' : '点击立即连接角色'"
              @click="handleConnectionPillClick"
            >
              <span aria-hidden="true"></span>
              {{ connectionLabel }}
            </button>
          </div>

          <section v-if="!tokenStore.gameTokens.length" class="empty-account-card">
            <div class="empty-account-card__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z"/><path d="M4 9h16M8 15h3"/></svg>
            </div>
            <div>
              <h2>还没有本地游戏账号</h2>
              <p>导入角色后，就可以使用游戏功能和任务工具。Token 只保存在本机浏览器。</p>
            </div>
            <button class="primary-button" type="button" @click="setTab('accounts')">添加游戏账号</button>
          </section>

          <section v-else-if="!selectedToken" class="empty-account-card">
            <div class="empty-account-card__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M4 20v-1a8 8 0 0 1 16 0v1"/></svg>
            </div>
            <div>
              <h2>选择一个本地角色</h2>
              <p>使用顶部的角色选择器，或打开账号页管理角色。</p>
            </div>
            <button class="secondary-button" type="button" @click="setTab('accounts')">打开账号管理</button>
          </section>

          <template v-else>
            <!-- Focal Activity Ring Card -->
            <div class="overview-hero-card">
              <div class="hero-ring-row">
                <div class="activity-ring" aria-hidden="true">
                  <svg viewBox="0 0 80 80">
                    <circle class="activity-ring__track" cx="40" cy="40" r="33" />
                    <circle
                      class="activity-ring__fill"
                      :class="{ 'is-full': overviewDailyPoint >= 100 }"
                      cx="40"
                      cy="40"
                      r="33"
                      :stroke-dasharray="ringCircumference"
                      :stroke-dashoffset="ringDashOffset"
                    />
                  </svg>
                  <div class="activity-ring__value">
                    <strong>{{ overviewDailyPoint }}</strong>
                    <span>/ 100</span>
                  </div>
                </div>

                <div class="hero-ring-body">
                  <span class="hero-kicker">今日活跃度</span>
                  <h2 class="hero-headline">
                    {{
                      quickDailyRunning
                        ? quickDailyStep || "正在执行日常补差…"
                        : overviewDailyPoint >= 100
                          ? "今日活跃已满"
                          : `差 ${100 - overviewDailyPoint} 点满活跃`
                    }}
                  </h2>
                  <div class="hero-actions">
                    <button
                      type="button"
                      class="primary-button"
                      :disabled="quickDailyRunning"
                      @click="runQuickDailyFromOverview"
                    >
                      {{ quickDailyRunning ? "执行中…" : "一键补差" }}
                    </button>
                    <button
                      type="button"
                      class="secondary-button"
                      @click="openGameFeature"
                    >
                      日常面板
                    </button>
                  </div>
                </div>
              </div>

              <div class="hero-sub-metrics">
                <button type="button" class="hero-metric" @click="setTab('accounts')">
                  <span class="hero-metric__label">本地角色</span>
                  <strong class="hero-metric__value">{{ tokenStore.gameTokens.length }} 个</strong>
                </button>
                <button type="button" class="hero-metric" @click="openGameFeature">
                  <span class="hero-metric__label">当前区服</span>
                  <strong class="hero-metric__value">{{ selectedToken.server || "未填写" }}</strong>
                </button>
                <button type="button" class="hero-metric" @click="setTab('server')">
                  <span class="hero-metric__label">云端托管</span>
                  <strong class="hero-metric__value">
                    {{ hostedSummary.user ? `${hostedSummary.enabledJobs} 启用` : "未登录" }}
                  </strong>
                </button>
              </div>
            </div>

            <!-- Monochrome Minimal 4-Tile Quick Actions -->
            <section class="quick-actions" aria-labelledby="quick-actions-title">
              <div class="quick-action-grid">
                <button type="button" class="quick-action" @click="openGameFeature">
                  <span class="quick-action__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>
                  </span>
                  <span class="quick-action__text">
                    <strong>单号日常</strong>
                    <small>日常与俱乐部</small>
                  </span>
                </button>
                <button type="button" class="quick-action" @click="openTask('batch')">
                  <span class="quick-action__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
                  </span>
                  <span class="quick-action__text">
                    <strong>批量日常</strong>
                    <small>多角色自动化</small>
                  </span>
                </button>
                <button type="button" class="quick-action" @click="openTask('push')">
                  <span class="quick-action__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>
                  </span>
                  <span class="quick-action__text">
                    <strong>主线推关</strong>
                    <small>自动推关控制</small>
                  </span>
                </button>
                <button type="button" class="quick-action" @click="openGame('player')">
                  <span class="quick-action__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M7 8h10a4 4 0 0 1 3.8 5.2l-1 3.3a2 2 0 0 1-3.3.9L14 15h-4l-2.5 2.4a2 2 0 0 1-3.3-.9l-1-3.3A4 4 0 0 1 7 8Z"/><path d="M7 11v4m-2-2h4m7-1h.01M18 14h.01"/></svg>
                  </span>
                  <span class="quick-action__text">
                    <strong>进入游戏</strong>
                    <small>单角色画布</small>
                  </span>
                </button>
              </div>
            </section>

            <!-- Apple Inset Grouped Status List -->
            <section class="status-section" aria-label="状态概览">
              <h2 class="section-caption">状态</h2>
              <div class="ios-group">
                <button type="button" class="ios-row" @click="openTask('batch')">
                  <span class="ios-row__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/></svg>
                  </span>
                  <span class="ios-row__body">
                    <strong>多号批量任务</strong>
                    <small>本机共 {{ tokenStore.gameTokens.length }} 个角色可批量调度</small>
                  </span>
                  <span class="ios-row__meta">{{ tokenStore.gameTokens.length }} 个</span>
                  <svg class="ios-row__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </button>

                <button type="button" class="ios-row" @click="setTab('server')">
                  <span class="ios-row__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></svg>
                  </span>
                  <span class="ios-row__body">
                    <strong>云端离线托管</strong>
                    <small>
                      <template v-if="hostedSummary.user">
                        {{ hostedSummary.user.username }} · 已存 {{ hostedSummary.accountsCount }} 个角色
                        <template v-if="hostedSummary.latestRun">
                          · {{ hostedRunStatusLabel(hostedSummary.latestRun.status) }}
                        </template>
                      </template>
                      <template v-else>
                        关闭应用后按北京时间自动执行
                      </template>
                    </small>
                  </span>
                  <span
                    class="ios-row__meta"
                    :class="{ 'is-danger': hostedSummary.latestRun?.status === 'failed' }"
                  >
                    {{ hostedSummary.user ? `${hostedSummary.enabledJobs} 启用` : "去配置" }}
                  </span>
                  <svg class="ios-row__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </button>

                <button type="button" class="ios-row" @click="setTab('accounts')">
                  <span class="ios-row__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><circle cx="7" cy="7" r="1"/><circle cx="7" cy="17" r="1"/></svg>
                  </span>
                  <span class="ios-row__body">
                    <strong>本机账号与凭据</strong>
                    <small>管理 Token 与 BIN，仅保存在当前设备</small>
                  </span>
                  <span class="ios-row__meta">管理</span>
                  <svg class="ios-row__chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
                </button>
              </div>
            </section>
          </template>

          <p class="runtime-footnote">
            网页游戏与批量任务需保持前台运行；云端托管计划在关闭应用后仍会按北京时间执行。
          </p>
        </section>

        <section
          v-show="activeTab !== 'overview'"
          class="workspace-panel"
          :class="{ 'workspace-panel--immersive': isImmersiveActive }"
          :aria-label="`${activeTabLabel}工作区`"
        >
          <header
            v-if="(activeTab === 'game' || activeTab === 'tasks') && !isImmersiveActive"
            class="panel-header"
          >
            <div class="panel-heading">
              <h1>{{ activeTab === 'game' ? '游戏' : '任务' }}</h1>
            </div>
            <nav class="module-tabs" :aria-label="activeTab === 'game' ? '游戏页面' : '任务页面'">
              <template v-if="activeTab === 'game'">
                <button type="button" :aria-pressed="gameMode === 'features'" @click="setGameMode('features')">日常与功能</button>
                <button type="button" :aria-pressed="gameMode === 'player'" @click="setGameMode('player')">单角色游戏</button>
                <button type="button" :aria-pressed="gameMode === 'multi'" @click="setGameMode('multi')">批量游戏</button>
                <button v-if="legionWarAvailable" type="button" :aria-pressed="gameMode === 'legion'" @click="setGameMode('legion')">实时盐场</button>
              </template>
              <template v-else>
                <button type="button" :aria-pressed="taskMode === 'batch'" @click="setTaskMode('batch')">批量日常</button>
                <button type="button" :aria-pressed="taskMode === 'push'" @click="setTaskMode('push')">主线推关</button>
              </template>
            </nav>
          </header>

          <div
            class="workspace-module-host"
            :class="{
              'workspace-module-host--scroller': !isFullBleedGameView,
              'workspace-module-host--bleed': isFullBleedGameView,
              'workspace-module-host--immersive': isImmersiveActive,
            }"
          >
            <!-- 沉浸全屏悬浮切换按钮 -->
            <button
              v-if="isFullBleedGameView && gameMode === 'player'"
              type="button"
              class="immersive-toggle-btn"
              :aria-pressed="immersiveGameMode"
              @click="immersiveGameMode = !immersiveGameMode"
            >
              {{ immersiveGameMode ? "退出全屏" : "沉浸全屏" }}
            </button>

            <div v-if="requiresLocalToken && !selectedToken" class="module-empty-state">
              <span class="module-empty-state__symbol" aria-hidden="true">＋</span>
              <h2>先选择本地游戏角色</h2>
              <p>添加或选择本机角色后，才能打开这项游戏功能。</p>
              <button class="primary-button" type="button" @click="setTab('accounts')">添加游戏账号</button>
            </div>

            <TokenImport
              v-else-if="activeTab === 'accounts'"
              :embedded="true"
              class="workspace-embedded-module"
            />
            <ServerConsole
              v-else-if="activeTab === 'server'"
              :embedded="true"
              class="workspace-embedded-module"
            />
            <section
              v-if="selectedToken && activeTab === 'game' && gameMode === 'player' && !singleGameReady"
              class="game-launch-state"
              aria-live="polite"
            >
              <span class="game-launch-state__mark" aria-hidden="true">
                <svg viewBox="0 0 24 24"><path d="M7 8h10a4 4 0 0 1 3.8 5.2l-1 3.3a2 2 0 0 1-3.3.9L14 15h-4l-2.5 2.4a2 2 0 0 1-3.3-.9l-1-3.3A4 4 0 0 1 7 8Z"/><path d="M7 11v4m-2-2h4m7-1h.01M18 14h.01"/></svg>
              </span>
              <div>
                <h2>{{ isPreparingSingleGame ? "正在准备游戏" : "进入单角色游戏" }}</h2>
                <p v-if="isPreparingSingleGame">正在读取当前角色的本机 BIN 数据。</p>
                <p v-else-if="singleGamePreparationError === 'missing-bin'">本机没有这个角色的 BIN 数据，请先在账号页导入或下载 BIN。</p>
                <p v-else-if="singleGamePreparationError === 'storage-failed'">浏览器本地存储不可用，请检查本站点的存储权限后重试。</p>
                <p v-else-if="singleGamePreparationError">读取或转换 BIN 失败，请回到账号页检查角色数据。</p>
                <p v-else>准备本机角色数据后打开游戏窗口。</p>
              </div>
              <button type="button" :disabled="isPreparingSingleGame" @click="prepareCurrentSingleGame">
                {{ isPreparingSingleGame ? "正在准备…" : singleGamePreparationError ? "重试准备" : "进入游戏" }}
              </button>
            </section>

            <section
              v-if="selectedToken && activeTab === 'game' && gameMode === 'multi' && !multiGameLaunchId"
              class="multi-game-launch-setup"
            >
              <header class="multi-game-setup-header">
                <div>
                  <h2>批量进入游戏</h2>
                  <p>勾选需要同时打开的本机角色，每个窗口拥有独立的本地存储空间。</p>
                </div>
                <div class="multi-game-setup-actions">
                  <span class="multi-game-count">已选 {{ selectedMultiGameTokens.length }} / {{ tokenStore.gameTokens.length }}</span>
                  <button
                    type="button"
                    class="text-action-btn"
                    @click="multiGameSelectedIds = tokenStore.gameTokens.map((t) => t.id)"
                  >
                    全选
                  </button>
                  <button
                    type="button"
                    class="text-action-btn"
                    :disabled="!multiGameSelectedIds.length"
                    @click="multiGameSelectedIds = []"
                  >
                    清空
                  </button>
                </div>
              </header>
              <div class="multi-game-account-list">
                <label
                  v-for="token in tokenStore.gameTokens"
                  :key="token.id"
                  :class="{ 'is-checked': multiGameSelectedIds.includes(token.id) }"
                >
                  <input v-model="multiGameSelectedIds" type="checkbox" :value="token.id" />
                  <span class="multi-game-account-list__name">{{ token.name || "未命名角色" }}</span>
                  <small>{{ token.server || "未填写区服" }}</small>
                </label>
              </div>
              <p v-if="multiGamePreparationError" class="game-launch-error" role="alert">{{ multiGamePreparationError }}</p>
              <button
                type="button"
                class="primary-button"
                :disabled="isPreparingMultiGame || !multiGameSelectedIds.length"
                @click="prepareMultiGame"
              >
                {{ isPreparingMultiGame ? "正在准备…" : `启动所选游戏（${selectedMultiGameTokens.length}）` }}
              </button>
            </section>

            <GamePlayer
              v-if="singleGameReady && activeTab === 'game' && gameMode === 'player'"
              :key="`single-game:${selectedToken.id}`"
              :embedded="true"
              class="workspace-embedded-module"
            />
            <GameMultiPlayer
              v-if="multiGameLaunchId && activeTab === 'game' && gameMode === 'multi'"
              :key="`multi-game:${multiGameLaunchId}`"
              :embedded="true"
              :immersive="isImmersiveActive"
              @toggle-immersive="immersiveGameMode = !immersiveGameMode"
              class="workspace-embedded-module"
            />

            <KeepAlive v-if="!requiresLocalToken || selectedToken">
              <component
                :is="activeCachedModule"
                v-if="activeCachedModule"
                :key="activeCachedModuleKey"
                :embedded="true"
                class="workspace-embedded-module"
              />
            </KeepAlive>
          </div>
        </section>
      </main>

      <nav v-show="!isImmersiveActive" class="mobile-tabs" aria-label="工作区导航">
        <button
          v-for="tab in tabs"
          :key="tab.id"
          type="button"
          :aria-current="activeTab === tab.id ? 'page' : undefined"
          @click="setTab(tab.id)"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path v-if="tab.id === 'overview'" d="m3.5 10 8.5-7 8.5 7v10h-6v-6h-5v6h-6z" />
            <template v-else-if="tab.id === 'game'"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></template>
            <template v-else-if="tab.id === 'tasks'"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></template>
            <template v-else-if="tab.id === 'accounts'"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20v-1.5a6.5 6.5 0 0 1 13 0V20M17 5.5a3.5 3.5 0 0 1 0 6.8M18 14a5 5 0 0 1 3.5 4.5V20"/></template>
            <template v-else><path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/></template>
          </svg>
          <span>{{ tab.label }}</span>
        </button>
      </nav>
    </div>
  </n-config-provider>
</template>

<script setup>
import { darkTheme, useMessage } from "naive-ui";
import { computed, defineAsyncComponent, nextTick, onMounted, provide, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useTheme } from "@/composables/useTheme";
import { WORKSPACE_NAVIGATION_KEY } from "@/composables/useWorkspaceNavigation";
import useIndexedDB from "@/hooks/useIndexedDB";
import { useTokenStore } from "@/stores/tokenStore";
import { isNowInLegionWarTime } from "@/utils/clubBattleUtils";
import { DailyTaskRunner } from "@/utils/dailyTaskRunner";
import {
  prepareMultiGameLaunch,
  prepareSingleGameLaunch,
  readActiveMultiGameLaunch,
} from "@/utils/gameLauncher";
import ServerConsole from "@/views/ServerConsole.vue";
import TokenImport from "@/views/TokenImport/TokenImport.vue";

const GameFeatures = defineAsyncComponent(() => import("@/views/GameFeatures.vue"));
const GamePlayer = defineAsyncComponent(() => import("@/views/GamePlayer.vue"));
const GameMultiPlayer = defineAsyncComponent(() => import("@/views/GameMultiPlayer.vue"));
const BatchDailyTasks = defineAsyncComponent(() => import("@/views/BatchDailyTasks.vue"));
const PushingLevels = defineAsyncComponent(() => import("@/views/PushingLevels.vue"));
const LegionWar = defineAsyncComponent(() => import("@/views/LegionWar.vue"));

const WORKSPACE_STATE_STORAGE_KEY = "xyzw_workspace_nav_state";
const VALID_TABS = new Set(["overview", "game", "tasks", "accounts", "server"]);
const VALID_GAME_MODES = new Set(["features", "player", "multi", "legion"]);
const VALID_TASK_MODES = new Set(["batch", "push"]);

const route = useRoute();
const router = useRouter();
const message = useMessage();
const tokenStore = useTokenStore();
const { isDark, toggleTheme } = useTheme();

const tabs = [
  { id: "overview", label: "总览" },
  { id: "game", label: "游戏" },
  { id: "tasks", label: "任务" },
  { id: "accounts", label: "账号" },
  { id: "server", label: "托管" },
];

function readInitialWorkspaceState() {
  let saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(WORKSPACE_STATE_STORAGE_KEY) || "{}");
  } catch {}
  const qTab = typeof route.query.tab === "string" ? route.query.tab : saved.tab;
  const qGame = typeof route.query.game === "string" ? route.query.game : saved.gameMode;
  const qTask = typeof route.query.task === "string" ? route.query.task : saved.taskMode;
  return {
    tab: VALID_TABS.has(qTab) ? qTab : "overview",
    gameMode: VALID_GAME_MODES.has(qGame) ? qGame : "features",
    taskMode: VALID_TASK_MODES.has(qTask) ? qTask : "batch",
  };
}

const initialState = readInitialWorkspaceState();
const activeTab = ref(initialState.tab);
const gameMode = ref(initialState.gameMode);
const taskMode = ref(initialState.taskMode);
const immersiveGameMode = ref(false);

const { getArrayBuffer } = useIndexedDB();
const isPreparingSingleGame = ref(false);
const singleGamePreparedTokenId = ref("");
const singleGamePreparationError = ref("");
const multiGameSelectedIds = ref([]);
const multiGameLaunchId = ref("");
const isPreparingMultiGame = ref(false);
const multiGamePreparationError = ref("");
const gameLaunchEpoch = ref(0);

const quickDailyRunning = ref(false);
const quickDailyStep = ref("");
const hostedSummary = reactive({
  user: null,
  accountsCount: 0,
  enabledJobs: 0,
  latestRun: null,
});

const selectedToken = computed(() => tokenStore.selectedToken);
const overviewDailyPoint = computed(() => {
  const pt = tokenStore.selectedTokenRoleInfo?.role?.dailyTask?.dailyPoint ?? 0;
  return Math.min(100, Math.max(0, Number(pt) || 0));
});
const ringCircumference = 2 * Math.PI * 33;
const ringDashOffset = computed(
  () => ringCircumference * (1 - overviewDailyPoint.value / 100),
);
const connectionStatus = computed(() =>
  selectedToken.value
    ? tokenStore.getWebSocketStatus(selectedToken.value.id)
    : "disconnected",
);
const connectionLabel = computed(() => {
  const labels = {
    connected: "已连接",
    connecting: "连接中",
    disconnecting: "正在断开",
    error: "连接异常",
    disconnected: "点击连接",
  };
  return labels[connectionStatus.value] || "点击连接";
});
const connectionTone = computed(() =>
  connectionStatus.value === "connected"
    ? "connected"
    : connectionStatus.value === "error"
      ? "error"
      : "idle",
);
const activeTabLabel = computed(
  () => tabs.find((tab) => tab.id === activeTab.value)?.label || "工作区",
);
const requiresLocalToken = computed(
  () => activeTab.value === "game" || (activeTab.value === "tasks" && taskMode.value === "push"),
);
const legionWarAvailable = computed(() => isNowInLegionWarTime());
const activeCachedModule = computed(() => {
  if (activeTab.value === "game") {
    if (gameMode.value === "legion") return LegionWar;
    if (gameMode.value === "features") return GameFeatures;
  }
  if (activeTab.value === "tasks") {
    return taskMode.value === "push" ? PushingLevels : BatchDailyTasks;
  }
  return null;
});
const activeCachedModuleKey = computed(() =>
  activeTab.value === "game"
    ? `game:${gameMode.value}:${selectedToken.value?.id || "none"}`
    : `tasks:${taskMode.value}`,
);
const singleGameReady = computed(
  () => Boolean(selectedToken.value && singleGamePreparedTokenId.value === selectedToken.value.id),
);
const isFullBleedGameView = computed(
  () =>
    activeTab.value === "game" &&
    ((gameMode.value === "player" && singleGameReady.value) ||
      (gameMode.value === "multi" && Boolean(multiGameLaunchId.value))),
);
const isImmersiveActive = computed(
  () => isFullBleedGameView.value && immersiveGameMode.value,
);
const selectedMultiGameTokens = computed(() =>
  tokenStore.gameTokens.filter((token) => multiGameSelectedIds.value.includes(token.id)),
);

const workspaceNaiveTheme = computed(() => (isDark.value ? darkTheme : null));
const themeOverrides = computed(() => {
  if (isDark.value) {
    return {
      common: {
        primaryColor: "#f5f5f7",
        primaryColorHover: "#e5e5ea",
        primaryColorPressed: "#d1d1d6",
        primaryColorSuppl: "#479eff",
        borderRadius: "10px",
        textColor1: "#f5f5f7",
        textColor2: "#c7c7cc",
        textColor3: "#8e8e93",
        bodyColor: "#0c0c0e",
        cardColor: "#161618",
        modalColor: "#161618",
        popoverColor: "#1c1c1e",
        inputColor: "#222226",
        borderColor: "rgba(255, 255, 255, 0.09)",
      },
      Button: {
        textColorPrimary: "#111113",
        textColorHoverPrimary: "#111113",
        textColorPressedPrimary: "#111113",
        textColorFocusPrimary: "#111113",
      },
    };
  }
  return {
    common: {
      primaryColor: "#1d1d1f",
      primaryColorHover: "#333336",
      primaryColorPressed: "#000000",
      primaryColorSuppl: "#0071e3",
      borderRadius: "10px",
      textColor1: "#1d1d1f",
      textColor2: "#424245",
      textColor3: "#86868b",
      bodyColor: "#f5f5f7",
      cardColor: "#ffffff",
      modalColor: "#ffffff",
      popoverColor: "#ffffff",
      inputColor: "#ffffff",
      borderColor: "rgba(0, 0, 0, 0.08)",
    },
  };
});

function persistWorkspaceState() {
  try {
    sessionStorage.setItem(
      WORKSPACE_STATE_STORAGE_KEY,
      JSON.stringify({
        tab: activeTab.value,
        gameMode: gameMode.value,
        taskMode: taskMode.value,
      }),
    );
  } catch {}
  const nextQuery = { ...route.query, tab: activeTab.value };
  if (activeTab.value === "game") {
    nextQuery.game = gameMode.value;
    delete nextQuery.task;
  } else if (activeTab.value === "tasks") {
    nextQuery.task = taskMode.value;
    delete nextQuery.game;
  } else {
    delete nextQuery.game;
    delete nextQuery.task;
  }
  router.replace({ query: nextQuery }).catch(() => {});
}

watch([activeTab, gameMode, taskMode], () => {
  if (!isFullBleedGameView.value) {
    immersiveGameMode.value = false;
  }
  persistWorkspaceState();
});

async function refreshHostedSummary() {
  try {
    const meRes = await fetch("/api/server/auth/me", {
      credentials: "same-origin",
      headers: { "X-Requested-With": "XMLHttpRequest" },
    });
    if (!meRes.ok) {
      hostedSummary.user = null;
      return;
    }
    const meData = await meRes.json();
    hostedSummary.user = meData.user || null;
    const [accRes, jobsRes, runsRes] = await Promise.all([
      fetch("/api/server/accounts", {
        credentials: "same-origin",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      }),
      fetch("/api/server/jobs", {
        credentials: "same-origin",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      }),
      fetch("/api/server/runs?limit=1", {
        credentials: "same-origin",
        headers: { "X-Requested-With": "XMLHttpRequest" },
      }),
    ]);
    if (accRes.ok) {
      const a = await accRes.json();
      hostedSummary.accountsCount = Array.isArray(a.accounts) ? a.accounts.length : 0;
    }
    if (jobsRes.ok) {
      const j = await jobsRes.json();
      hostedSummary.enabledJobs = Array.isArray(j.jobs)
        ? j.jobs.filter((job) => job.enabled).length
        : 0;
    }
    if (runsRes.ok) {
      const r = await runsRes.json();
      hostedSummary.latestRun = Array.isArray(r.runs) && r.runs.length ? r.runs[0] : null;
    }
  } catch {
    // Silent fallback when backend is offline in pure frontend preview
  }
}

function hostedRunStatusLabel(status) {
  return (
    { queued: "排队中", running: "执行中", succeeded: "最近成功", failed: "最近失败" }[
      status
    ] || status
  );
}

function ensureSelectedTokenConnected() {
  const token = selectedToken.value;
  if (!token) return;
  const status = tokenStore.getWebSocketStatus(token.id);
  if (status !== "connected" && status !== "connecting") {
    tokenStore.createWebSocketConnection(token.id, token.token, token.wsUrl);
  }
}

async function runQuickDailyFromOverview() {
  const token = selectedToken.value;
  if (!token || quickDailyRunning.value) return;
  quickDailyRunning.value = true;
  quickDailyStep.value = "正在检查连接状态…";
  try {
    if (tokenStore.getWebSocketStatus(token.id) !== "connected") {
      tokenStore.createWebSocketConnection(token.id, token.token, token.wsUrl);
      const started = Date.now();
      while (
        tokenStore.getWebSocketStatus(token.id) !== "connected" &&
        Date.now() - started < 5000
      ) {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
    if (tokenStore.getWebSocketStatus(token.id) !== "connected") {
      throw new Error("角色连接超时，请检查 Token 后重试");
    }
    let savedSettings = {};
    try {
      savedSettings =
        JSON.parse(localStorage.getItem(`daily-settings:${token.id}`) || "null") || {};
    } catch {}
    const runnerSettings = {
      arenaFormation: 1,
      bossFormation: 1,
      bossTimes: 2,
      claimBottle: true,
      payRecruit: true,
      openBox: true,
      arenaEnable: true,
      claimHangUp: true,
      claimEmail: true,
      blackMarketPurchase: true,
      commandDelay: 500,
      taskDelay: 500,
      ...savedSettings,
    };
    const runner = new DailyTaskRunner(tokenStore, {
      commandDelay: runnerSettings.commandDelay,
      taskDelay: runnerSettings.taskDelay,
    });
    const result = await runner.run(
      token.id,
      {
        onLog: (item) => {
          quickDailyStep.value = item.message;
        },
        onProgress: (p) => {
          quickDailyStep.value = `日常进度已同步：${p}%`;
        },
      },
      runnerSettings,
    );
    if (result.incomplete) {
      message.warning(`本轮补差结束，仍有 ${result.incomplete} 项待继续`);
    } else {
      message.success("今日日常补差已完成！");
    }
  } catch (e) {
    message.error(e.message || "日常补差执行失败");
  } finally {
    quickDailyRunning.value = false;
    quickDailyStep.value = "";
  }
}

function handleConnectionPillClick() {
  if (!selectedToken.value) {
    setTab("accounts");
    return;
  }
  if (connectionStatus.value === "connected") {
    openGameFeature();
  } else {
    ensureSelectedTokenConnected();
  }
}

function setTab(tab) {
  if (!tabs.some((item) => item.id === tab)) return;
  if (activeTab.value !== tab && (activeTab.value === "game" || tab === "game")) {
    gameLaunchEpoch.value += 1;
  }
  activeTab.value = tab;
  if (tab === "game" && gameMode.value === "features") {
    ensureSelectedTokenConnected();
  } else if (tab === "overview") {
    void refreshHostedSummary();
  }
}

function setTaskMode(mode) {
  if (!VALID_TASK_MODES.has(mode)) return;
  taskMode.value = mode;
}

function setGameMode(mode) {
  if (!selectedToken.value) {
    setTab("accounts");
    return;
  }
  if (mode === "legion" && !legionWarAvailable.value) {
    message.info("实时盐场仅在活动开放时可用");
    return;
  }
  gameLaunchEpoch.value += 1;
  gameMode.value = mode;
  setTab("game");
  if (mode === "features") {
    ensureSelectedTokenConnected();
  } else if (mode === "player") {
    singleGamePreparationError.value = "";
    void prepareCurrentSingleGame();
  } else if (mode === "multi") {
    multiGameLaunchId.value = "";
    multiGamePreparationError.value = "";
    multiGameSelectedIds.value = selectedToken.value ? [selectedToken.value.id] : [];
  }
}

async function prepareCurrentSingleGame() {
  const token = selectedToken.value;
  if (!token || isPreparingSingleGame.value) return;
  if (singleGamePreparedTokenId.value === token.id) return;
  const tokenId = token.id;
  const launchEpoch = gameLaunchEpoch.value;
  isPreparingSingleGame.value = true;
  singleGamePreparationError.value = "";
  try {
    const result = await prepareSingleGameLaunch({
      token,
      getArrayBuffer,
      localStorage: window.localStorage,
    });
    if (
      gameLaunchEpoch.value !== launchEpoch ||
      tokenStore.selectedTokenId !== tokenId ||
      gameMode.value !== "player"
    ) return;
    if (result.success) singleGamePreparedTokenId.value = tokenId;
    else singleGamePreparationError.value = result.reason;
  } catch {
    if (gameLaunchEpoch.value === launchEpoch && tokenStore.selectedTokenId === tokenId) {
      singleGamePreparationError.value = "storage-failed";
    }
  } finally {
    isPreparingSingleGame.value = false;
  }
}

async function prepareMultiGame() {
  const selectedIds = [...multiGameSelectedIds.value];
  const tokens = selectedMultiGameTokens.value.filter((token) => selectedIds.includes(token.id));
  if (!tokens.length || isPreparingMultiGame.value) return;
  const launchEpoch = gameLaunchEpoch.value;
  isPreparingMultiGame.value = true;
  multiGamePreparationError.value = "";
  try {
    const { launch } = await prepareMultiGameLaunch({
      tokens,
      getArrayBuffer,
      localStorage: window.localStorage,
      sessionStorage: window.sessionStorage,
    });
    const selectionIsCurrent =
      selectedIds.length === multiGameSelectedIds.value.length &&
      selectedIds.every((id) => multiGameSelectedIds.value.includes(id));
    if (
      gameLaunchEpoch.value !== launchEpoch ||
      activeTab.value !== "game" ||
      gameMode.value !== "multi" ||
      !selectionIsCurrent
    ) return;
    if (!launch.sessions.length) {
      multiGamePreparationError.value = "所选角色均缺少可用的本机 BIN，请回账号页重新导入或下载 BIN。";
      return;
    }
    multiGameLaunchId.value = launch.id;
  } catch {
    multiGamePreparationError.value = "准备批量游戏失败，请检查浏览器本地存储后重试。";
  } finally {
    isPreparingMultiGame.value = false;
  }
}

function openPreparedMultiGame() {
  try {
    const launch = readActiveMultiGameLaunch(window.sessionStorage);
    if (launch?.sessions.length) {
      gameLaunchEpoch.value += 1;
      gameMode.value = "multi";
      multiGameLaunchId.value = launch.id;
      multiGamePreparationError.value = "";
      setTab("game");
      return;
    }
  } catch {
    // Show the account selector when no valid prepared launch is available.
  }
  setGameMode("multi");
}

function openGame(mode) {
  setGameMode(mode);
}

function openGameFeature() {
  openGame("features");
}

function openTask(mode) {
  if (mode === "push" && !selectedToken.value) {
    setTab("accounts");
    return;
  }
  taskMode.value = mode;
  setTab("tasks");
}

function resetGameViews(tokenId = "") {
  gameLaunchEpoch.value += 1;
  singleGamePreparedTokenId.value = "";
  singleGamePreparationError.value = "";
  multiGameLaunchId.value = "";
  multiGamePreparationError.value = "";
  multiGameSelectedIds.value = tokenId ? [tokenId] : [];
}

function selectAccount(event) {
  const tokenId = event.currentTarget.value;
  const previousId = tokenStore.selectedTokenId;
  if (!tokenId) {
    if (previousId) tokenStore.closeWebSocketConnection(previousId);
    tokenStore.selectedTokenId = "";
    resetGameViews();
    return;
  }
  if (!tokenStore.gameTokens.some((token) => token.id === tokenId)) return;
  tokenStore.selectToken(tokenId);
  resetGameViews(tokenId);
  if (activeTab.value === "game" && gameMode.value === "player") {
    void prepareCurrentSingleGame();
  } else if (activeTab.value === "game" && gameMode.value === "features") {
    ensureSelectedTokenConnected();
  }
}

async function workspaceNavigate(location) {
  const path = typeof location === "string" ? location : location?.path;
  const normalized = String(path || "").split(/[?#]/, 1)[0].toLowerCase();
  const routes = {
    "/tokens": () => setTab("accounts"),
    "/server": () => setTab("server"),
    "/admin/dashboard": () => openGame("features"),
    "/admin/game-features": () => openGame("features"),
    "/admin/daily-tasks": () => openGame("features"),
    "/admin/batch-daily-tasks": () => openTask("batch"),
    "/admin/pushinglevels": () => openTask("push"),
    "/admin/legion-war": () => setGameMode("legion"),
    "/game": () => openGame("player"),
    "/multi-game": () => openPreparedMultiGame(),
  };
  const action = routes[normalized];
  if (!action) {
    message.info("此页面暂未纳入统一工作区");
    return Promise.resolve();
  }
  action();
  const query = typeof location === "string"
    ? Object.fromEntries(new URLSearchParams(location.split("?")[1] || ""))
    : location?.query || {};
  if (normalized === "/admin/batch-daily-tasks" && query.batchPlanEditor) {
    await nextTick();
    return router.replace({ query: {
      ...route.query, tab: "tasks", task: "batch", batchPlanEditor: String(query.batchPlanEditor),
    } });
  }
  if (normalized === "/admin/game-features" && query.feature === "tenPalace") {
    await nextTick();
    return router.replace({ query: {
      ...route.query,
      tab: "game",
      game: "features",
      feature: "tenPalace",
      ...(query.planId ? { planId: String(query.planId) } : {}),
    } });
  }
  return Promise.resolve();
}

onMounted(() => {
  tokenStore.initTokenStore?.();
  if (activeTab.value === "game") {
    if (gameMode.value === "features") ensureSelectedTokenConnected();
    else if (gameMode.value === "player") void prepareCurrentSingleGame();
    else if (gameMode.value === "multi") openPreparedMultiGame();
  }
  void refreshHostedSummary();
});

provide(WORKSPACE_NAVIGATION_KEY, { navigate: workspaceNavigate });
</script>

<style scoped>
.hosted-page {
  --hosted-bg: #f5f5f7;
  --hosted-surface: #ffffff;
  --hosted-surface-subtle: #f0f0f3;
  --hosted-surface-hover: rgba(0, 0, 0, 0.035);
  --hosted-glass: rgba(245, 245, 247, 0.84);
  --hosted-ink: #1d1d1f;
  --hosted-ink-secondary: #424245;
  --hosted-muted: #86868b;
  --hosted-border: rgba(0, 0, 0, 0.075);
  --hosted-border-subtle: rgba(0, 0, 0, 0.05);
  --hosted-primary: #1d1d1f;
  --hosted-primary-ink: #ffffff;
  --hosted-primary-hover: #333336;
  --hosted-primary-soft: rgba(29, 29, 31, 0.07);
  --hosted-success: #2a7e4d;
  --hosted-success-solid: #30a46c;
  --hosted-danger: #c4314b;
  --hosted-shadow: 0 1px 2px rgba(0, 0, 0, 0.03), 0 4px 14px rgba(0, 0, 0, 0.025);
  --hosted-seg-bg: rgba(0, 0, 0, 0.055);
  --hosted-seg-thumb: #ffffff;

  --bg-primary: var(--hosted-surface);
  --bg-secondary: var(--hosted-bg);
  --bg-tertiary: var(--hosted-surface-subtle);
  --text-primary: var(--hosted-ink);
  --text-secondary: var(--hosted-muted);
  --border-light: var(--hosted-border);
  --primary-color: var(--hosted-primary);
  --success-color: var(--hosted-success);
  --warning-color: #9a5b13;
  --error-color: var(--hosted-danger);

  box-sizing: border-box;
  display: flex;
  width: 100%;
  height: 100vh;
  height: 100dvh;
  flex-direction: column;
  overflow: hidden;
  color: var(--hosted-ink);
  color-scheme: light;
  background: var(--hosted-bg);
  font-family:
    -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text",
    "PingFang SC", "Helvetica Neue", sans-serif;
  -webkit-font-smoothing: antialiased;
  font-size: 15px;
  line-height: 1.5;
  transition: background-color 0.22s ease, color 0.22s ease;
}

.hosted-page.workspace-shell--dark {
  --hosted-bg: #0c0c0e;
  --hosted-surface: #161618;
  --hosted-surface-subtle: #222226;
  --hosted-surface-hover: rgba(255, 255, 255, 0.05);
  --hosted-glass: rgba(18, 18, 20, 0.84);
  --hosted-ink: #f5f5f7;
  --hosted-ink-secondary: #c7c7cc;
  --hosted-muted: #8e8e93;
  --hosted-border: rgba(255, 255, 255, 0.09);
  --hosted-border-subtle: rgba(255, 255, 255, 0.06);
  --hosted-primary: #f5f5f7;
  --hosted-primary-ink: #111113;
  --hosted-primary-hover: #e5e5ea;
  --hosted-primary-soft: rgba(255, 255, 255, 0.1);
  --hosted-success: #4cc38a;
  --hosted-success-solid: #3fb97c;
  --hosted-danger: #f06a78;
  --hosted-shadow: 0 2px 10px rgba(0, 0, 0, 0.32);
  --hosted-seg-bg: rgba(255, 255, 255, 0.08);
  --hosted-seg-thumb: #323236;
  color-scheme: dark;
}

.hosted-page *,
.hosted-page *::before,
.hosted-page *::after {
  box-sizing: border-box;
}

/* Translucent Apple Frosted Glass Header */
.workspace-header {
  position: relative;
  z-index: 12;
  display: flex;
  min-height: 56px;
  flex: 0 0 auto;
  align-items: center;
  gap: 12px;
  padding: 6px max(20px, calc((100vw - 1200px) / 2));
  border-bottom: 0.5px solid var(--hosted-border);
  background: var(--hosted-glass);
  backdrop-filter: saturate(180%) blur(20px);
  -webkit-backdrop-filter: saturate(180%) blur(20px);
}

.workspace-brand {
  display: flex;
  min-width: 0;
  flex: 0 0 auto;
  align-items: center;
  gap: 8px;
  border: 0;
  padding: 0;
  background: transparent;
  color: var(--hosted-ink);
  cursor: pointer;
}

.brand-mark {
  display: grid;
  width: 32px;
  height: 32px;
  flex: 0 0 auto;
  place-items: center;
  border: 0.5px solid var(--hosted-border);
  border-radius: 9px;
  background: var(--hosted-surface);
}

.brand-mark img {
  width: 22px;
  height: 22px;
  object-fit: contain;
}

.brand-copy {
  display: grid;
  gap: 0;
  white-space: nowrap;
  text-align: left;
}

.brand-kicker {
  color: var(--hosted-muted);
  font-size: 10px;
  font-weight: 500;
}

.brand-copy strong {
  color: var(--hosted-ink);
  font-size: 13.5px;
  font-weight: 600;
  line-height: 1.2;
}

/* Compact Capsule Role Switcher */
.account-switcher {
  position: relative;
  display: inline-flex;
  min-width: 0;
  max-width: min(260px, 46vw);
  height: 34px;
  flex: 0 1 220px;
  align-items: center;
  gap: 7px;
  padding: 0 10px 0 11px;
  border: 0.5px solid var(--hosted-border-subtle);
  border-radius: 999px;
  background: var(--hosted-surface-subtle);
  transition: background-color 0.15s ease;
}

.account-switcher:hover {
  background: var(--hosted-surface);
}

.account-switcher__dot {
  width: 6px;
  height: 6px;
  flex: 0 0 auto;
  border-radius: 50%;
  background: var(--hosted-muted);
}

.account-switcher__dot--connected {
  background: var(--hosted-success-solid);
}

.account-switcher__dot--error {
  background: var(--hosted-danger);
}

.account-switcher select {
  width: 100%;
  min-width: 0;
  padding: 0 18px 0 0;
  border: 0;
  outline: 0;
  appearance: none;
  color: var(--hosted-ink);
  background: transparent;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  text-overflow: ellipsis;
}

.account-switcher__chevron {
  position: absolute;
  right: 9px;
  width: 13px;
  height: 13px;
  pointer-events: none;
  fill: none;
  stroke: var(--hosted-muted);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.desktop-tabs {
  display: flex;
  flex: 1 1 auto;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
}

.desktop-tabs button {
  min-height: 34px;
  padding: 0 13px;
  border: 0;
  border-radius: 999px;
  color: var(--hosted-muted);
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.desktop-tabs button:hover {
  color: var(--hosted-ink);
}

.desktop-tabs button[aria-current="page"] {
  color: var(--hosted-ink);
  background: var(--hosted-primary-soft);
  font-weight: 600;
}

.theme-toggle-btn {
  display: inline-flex;
  width: 34px;
  height: 34px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border: 0.5px solid var(--hosted-border-subtle);
  border-radius: 999px;
  background: var(--hosted-surface-subtle);
  color: var(--hosted-ink-secondary);
  cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease;
}

.theme-toggle-btn:hover {
  color: var(--hosted-ink);
  background: var(--hosted-surface);
}

.theme-toggle-btn svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

/* Main Stage */
.workspace-main {
  position: relative;
  width: min(1200px, 100%);
  min-height: 0;
  flex: 1 1 auto;
  align-self: center;
  overflow: hidden;
}

.workspace-shell--immersive .workspace-main {
  width: 100%;
  max-width: none;
}

.workspace-overview {
  width: 100%;
  height: 100%;
  min-height: 0;
  max-width: 820px;
  margin: 0 auto;
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  padding: 24px 24px 36px;
  overscroll-behavior: contain;
}

.overview-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.overview-heading h1,
.panel-heading h1 {
  margin: 0;
  color: var(--hosted-ink);
  font-size: clamp(24px, 2.6vw, 28px);
  font-weight: 600;
  line-height: 1.15;
  letter-spacing: -0.025em;
}

.overview-subtitle {
  margin: 4px 0 0;
  color: var(--hosted-muted);
  font-size: 13px;
}

.connection-pill {
  display: inline-flex;
  height: 30px;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 0.5px solid var(--hosted-border);
  border-radius: 999px;
  color: var(--hosted-muted);
  background: var(--hosted-surface);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.connection-pill > span {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--hosted-muted);
}

.connection-pill--connected > span {
  background: var(--hosted-success-solid);
}

.connection-pill--error {
  color: var(--hosted-danger);
}

.connection-pill--error > span {
  background: var(--hosted-danger);
}

/* Focal Activity Ring Hero Card */
.overview-hero-card {
  padding: 20px;
  border: 0.5px solid var(--hosted-border-subtle);
  border-radius: 22px;
  background: var(--hosted-surface);
  box-shadow: var(--hosted-shadow);
  margin-bottom: 16px;
}

.hero-ring-row {
  display: flex;
  align-items: center;
  gap: 20px;
}

.activity-ring {
  position: relative;
  width: 76px;
  height: 76px;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
}

.activity-ring svg {
  width: 100%;
  height: 100%;
  transform: rotate(-90deg);
}

.activity-ring__track {
  fill: none;
  stroke: var(--hosted-surface-subtle);
  stroke-width: 6;
}

.activity-ring__fill {
  fill: none;
  stroke: var(--hosted-ink);
  stroke-width: 6;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1), stroke 0.25s ease;
}

.activity-ring__fill.is-full {
  stroke: var(--hosted-success-solid);
}

.activity-ring__value {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-variant-numeric: tabular-nums;
}

.activity-ring__value strong {
  font-size: 19px;
  font-weight: 600;
  line-height: 1;
  color: var(--hosted-ink);
}

.activity-ring__value span {
  font-size: 10px;
  color: var(--hosted-muted);
  margin-top: 2px;
}

.hero-ring-body {
  flex: 1 1 auto;
  min-width: 0;
}

.hero-kicker {
  display: block;
  color: var(--hosted-muted);
  font-size: 11.5px;
  font-weight: 500;
}

.hero-headline {
  margin: 3px 0 12px;
  color: var(--hosted-ink);
  font-size: 16px;
  font-weight: 550;
  line-height: 1.3;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.hero-sub-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-top: 18px;
  padding-top: 14px;
  border-top: 0.5px solid var(--hosted-border);
}

.hero-metric {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  padding: 2px 12px;
  border: 0;
  background: transparent;
  text-align: left;
  cursor: pointer;
}

.hero-metric:first-child {
  padding-left: 0;
}

.hero-metric + .hero-metric {
  border-left: 0.5px solid var(--hosted-border);
}

.hero-metric__label {
  color: var(--hosted-muted);
  font-size: 11px;
}

.hero-metric__value {
  color: var(--hosted-ink);
  font-size: 14px;
  font-weight: 550;
  font-variant-numeric: tabular-nums;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* Monochrome 4-Tile Quick Actions */
.quick-actions {
  margin-bottom: 20px;
}

.quick-action-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}

.quick-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px 10px;
  border: 0.5px solid var(--hosted-border-subtle);
  border-radius: 16px;
  color: var(--hosted-ink);
  background: var(--hosted-surface);
  box-shadow: var(--hosted-shadow);
  cursor: pointer;
  text-align: center;
  transition: transform 0.15s ease, background-color 0.15s ease;
}

.quick-action:hover {
  transform: translateY(-1px);
}

.quick-action:active {
  transform: scale(0.97);
}

.quick-action__icon {
  display: grid;
  width: 36px;
  height: 36px;
  place-items: center;
  border-radius: 999px;
  color: var(--hosted-ink);
  background: var(--hosted-surface-subtle);
}

.quick-action__icon svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 1.8;
}

.quick-action__text {
  display: grid;
  gap: 1px;
}

.quick-action strong {
  color: var(--hosted-ink);
  font-size: 12.5px;
  font-weight: 550;
}

.quick-action small {
  color: var(--hosted-muted);
  font-size: 11px;
}

/* Apple Inset Grouped List */
.status-section {
  margin-bottom: 18px;
}

.section-caption {
  margin: 0 0 8px 10px;
  color: var(--hosted-muted);
  font-size: 11.5px;
  font-weight: 500;
}

.ios-group {
  background: var(--hosted-surface);
  border: 0.5px solid var(--hosted-border-subtle);
  border-radius: 16px;
  box-shadow: var(--hosted-shadow);
  overflow: hidden;
}

.ios-row {
  position: relative;
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12px;
  padding: 13px 14px;
  border: 0;
  background: transparent;
  color: var(--hosted-ink);
  text-align: left;
  cursor: pointer;
  transition: background-color 0.12s ease;
}

.ios-row:hover,
.ios-row:active {
  background: var(--hosted-surface-hover);
}

.ios-row + .ios-row::before {
  content: "";
  position: absolute;
  top: 0;
  left: 54px;
  right: 0;
  height: 0.5px;
  background: var(--hosted-border);
}

.ios-row__icon {
  display: grid;
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 8px;
  background: var(--hosted-surface-subtle);
  color: var(--hosted-ink-secondary);
}

.ios-row__icon svg {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.ios-row__body {
  flex: 1 1 auto;
  min-width: 0;
  display: grid;
  gap: 1px;
}

.ios-row__body strong {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--hosted-ink);
}

.ios-row__body small {
  font-size: 11.5px;
  color: var(--hosted-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ios-row__meta {
  font-size: 12px;
  color: var(--hosted-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.ios-row__meta.is-danger {
  color: var(--hosted-danger);
  font-weight: 500;
}

.ios-row__chevron {
  width: 15px;
  height: 15px;
  flex: 0 0 auto;
  fill: none;
  stroke: var(--hosted-muted);
  stroke-width: 2;
  stroke-linecap: round;
  opacity: 0.45;
}

.runtime-footnote {
  margin: 0 10px;
  color: var(--hosted-muted);
  font-size: 11.5px;
  line-height: 1.5;
}

.empty-account-card {
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 15px;
  padding: 20px;
  border: 0.5px solid var(--hosted-border-subtle);
  border-radius: 18px;
  background: var(--hosted-surface);
  box-shadow: var(--hosted-shadow);
}

.empty-account-card__mark {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border-radius: 12px;
  color: var(--hosted-ink);
  background: var(--hosted-surface-subtle);
}

.empty-account-card__mark svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
}

.empty-account-card h2 {
  margin: 0 0 4px;
  color: var(--hosted-ink);
  font-size: 15px;
  font-weight: 600;
}

.empty-account-card p {
  margin: 0;
  color: var(--hosted-muted);
  font-size: 12px;
  line-height: 1.5;
}

/* Buttons */
.primary-button,
.secondary-button {
  min-height: 34px;
  padding: 0 16px;
  border: 0.5px solid transparent;
  border-radius: 999px;
  cursor: pointer;
  font: inherit;
  font-size: 12.5px;
  font-weight: 550;
  white-space: nowrap;
  transition: opacity 0.15s ease, transform 0.12s ease;
}

.primary-button {
  color: var(--hosted-primary-ink);
  background: var(--hosted-primary);
}

.primary-button:hover:not(:disabled) {
  opacity: 0.88;
}

.primary-button:active:not(:disabled) {
  transform: scale(0.98);
}

.primary-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.secondary-button {
  color: var(--hosted-ink);
  background: var(--hosted-surface-subtle);
}

.secondary-button:hover:not(:disabled) {
  opacity: 0.8;
}

/* Panels & Apple Segmented Control */
.workspace-panel {
  display: flex;
  width: 100%;
  height: 100%;
  min-height: 0;
  flex-direction: column;
  padding: 14px 20px 18px;
  overflow: hidden;
}

.workspace-panel--immersive {
  padding: 0 !important;
}

.panel-header {
  display: flex;
  min-height: 40px;
  flex: 0 0 auto;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 12px;
}

.panel-heading h1 {
  font-size: 20px;
}

.module-tabs {
  display: inline-flex;
  max-width: 100%;
  align-items: center;
  gap: 2px;
  padding: 3px;
  overflow-x: auto;
  border-radius: 10px;
  background: var(--hosted-seg-bg);
  scrollbar-width: none;
}

.module-tabs::-webkit-scrollbar {
  display: none;
}

.module-tabs button {
  min-height: 30px;
  flex: 0 0 auto;
  padding: 0 13px;
  border: 0;
  border-radius: 8px;
  color: var(--hosted-muted);
  background: transparent;
  cursor: pointer;
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  transition: background-color 0.16s ease, color 0.16s ease, box-shadow 0.16s ease;
}

.module-tabs button[aria-pressed="true"] {
  color: var(--hosted-ink);
  background: var(--hosted-seg-thumb);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.workspace-module-host {
  position: relative;
  min-height: 0;
  flex: 1 1 auto;
  border: 0.5px solid var(--hosted-border-subtle);
  border-radius: 16px;
  background: var(--hosted-surface);
  box-shadow: var(--hosted-shadow);
}

.workspace-module-host--scroller {
  overflow-x: hidden;
  overflow-y: auto;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  touch-action: auto;
}

.workspace-module-host--bleed {
  overflow: hidden;
}

.workspace-module-host--immersive {
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.immersive-toggle-btn {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 25;
  min-height: 30px;
  padding: 0 12px;
  border: 0.5px solid rgba(255, 255, 255, 0.22);
  border-radius: 999px;
  background: rgba(20, 20, 22, 0.72);
  backdrop-filter: blur(12px);
  color: #ffffff;
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.workspace-module-host :deep(.workspace-embedded-module) {
  min-width: 0;
  min-height: 100%;
  height: auto;
}

.workspace-module-host--bleed :deep(.workspace-embedded-module) {
  height: 100%;
  min-height: 0;
}

.module-empty-state {
  display: grid;
  min-height: 250px;
  align-content: center;
  justify-items: center;
  gap: 9px;
  padding: 24px;
  text-align: center;
}

.module-empty-state__symbol {
  display: grid;
  width: 42px;
  height: 42px;
  place-items: center;
  border-radius: 999px;
  color: var(--hosted-ink);
  background: var(--hosted-surface-subtle);
  font-size: 22px;
}

.module-empty-state h2 {
  margin: 2px 0 0;
  color: var(--hosted-ink);
  font-size: 16px;
}

.module-empty-state p {
  margin: 0 0 4px;
  color: var(--hosted-muted);
  font-size: 12px;
}

.game-launch-state,
.multi-game-launch-setup {
  display: flex;
  min-height: 170px;
  flex: 0 0 auto;
  align-items: center;
  gap: 14px;
  margin: 14px;
  padding: 18px;
  border: 0.5px solid var(--hosted-border);
  border-radius: 16px;
  color: var(--hosted-ink);
  background: var(--hosted-surface);
}

.game-launch-state__mark {
  display: grid;
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  place-items: center;
  border-radius: 12px;
  background: var(--hosted-surface-subtle);
  color: var(--hosted-ink);
}

.game-launch-state__mark svg {
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
}

.game-launch-state h2,
.multi-game-launch-setup h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 600;
}

.game-launch-state p,
.multi-game-launch-setup p {
  margin: 4px 0 0;
  color: var(--hosted-muted);
  font-size: 12px;
  line-height: 1.5;
}

.game-launch-state button {
  min-height: 36px;
  flex: 0 0 auto;
  margin-left: auto;
  padding: 0 18px;
  border: 0;
  border-radius: 999px;
  color: var(--hosted-primary-ink);
  background: var(--hosted-primary);
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 550;
}

.game-launch-state button:disabled {
  opacity: 0.5;
  cursor: wait;
}

.multi-game-launch-setup {
  align-items: stretch;
  flex-direction: column;
}

.multi-game-setup-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}

.multi-game-setup-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.multi-game-count {
  color: var(--hosted-muted);
  font-size: 12px;
  font-weight: 500;
}

.text-action-btn {
  padding: 2px 6px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--hosted-ink);
  font: inherit;
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
}

.text-action-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.multi-game-account-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.multi-game-account-list label {
  display: flex;
  min-width: 0;
  min-height: 44px;
  align-items: center;
  gap: 9px;
  padding: 8px 12px;
  border: 0.5px solid var(--hosted-border);
  border-radius: 12px;
  background: var(--hosted-surface);
  cursor: pointer;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}

.multi-game-account-list label.is-checked {
  border-color: var(--hosted-ink);
  background: var(--hosted-primary-soft);
}

.multi-game-account-list input {
  width: 16px;
  height: 16px;
  accent-color: var(--hosted-primary);
}

.multi-game-account-list__name {
  min-width: 0;
  flex: 1 1 auto;
  overflow: hidden;
  color: var(--hosted-ink);
  font-size: 13px;
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.multi-game-account-list small {
  color: var(--hosted-muted);
  font-size: 11px;
  white-space: nowrap;
}

.multi-game-launch-setup > .primary-button {
  align-self: flex-start;
  min-height: 38px;
}

.game-launch-error {
  color: var(--hosted-danger) !important;
}

.mobile-tabs {
  display: none;
}

@media (max-width: 900px) {
  .workspace-header {
    gap: 10px;
    padding-right: 14px;
    padding-left: 14px;
  }
  .desktop-tabs button {
    padding: 0 10px;
  }
}

@media (max-width: 760px) {
  .workspace-header {
    min-height: 50px;
    gap: 8px;
    padding: 6px 14px;
  }
  .brand-copy {
    display: none;
  }
  .brand-mark {
    width: 30px;
    height: 30px;
    border-radius: 8px;
  }
  .brand-mark img {
    width: 20px;
    height: 20px;
  }
  .account-switcher {
    max-width: none;
    flex: 1 1 auto;
    height: 32px;
  }
  .desktop-tabs {
    display: none;
  }
  .theme-toggle-btn {
    width: 32px;
    height: 32px;
  }
  .workspace-main {
    width: 100%;
  }
  .workspace-overview {
    padding: 14px 16px 24px;
  }
  .overview-heading {
    margin-bottom: 14px;
  }
  .overview-hero-card {
    padding: 16px;
    border-radius: 20px;
  }
  .hero-ring-row {
    gap: 16px;
  }
  .activity-ring {
    width: 70px;
    height: 70px;
  }
  .hero-headline {
    font-size: 14.5px;
    margin-bottom: 10px;
  }
  .quick-action-grid {
    gap: 8px;
  }
  .quick-action {
    padding: 12px 6px;
    border-radius: 15px;
  }
  .quick-action small {
    display: none;
  }
  .workspace-panel {
    padding: 8px 12px 10px;
    gap: 8px;
  }
  .panel-header {
    min-height: 0;
    margin: 0;
  }
  .panel-heading {
    display: none;
  }
  .module-tabs {
    width: 100%;
    display: grid;
    grid-auto-flow: column;
    grid-auto-columns: minmax(0, 1fr);
  }
  .module-tabs button {
    min-height: 32px;
    padding: 0 8px;
    text-align: center;
  }
  .workspace-module-host {
    border-radius: 14px;
  }
  .empty-account-card {
    grid-template-columns: 36px minmax(0, 1fr);
    gap: 11px;
    padding: 15px;
  }
  .empty-account-card .primary-button,
  .empty-account-card .secondary-button {
    grid-column: 1 / -1;
    justify-self: stretch;
  }
  .game-launch-state {
    align-items: flex-start;
    flex-wrap: wrap;
    margin: 10px;
    padding: 15px;
  }
  .game-launch-state > div {
    flex: 1 1 calc(100% - 60px);
  }
  .game-launch-state button {
    width: 100%;
    margin-left: 0;
  }
  .multi-game-launch-setup {
    margin: 10px;
    padding: 14px;
  }
  .multi-game-account-list {
    grid-template-columns: minmax(0, 1fr);
  }
  .multi-game-launch-setup > .primary-button {
    align-self: stretch;
  }

  /* Translucent Frosted Glass iOS Bottom Tab Bar */
  .mobile-tabs {
    z-index: 50;
    display: grid;
    min-height: 54px;
    flex: 0 0 auto;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    align-items: stretch;
    padding: 5px 6px calc(5px + env(safe-area-inset-bottom));
    border-top: 0.5px solid var(--hosted-border);
    background: var(--hosted-glass);
    backdrop-filter: saturate(180%) blur(20px);
    -webkit-backdrop-filter: saturate(180%) blur(20px);
  }
  .mobile-tabs button {
    display: grid;
    min-width: 0;
    min-height: 44px;
    align-content: center;
    justify-items: center;
    gap: 2px;
    padding: 2px;
    border: 0;
    border-radius: 10px;
    color: var(--hosted-muted);
    background: transparent;
    cursor: pointer;
    font: inherit;
    font-size: 10.5px;
    font-weight: 500;
    transition: color 0.15s ease;
  }
  .mobile-tabs button[aria-current="page"] {
    color: var(--hosted-ink);
    font-weight: 600;
  }
  .mobile-tabs svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-linecap: round;
    stroke-linejoin: round;
    stroke-width: 1.8;
  }
}
</style>
