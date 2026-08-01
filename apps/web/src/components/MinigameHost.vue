<script setup lang="ts">
import { shallowRef, watch } from "vue";
import type { Component } from "vue";
import type { SessionSnapshot } from "@sda/shared";
import { loadMinigameView } from "../minigames/registry";

const props = defineProps<{
  minigameId: string;
  role: "display" | "player" | "gamemaster";
  snapshot: SessionSnapshot;
}>();
const activeView = shallowRef<Component | null>(null);

watch(
  () => [props.minigameId, props.role] as const,
  async ([id, role]) => { activeView.value = await loadMinigameView(id, role); },
  { immediate: true },
);
</script>

<template>
  <component :is="activeView" v-if="activeView" :snapshot="snapshot" />
  <div v-else class="minigame-stage muted-stage">
    Dieses Spiel nutzt die allgemeine Spielanzeige.
  </div>
</template>
