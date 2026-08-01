<script setup lang="ts">
defineProps<{ connected: boolean }>();
</script>

<template>
  <span class="connection-pill" :class="{ online: connected }">
    <i aria-hidden="true" />{{ connected ? "Live" : "Offline" }}
  </span>
</template>
