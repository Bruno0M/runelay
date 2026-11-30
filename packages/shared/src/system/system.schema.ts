import { z } from "zod";

export const activateLicenseSchema = z.object({
  key: z.string().trim().min(1).max(4000),
});
