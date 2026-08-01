<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import MinigameHost from "../components/MinigameHost.vue";
import Scoreboard from "../components/Scoreboard.vue";
import { useGameStore } from "../stores/game";
import { minigameCatalog } from "../minigames/registry";

const store = useGameStore();
const TitleIntro = defineAsyncComponent(() => import("../components/TitleIntro.vue"));
const { snapshot, error, currentSlot } = storeToRefs(store);
const introVisible = ref(false);
const intro = ref<{ start(): Promise<void> } | null>(null);
const currentManifest = computed(() => minigameCatalog.find((game) => game.id === currentSlot.value?.minigameId));
const nextSlot = computed(() => snapshot.value ? snapshot.value.session.plan[snapshot.value.session.currentSlotIndex + 1] ?? null : null);
const phaseLabel = computed(() => ({
  lobby: "Gleich geht’s los", playing: "Läuft", paused: "Kurze Pause",
  between_games: "Abgeschlossen", finished: "Finale",
}[snapshot.value?.session.phase ?? "lobby"]));

watch(
  () => snapshot.value?.session.currentSlotIndex,
  async (nextIndex, previousIndex) => {
    if (nextIndex === undefined || previousIndex === undefined || nextIndex === previousIndex || snapshot.value?.session.phase === "finished") return;
    introVisible.value = true;
    await nextTick();
    await intro.value?.start();
  },
);

onMounted(() => { void store.joinShow({ role: "display" }).catch(() => undefined); });
</script>

<template>
  <main class="display-page">
    <div v-if="introVisible" class="display-intro-overlay">
      <TitleIntro ref="intro" :game-title="currentSlot?.title ?? 'Nächster Baustein'" @complete="introVisible = false" />
    </div>
    <section v-if="!snapshot || snapshot.session.phase === 'lobby'" class="show-waiting-stage">
      <div class="waiting-glow" aria-hidden="true" />
      <span class="eyebrow">Live aus dem Garten</span>
      <h1>Die Show beginnt<br /><em>in Kürze</em></h1>
      <p v-if="!snapshot">Verbindung zur Regie wird aufgebaut …</p>
      <p v-else>Alles ist vorbereitet. Gleich geht es los.</p>
      <div class="waiting-orbit" aria-hidden="true"><span>A</span></div>
      <p v-if="error" class="error-message">{{ error }}</p>
    </section>

    <template v-else>
      <section class="display-hero">
        <div class="game-intro">
          <span class="eyebrow">Baustein {{ currentSlot?.position }} · {{ currentSlot?.points ? `${currentSlot.points} Punkte` : "ohne Wertung" }}</span>
          <h1>{{ currentSlot?.title }}</h1>
          <p>{{ currentSlot?.kind === "minigame" ? currentManifest?.description : "Show-Sequenz" }}</p>
          <span class="phase-badge">{{ phaseLabel }}</span>
        </div>
        <Scoreboard :scores="snapshot.session.scores" />
      </section>

      <section class="display-grid display-grid-single">
        <div class="stage-card">
          <MinigameHost v-if="currentSlot?.kind === 'minigame' && currentSlot.minigameId" :minigame-id="currentSlot.minigameId" role="display" :snapshot="snapshot" />
          <div v-else class="sequence-stage"><span class="eyebrow">Show-Sequenz</span><strong>{{ currentSlot?.title }}</strong><small>Keine Punkte</small></div>
        </div>
      </section>

      <footer class="display-footer"><span>Als Nächstes</span><strong>{{ nextSlot?.title ?? (snapshot.session.phase === "finished" ? "Siegerehrung" : "Noch geheim") }}</strong></footer>
      <div v-if="snapshot.session.overallWinner" class="winner-overlay"><span class="eyebrow">Das Duell ist entschieden</span><strong>{{ snapshot.session.overallWinner === "alex" ? "Alex gewinnt!" : "Die Gäste gewinnen!" }}</strong></div>
    </template>
  </main>
</template>
