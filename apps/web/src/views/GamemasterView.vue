<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import type { GamemasterCommand, Side } from "@sda/shared";
import QRCode from "qrcode";
import Scoreboard from "../components/Scoreboard.vue";
import { minigameCatalog } from "../minigames/registry";
import { useGameStore } from "../stores/game";

const store = useGameStore();
const { snapshot, error, busy, currentSlot } = storeToRefs(store);
const password = ref("");
const loggedIn = ref(false);
const copied = ref("");
const alexInviteQr = ref("");
const alexInviteUrl = ref("");
const alexInviteExpiresAt = ref("");
const sequenceTitle = ref("Bildercollage");
const sequenceType = ref<"collage" | "intro" | "break" | "custom">("collage");
const newGameId = ref("");
const playableGames = computed(() => minigameCatalog.filter((game) => game.status === "playable"));
const alexParticipant = computed(() => snapshot.value?.participants.find((participant) => participant.side === "alex") ?? null);
const phaseLabel = computed(() => ({
  lobby: "Bereit", playing: "Läuft", paused: "Pausiert",
  between_games: "Abgeschlossen", finished: "Beendet",
}[snapshot.value?.session.phase ?? "lobby"]));

const joinGamemaster = () => store.joinShow({ role: "gamemaster" }).catch(() => undefined);
const login = async () => {
  const token = await store.login(password.value).catch(() => null);
  if (!token) return;
  loggedIn.value = true;
  password.value = "";
  await joinGamemaster();
};
const command = (value: GamemasterCommand) => store.gamemasterCommand(value).catch(() => undefined);
const award = (winner: Side) => command({ type: "AWARD_WINNER", winner });
const appendIndex = () => (snapshot.value?.session.plan.length ?? 1) - 1;
const addGame = () => {
  const minigameId = newGameId.value || playableGames.value[0]?.id;
  if (minigameId) void command({ type: "ADD_MINIGAME", afterIndex: appendIndex(), minigameId });
};
const addSequence = () => {
  if (!sequenceTitle.value.trim()) return;
  void command({ type: "ADD_SEQUENCE", afterIndex: appendIndex(), title: sequenceTitle.value.trim(), sequenceType: sequenceType.value });
};
const createAlexInvite = async () => {
  const invite = await store.createAlexInvite().catch(() => null);
  if (!invite) return;
  const url = new URL("/play", window.location.origin);
  url.searchParams.set("alex", invite.token);
  alexInviteUrl.value = url.toString();
  alexInviteExpiresAt.value = invite.expiresAt;
  alexInviteQr.value = await QRCode.toDataURL(alexInviteUrl.value, {
    width: 360, margin: 2, color: { dark: "#090b13", light: "#ffffff" },
  });
};
const copyAlexInvite = async () => {
  if (!alexInviteUrl.value) return;
  await navigator.clipboard.writeText(alexInviteUrl.value);
  copied.value = "alex";
  window.setTimeout(() => { copied.value = ""; }, 1500);
};
const copyPlayerLink = async () => {
  await navigator.clipboard.writeText(window.location.origin + "/play");
  copied.value = "play";
  window.setTimeout(() => { copied.value = ""; }, 1500);
};

onMounted(() => {
  loggedIn.value = Boolean(store.restoreGamemaster());
  if (loggedIn.value) void joinGamemaster();
  newGameId.value = playableGames.value[0]?.id ?? "";
});
watch(alexParticipant, (participant) => {
  if (!participant) return;
  alexInviteQr.value = "";
  alexInviteUrl.value = "";
  alexInviteExpiresAt.value = "";
});
</script>

