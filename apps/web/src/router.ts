import { createRouter, createWebHistory } from "vue-router";
import DisplayView from "./views/DisplayView.vue";
import PlayerView from "./views/PlayerView.vue";
import GamemasterView from "./views/GamemasterView.vue";

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: "/", name: "display", component: DisplayView },
    { path: "/play", name: "play", component: PlayerView },
    { path: "/gamemaster", name: "gamemaster", component: GamemasterView },
    { path: "/intro", name: "intro-demo", component: () => import("./views/IntroDemoView.vue") },
    { path: "/:pathMatch(.*)*", redirect: "/" },
  ],
});
