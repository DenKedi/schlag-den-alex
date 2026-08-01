import { z } from "zod";
export const PhysicalRulesSchema = z.object({
  instructions: z.array(z.string().min(1)), durationSeconds: z.number().int().positive().optional(),
  materials: z.array(z.string().min(1)).default([]),
});
