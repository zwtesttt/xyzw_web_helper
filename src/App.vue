<template>
  <n-config-provider :theme="naiveTheme" :theme-overrides="naiveThemeOverrides">
    <n-message-provider>
      <n-loading-bar-provider>
        <n-notification-provider>
          <n-dialog-provider>
            <div id="app">
              <router-view />
            </div>
          </n-dialog-provider>
        </n-notification-provider>
      </n-loading-bar-provider>
    </n-message-provider>
  </n-config-provider>
</template>

<script setup>
import { darkTheme } from "naive-ui";
import { computed, onMounted, onUnmounted } from "vue";
import { useTheme } from "@/composables/useTheme";

const { isDark, initTheme, setupSystemThemeListener, updateReactiveState } =
  useTheme();

const naiveTheme = computed(() => (isDark.value ? darkTheme : null));

const naiveThemeOverrides = computed(() => {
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
        borderColor: "rgba(255, 255, 255, 0.1)",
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
      borderColor: "rgba(0, 0, 0, 0.09)",
    },
  };
});

const handleThemeChange = () => {
  updateReactiveState();
  setTimeout(() => {
    updateReactiveState();
  }, 50);
};

onMounted(() => {
  initTheme();
  setupSystemThemeListener();
  window.addEventListener("theme-change", handleThemeChange);
  updateReactiveState();
});

onUnmounted(() => {
  window.removeEventListener("theme-change", handleThemeChange);
});
</script>

<style>
:root {
  --app-background: #f5f5f7;
  --text-color: #1d1d1f;
  --text-secondary: #424245;
  --text-tertiary: #86868b;
  --bg-color: #ffffff;
  --border-color: rgba(0, 0, 0, 0.08);
  color-scheme: light;
}

html.dark,
html[data-theme="dark"],
.dark {
  --app-background: #0c0c0e;
  --text-color: #f5f5f7;
  --text-secondary: #c7c7cc;
  --text-tertiary: #8e8e93;
  --bg-color: #161618;
  --border-color: rgba(255, 255, 255, 0.09);
  color-scheme: dark;
}

#app {
  min-height: 100vh;
  background: var(--app-background);
  color: var(--text-color);
  transition:
    background-color 0.24s ease,
    color 0.24s ease;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html,
body {
  height: 100%;
  font-family:
    -apple-system,
    BlinkMacSystemFont,
    "SF Pro Display",
    "SF Pro Text",
    "PingFang SC",
    "Hiragino Sans GB",
    "Microsoft YaHei",
    "Helvetica Neue",
    sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  background: var(--app-background);
  color: var(--text-color);
  transition:
    background-color 0.24s ease,
    color 0.24s ease;
}

::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}

::-webkit-scrollbar-track {
  background: transparent;
}

::-webkit-scrollbar-thumb {
  background: rgba(142, 142, 147, 0.32);
  border-radius: 999px;
}

::-webkit-scrollbar-thumb:hover {
  background: rgba(142, 142, 147, 0.52);
}
</style>
