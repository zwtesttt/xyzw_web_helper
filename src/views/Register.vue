<script setup>
import { useRouter } from "vue-router";

const router = useRouter();
router.replace("/server?mode=invite");
</script>

<template>
  <p>正在前往邀请注册…</p>
</template>
