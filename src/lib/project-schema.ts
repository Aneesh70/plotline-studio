import * as z from "zod";

const wholeNumber = (label: string) =>
  z.preprocess(
    (v) => (typeof v === "string" ? v.replace(/[,\s]/g, "") : v),
    z.coerce.number({ error: `Enter ${label} as a number.` }),
  );

export const ProjectSchema = z.object({
  name: z.string().trim().min(1, { error: "Give the project a short name." }).max(60, { error: "Keep the name under 60 characters." }),
  project_type_id: z.uuid({ error: "Choose a project type." }),
  plot_size_id: z.uuid({ error: "Choose a plot size." }),
  city: z.string().trim().min(2, { error: "Enter your city." }).max(60),
  pincode: z
    .string()
    .trim()
    .regex(/^([0-9]{6})?$/, { error: "A pincode has 6 digits." })
    .transform((v) => v || null),
  floors: wholeNumber("floors").pipe(z.number().int({ error: "Floors must be a whole number." }).min(1, { error: "At least 1 floor." }).max(10, { error: "At most 10 floors." })),
  budget: wholeNumber("your budget").pipe(z.number().int({ error: "Enter a whole number of rupees." }).min(100000, { error: "Budget should be at least Rs 1,00,000." }).max(10_000_000_000, { error: "That budget is too large." })),
});

export const MAX_PROJECTS = 10;

export type ProjectFormState =
  | { errors?: Record<string, string[] | undefined>; message?: string; values?: Record<string, string> }
  | undefined;
