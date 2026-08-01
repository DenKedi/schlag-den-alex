import { z } from "zod";
export const QuestionSchema = z.object({
  prompt: z.string().min(1), answer: z.string().min(1), explanation: z.string().optional(),
});
