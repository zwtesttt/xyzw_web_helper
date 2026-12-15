<template>
  <div class="game-player" :class="{ 'game-player--embedded': props.embedded }">
    <button class="back-btn" @click="goBack">← 返回</button>

    <div class="iframe-wrapper">
      <iframe :src="gameSrc" class="game-iframe" allow="fullscreen; autoplay" />
      <GameTargetPanel :account="account" />
    </div>
  </div>
</template>

<script setup>
import { useRouter } from "vue-router";
import GameTargetPanel from "@/components/GameTargetPanel.vue";
import { useWorkspaceNavigation } from "@/composables/useWorkspaceNavigation";

const props = defineProps({ embedded: Boolean });
const router = useRouter();
const workspaceNavigation = useWorkspaceNavigation(router);
const account = localStorage.getItem("current_bin_id") || "";
const gameSrc = `${import.meta.env.BASE_URL}game/index.html`;

function goBack() {
  workspaceNavigation.push("/admin/dashboard");
}
</script>

<style scoped>
.game-player {
  position: fixed;
  inset: 0;
  z-index: 1;
  background: #000;
}

.iframe-wrapper {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
}

.game-iframe {
  width: 100%;
  height: 100%;
  border: none;
  display: block;
}

.back-btn {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 200;
  background: rgba(0, 0, 0, 0.5);
  color: #fff;
  border: none;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: background 0.2s;
}

.game-player--embedded {
  position: absolute;
  inset: 0;
  z-index: 2;
}

.back-btn:hover {
  background: rgba(0, 0, 0, 0.7);
}

.back-btn:active {
  background: rgba(0, 0, 0, 0.8);
}
</style>
