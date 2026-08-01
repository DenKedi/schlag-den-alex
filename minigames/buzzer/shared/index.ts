import { z } from "zod";

export const BuzzerActionSchema = z.object({ type: z.literal("BUZZ") });
export type BuzzerAction = z.infer<typeof BuzzerActionSchema>;