<template>
  <main class="gamemaster-page">
    <header class="mobile-header gm-header">
      <div><span class="eyebrow">Regie</span><div class="mini-brand">Game <em>Master</em></div></div>
    </header>

    <section v-if="!loggedIn" class="join-panel gm-login">
      <span class="eyebrow">Geschützter Bereich</span>
      <h1>Bereit für die Show?</h1>
      <p>Das Passwort wird ausschließlich vom Spielserver geprüft.</p>
      <form class="stack-form" @submit.prevent="login">
        <label>Passwort<input v-model="password" type="password" autocomplete="current-password" required autofocus /></label>
        <button class="button primary full" type="submit" :disabled="busy">Regie öffnen</button>
      </form>
      <p v-if="error" class="error-message">{{ error }}</p>
    </section>

    <section v-else-if="!snapshot" class="join-panel gm-start">
      <span class="eyebrow">Zentrale Show</span>
      <h1>Regie wird verbunden …</h1>
      <p>Es gibt genau eine aktive Veranstaltung. Kein Raumcode ist nötig.</p>
      <p v-if="error" class="error-message">{{ error }}</p>
    </section>

    <template v-else>
      <section class="gm-overview panel">
        <div>
          <span class="eyebrow">Zentrale Show · {{ phaseLabel }}</span>
          <h1>{{ snapshot.session.title }}</h1>
          <div class="share-actions">
            <button type="button" @click="copyPlayerLink">{{ copied === "play" ? "Kopiert!" : "Spieler-Link" }}</button>
            <a href="/intro" target="_blank" rel="noopener">Intro-Demo</a>
            <button type="button" @click="command({ type: 'RESET_SHOW' })">Show zurücksetzen</button>
          </div>
        </div>
        <Scoreboard :scores="snapshot.session.scores" compact />
      </section>

      <p v-if="error" class="error-message panel-error">{{ error }}</p>

      <section class="panel alex-device-panel" :class="{ connected: alexParticipant }">
        <div class="alex-device-copy">
          <span class="eyebrow">Exklusiver Controller</span><h2>Alex-Handy</h2>
          <div class="alex-device-status"><i aria-hidden="true" /><strong>{{ alexParticipant ? "Alex verbunden" : "Noch nicht verbunden" }}</strong></div>
          <p v-if="alexParticipant">{{ alexParticipant.displayName || "Alex" }} ist das einzige aktive Alex-Gerät dieser Show.</p>
          <p v-else>Erzeuge einen einmaligen QR-Code und scanne ihn mit Alex’ Handy.</p>
          <div class="alex-device-actions">
            <button class="button primary" type="button" :disabled="busy" @click="createAlexInvite">{{ alexParticipant ? "Alex-Handy ersetzen" : "Alex-QR erstellen" }}</button>
            <button v-if="alexInviteUrl" class="button secondary" type="button" @click="copyAlexInvite">{{ copied === "alex" ? "Kopiert!" : "Link kopieren" }}</button>
          </div>
          <small v-if="alexInviteExpiresAt" class="invite-expiry">Gültig bis {{ new Date(alexInviteExpiresAt).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" }) }} Uhr</small>
        </div>
        <div v-if="alexInviteQr" class="alex-invite-qr"><img :src="alexInviteQr" alt="Einmaliger QR-Code für das Alex-Handy" /><span>Mit Alex’ Handy scannen</span></div>
        <div v-else class="alex-device-orb" aria-hidden="true"><strong>A</strong></div>
      </section>

      <div class="gm-grid">
        <section class="panel control-panel">
          <div class="panel-heading">
            <div><span class="eyebrow">Aktueller Baustein</span><h2>{{ currentSlot?.position }}. {{ currentSlot?.title }}</h2></div>
            <strong class="point-chip">{{ currentSlot?.points ? `${currentSlot.points} P` : "OHNE PUNKTE" }}</strong>
          </div>

          <label v-if="currentSlot?.kind === 'minigame'" class="select-label">Minispiel für diesen Platz
            <select :value="currentSlot.minigameId ?? ''" :disabled="Boolean(currentSlot.winner)" @change="command({ type: 'SELECT_GAME', slotIndex: snapshot.session.currentSlotIndex, minigameId: ($event.target as HTMLSelectElement).value })">
              <option v-for="game in playableGames" :key="game.id" :value="game.id">{{ game.title }}</option>
            </select>
          </label>
          <p v-else class="sequence-note">Show-Sequenz · {{ currentSlot?.sequenceType }} · keine Wertung</p>

          <div class="control-buttons">
            <button v-if="snapshot.session.phase !== 'playing'" class="button primary" type="button" @click="command({ type: 'START_GAME' })">Baustein starten</button>
            <button v-else class="button secondary" type="button" @click="command({ type: 'PAUSE_GAME' })">Pause</button>
            <button v-if="currentSlot?.kind === 'minigame'" class="button secondary" type="button" :disabled="snapshot.session.phase !== 'playing'" @click="command({ type: 'RESET_BUZZER' })">Buzzer freigeben</button>
            <button v-else class="button secondary" type="button" :disabled="snapshot.session.phase !== 'playing'" @click="command({ type: 'COMPLETE_SEQUENCE' })">Sequenz abschließen</button>
          </div>

          <template v-if="currentSlot?.kind === 'minigame'">
            <div class="buzzer-monitor" :class="{ live: snapshot.buzzer.open }"><span>{{ snapshot.buzzer.open ? "Buzzer offen" : "Buzzer gesperrt" }}</span><strong>{{ snapshot.buzzer.winner?.displayName ?? "Noch niemand" }}</strong></div>
            <div class="award-grid"><button type="button" @click="award('alex')"><small>Punkte an</small>Alex</button><button type="button" @click="award('audience')"><small>Punkte an</small>Alle</button></div>
          </template>
          <button v-if="snapshot.session.phase === 'between_games'" class="button primary full" type="button" @click="command({ type: 'NEXT_GAME' })">Nächster Baustein</button>
        </section>

        <section class="panel participant-panel">
          <div class="panel-heading"><div><span class="eyebrow">Verbunden</span><h2>Teilnehmer</h2></div><strong class="count-chip">{{ snapshot.participants.length }}</strong></div>
          <div v-if="snapshot.participants.length" class="participant-list">
            <article v-for="participant in snapshot.participants" :key="participant.participantId">
              <span class="participant-avatar">{{ participant.side === "alex" ? "A" : "G" }}</span>
              <div><strong>{{ participant.displayName || (participant.side === "alex" ? "Alex" : "Gast") }}</strong><small>{{ participant.side === "alex" ? "Team Alex" : "Team Gäste" }}</small></div>
              <button type="button" aria-label="Teilnehmer entfernen" @click="command({ type: 'REMOVE_PARTICIPANT', participantId: participant.participantId })">×</button>
            </article>
          </div>
          <p v-else class="empty-state">Noch keine Handys verbunden.</p>
        </section>

        <section class="panel flow-panel">
          <div class="panel-heading"><div><span class="eyebrow">Voraussicht</span><h2>Show-Ablauf</h2></div></div>
          <div class="flow-list">
            <article v-for="(element, index) in snapshot.session.plan" :key="element.id" :class="{ current: index === snapshot.session.currentSlotIndex, done: index < snapshot.session.currentSlotIndex }">
              <span class="flow-position">{{ index + 1 }}</span>
              <div class="flow-copy"><small>{{ element.kind === "minigame" ? "Minispiel" : "Sequenz" }}</small><strong>{{ element.title }}</strong></div>
              <span class="flow-points">{{ element.points ? `${element.points} P` : "0 P" }}</span>
              <div class="flow-actions">
                <button type="button" aria-label="Nach oben" :disabled="index <= snapshot.session.currentSlotIndex" @click="command({ type: 'MOVE_ELEMENT', fromIndex: index, toIndex: index - 1 })">↑</button>
                <button type="button" aria-label="Nach unten" :disabled="index < snapshot.session.currentSlotIndex || index === snapshot.session.plan.length - 1" @click="command({ type: 'MOVE_ELEMENT', fromIndex: index, toIndex: index + 1 })">↓</button>
                <button type="button" aria-label="Ablaufpunkt entfernen" :disabled="index < snapshot.session.currentSlotIndex" @click="command({ type: 'REMOVE_ELEMENT', slotIndex: index })">×</button>
              </div>
            </article>
          </div>
          <div class="flow-adders">
            <div><select v-model="newGameId"><option v-for="game in playableGames" :key="game.id" :value="game.id">{{ game.title }}</option></select><button class="button secondary" type="button" @click="addGame">+ Minispiel</button></div>
            <div><input v-model="sequenceTitle" maxlength="80" placeholder="Titel der Sequenz" /><select v-model="sequenceType"><option value="collage">Bildercollage</option><option value="intro">Intro</option><option value="break">Pause</option><option value="custom">Freie Sequenz</option></select><button class="button secondary" type="button" @click="addSequence">+ Sequenz</button></div>
          </div>
        </section>

        <section class="panel catalog-panel">
          <div class="panel-heading"><div><span class="eyebrow">Bibliothek</span><h2>Minigames</h2></div></div>
          <article v-for="game in minigameCatalog" :key="game.id"><div><strong>{{ game.title }}</strong><small>{{ game.kind }} · {{ game.description }}</small></div><span :class="{ ready: game.status === 'playable' }">{{ game.status === "playable" ? "Bereit" : "Geplant" }}</span></article>
        </section>
      </div>
    </template>
  </main>
</template>
