import { defineComponent, h, type PropType } from "vue";
import type { SessionSnapshot } from "@sda/shared";

const BuzzerStage = defineComponent({
  name: "BuzzerStage",
  props: { snapshot: { type: Object as PropType<SessionSnapshot>, required: true } },
  setup(props) {
    return () => h("section", { class: "minigame-stage", "aria-live": "polite" }, [
      h("span", { class: "eyebrow" }, props.snapshot.buzzer.open ? "Buzzer ist frei" : "Buzzer gesperrt"),
      h("strong", { class: "buzzer-result" },
        props.snapshot.buzzer.winner?.displayName
          ? props.snapshot.buzzer.winner.displayName + " war zuerst!"
          : props.snapshot.session.phase === "playing" ? "JETZT!" : "Bereit machen …"),
    ]);
  },
});

export default { display: BuzzerStage };
