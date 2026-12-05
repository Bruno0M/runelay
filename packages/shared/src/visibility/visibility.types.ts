import type { z } from "zod";
import type { visibilitySchema } from "./visibility.schema";

export type Visibility = z.infer<typeof visibilitySchema>;
