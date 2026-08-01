import { z } from "zod";
export const GeoLocationSchema = z.object({
  label: z.string().min(1), latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180), heading: z.number().min(0).max(360).default(0),
  pitch: z.number().min(-90).max(90).default(0), answerRadiusKm: z.number().positive().default(50),
});
