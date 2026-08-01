import { z } from "zod";
export const LanguageClipSchema = z.object({
  language: z.string().min(1), audioAsset: z.string().min(1),
  acceptedAnswers: z.array(z.string().min(1)).min(1), attribution: z.string().optional(),
});
