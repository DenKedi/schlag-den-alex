<script setup lang="ts">
import type { Scoreboard } from "@sda/shared";
defineProps<{ scores: Scoreboard; compact?: boolean }>();
</script>

<template>
  <section class="scoreboard" :class="{ compact }" aria-label="Punktestand">
    <div class="score-side alex-side">
      <span class="score-name">Alex</span>
      <strong>{{ scores.alex }}</strong>
    </div>
    <div class="versus">VS</div>
    <div class="score-side audience-side">
      <span class="score-name">Alle</span>
      <strong>{{ scores.audience }}</strong>
    </div>
  </section>
</template>
