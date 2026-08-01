import type { MinigameModule } from "@sda/shared";

export const plannedModule: MinigameModule = {
  createInitialState: () => ({}),
  validateAction: () => false,
  reduce: (state) => state,
  projectState: (state) => state,
};
