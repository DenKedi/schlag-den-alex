<script setup lang="ts">
import { ref } from "vue";
import { useRoute } from "vue-router";
import TitleIntro from "../components/TitleIntro.vue";

interface TitleIntroHandle {
  start(): Promise<void>;
  skip(): void;
}

const route = useRoute();
const intro = ref<TitleIntroHandle | null>(null);
const started = ref(false);
const completed = ref(false);
const gameTitle = ref(String(route.query.game || "Der Buzzer"));

const start = async () => {
  started.value = true;
  completed.value = false;
  await intro.value?.start();
};
const finish = () => {
  completed.value = true;
};
</script>

<template>
  <main class="intro-demo-page">
    <TitleIntro
      ref="intro"
      :game-title="gameTitle"
      @complete="finish"
    />

    <section v-if="!started || completed" class="demo-controls">
      <span>Frontend Demo · 6,76 Sekunden</span>
      <h1>{{ completed ? "Noch einmal?" : "Bereit für die Show?" }}</h1>
      <label>
        Nächstes Minigame
        <input v-model="gameTitle" maxlength="60" />
      </label>
      <button type="button" @click="start">
        {{ completed ? "Intro wiederholen" : "Intro mit Ton starten" }}
      </button>
    </section>

    <button v-if="started && !completed" class="skip-intro" type="button" @click="intro?.skip()">
      Überspringen
    </button>
  </main>
</template>

<style scoped>
.intro-demo-page {
  position: fixed;
  inset: 0;
  min-width: 320px;
  min-height: 100dvh;
  overflow: hidden;
  background: #03050c;
}
.intro-demo-page > :deep(.title-intro) { width: 100%; height: 100%; min-height: 100dvh; }
.demo-controls {
  position: absolute;
  z-index: 20;
  left: 50%;
  bottom: clamp(1.2rem, 6vh, 4rem);
  width: min(92vw, 520px);
  transform: translateX(-50%);
  padding: 1.2rem;
  border: 1px solid rgba(255,255,255,.18);
  border-radius: 22px;
  text-align: center;
  color: white;
  background: rgba(8,11,19,.8);
  box-shadow: 0 24px 80px rgba(0,0,0,.55);
  backdrop-filter: blur(18px);
}
.demo-controls span {
  color: #ffd21f;
  font-size: .7rem;
  font-weight: 900;
  letter-spacing: .15em;
  text-transform: uppercase;
}
.demo-controls h1 {
  margin: .45rem 0 1rem;
  font: 900 clamp(2.3rem, 8vw, 4.6rem)/.85 Impact, sans-serif;
  text-transform: uppercase;
}
.demo-controls label { display: grid; gap: .35rem; text-align: left; color: #aeb5c8; font-size: .78rem; font-weight: 800; }
.demo-controls input {
  width: 100%;
  border: 1px solid rgba(255,255,255,.18);
  border-radius: 12px;
  padding: .8rem;
  color: white;
  background: rgba(255,255,255,.08);
}
.demo-controls button {
  width: 100%;
  margin-top: .75rem;
  border: 0;
  border-radius: 12px;
  padding: .85rem;
  color: #111;
  background: linear-gradient(120deg, #ffd21f, #ff7a24);
  font-weight: 950;
  text-transform: uppercase;
}
.skip-intro {
  position: absolute;
  z-index: 20;
  right: 1rem;
  bottom: 1rem;
  border: 1px solid rgba(255,255,255,.18);
  border-radius: 999px;
  padding: .55rem .85rem;
  color: #fff;
  background: rgba(8,11,19,.55);
}
</style>
