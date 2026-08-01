import { z } from "zod";
export const CategorySchema = z.object({
  title: z.string().min(1), acceptedAnswers: z.array(z.string().min(1)).min(1),
});
