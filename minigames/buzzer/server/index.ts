import type { MinigameModule } from "@sda/shared";

const buzzerModule: MinigameModule = {
  createInitialState: () => ({ rounds: 0 }),
  validateAction: (action) => action.type === "BUZZ",
  reduce: (state, action) => action.type === "BUZZ"
    ? { ...state, rounds: Number(state.rounds ?? 0) + 1 }
    : state,
  projectState: (state) => state,
};

export default buzzerModule;
