<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { storeToRefs } from "pinia";
import { useRoute, useRouter } from "vue-router";
import ConnectionPill from "../components/ConnectionPill.vue";
import { useGameStore } from "../stores/game";
import type { Side } from "@sda/shared";

const store = useGameStore();
const { snapshot, connected, error, busy, currentSlot } = storeToRefs(store);
const route = useRoute();
const router = useRouter();
const alexInviteToken = String(route.query.alex ?? "");
const isAlexInvite = computed(() => Boolean(alexInviteToken));
const displayName = ref("");
const side = ref<Side>(isAlexInvite.value ? "alex" : "audience");
const joined = ref(false);
const canBuzz = computed(() =>
  joined.value && connected.value && snapshot.value?.session.phase === "playing" && snapshot.value.buzzer.open);
const buzzerLabel = computed(() => {
  if (!connected.value) return "VERBINDEN …";
  if (snapshot.value?.buzzer.winner) return snapshot.value.buzzer.winner.displayName + " war schneller";
  if (snapshot.value?.session.phase === "paused") return "PAUSE";
  if (snapshot.value?.session.phase !== "playing") return "BEREIT";
  return snapshot.value.buzzer.open ? "BUZZ!" : "GESPERRT";
});

const join = async () => {
  const result = await store.joinShow({
    role: "player", side: side.value,
    ...(isAlexInvite.value ? { displayName: "Alex", alexInviteToken } : {}),
    ...(!isAlexInvite.value && displayName.value.trim() ? { displayName: displayName.value.trim() } : {}),
  }).catch(() => null);
  if (result) {
    joined.value = true;
    await router.replace({ query: isAlexInvite.value ? { alex: alexInviteToken } : {} });
  }
};

const buzz = async () => {
  if (!canBuzz.value) return;
  navigator.vibrate?.(80);
  await store.pressBuzzer().catch(() => undefined);
};

onMounted(() => store.connect());
</script>

<template>
  <main class="player-page">
    <header class="mobile-header">
      <div class="mini-brand">Schlag den <em>Alex</em></div>
      <ConnectionPill :connected="connected" />
    </header>

    <section v-if="!joined" class="join-panel player-join">
      <span class="eyebrow">{{ isAlexInvite ? "Exklusiver Controller" : "Controller verbinden" }}</span>
      <h1>{{ isAlexInvite ? "Alex-Handy verbinden" : "Für die Gäste spielen" }}</h1>
      <p v-if="isAlexInvite">Dieser Einmal-Link registriert dieses Gerät als Alex-Controller.</p>
      <form class="stack-form" @submit.prevent="join">
        <label v-if="!isAlexInvite">Name <span>(optional)</span><input v-model="displayName" maxlength="32" placeholder="Dein Name" /></label>
        <button class="button primary full" type="submit" :disabled="busy">
          {{ isAlexInvite ? "Als Alex verbinden" : "Als Gast beitreten" }}
        </button>
      </form>
      <p v-if="error" class="error-message">{{ error }}</p>
    </section>

    <template v-else-if="snapshot">
      <section class="player-status">
        <span class="eyebrow">Baustein {{ currentSlot?.position }} · {{ currentSlot?.points ? `${currentSlot.points} Punkte` : "ohne Wertung" }}</span>
        <h1>{{ side === "alex" ? "Alex" : (displayName || "Team Gäste") }}</h1>
        <p>Du spielst für {{ side === "alex" ? "Alex" : "die Gäste" }}.</p>
      </section>

      <button
        class="mega-buzzer"
        :class="{ armed: canBuzz, won: snapshot.buzzer.winner?.side === side }"
        type="button"
        :disabled="!canBuzz || busy"
        @click="buzz"
      >
        <span>{{ buzzerLabel }}</span>
        <small>{{ canBuzz ? "Jetzt drücken" : "Warte auf den Game Master" }}</small>
      </button>

      <p v-if="error" class="error-message centered">{{ error }}</p>
      <footer class="player-score">
        <span>Alex <strong>{{ snapshot.session.scores.alex }}</strong></span>
        <i>:</i>
        <span><strong>{{ snapshot.session.scores.audience }}</strong> Alle</span>
      </footer>
    </template>
  </main>
</template>
