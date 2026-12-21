import { z } from "zod";

export const INTENT_VALUES = ["idea", "reminder", "note", "chart", "spec"];
export const DOMAIN_VALUES = ["work", "personal"];
export const ENERGY_VALUES = ["low", "medium", "high"];

export const MicroTaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1),
  duration_min: z.union([z.literal(15), z.literal(30)]),
  energy: z.enum(ENERGY_VALUES),
  hp_tier: z.enum(ENERGY_VALUES).optional().default("low"),
  xp: z.number().int().positive().optional().default(25),
  done: z.boolean().default(false),
});

export const ChartDataPointSchema = z
  .object({
    label: z.string(),
    value: z.number(),
    secondary: z.number().optional(),
  })
  .passthrough();

export const MermaidOrChartDataSchema = z
  .object({
    type: z.enum(["bar", "line", "pie", "mermaid", "table"]).nullable(),
    title: z.string().optional(),
    x_label: z.string().optional(),
    y_label: z.string().optional(),
    data: z.array(ChartDataPointSchema).optional(),
    columns: z.array(z.string()).optional(),
    rows: z.array(z.array(z.union([z.string(), z.number()]))).optional(),
    mermaid: z.string().optional(),
  })
  .nullable()
  .optional()
  .transform((val) => val ?? null);

export const ThoughtRouteSchema = z.object({
  intent: z.enum(INTENT_VALUES),
  domain: z.enum(DOMAIN_VALUES).default("personal"),
  project_name: z.string().min(1).max(80).default("General Inbox"),
  title: z.string().min(1).max(120),
  project_tag: z.string().min(1).max(50),
  summary: z.string().min(1),
  action_items: z.array(z.string()).default([]),
  micro_tasks: z.array(MicroTaskSchema).default([]),
  related_tags: z.array(z.string()).default([]),
  due_date: z.string().nullable().default(null),
  mermaid_or_chart_data: MermaidOrChartDataSchema,
  confidence: z.number().min(0).max(1),
});

export const UserProfileSchema = z
  .object({
    primary_role: z.string().optional(),
    personal_focus: z.string().optional(),
    peak_energy_window: z.string().optional(),
    default_sprint_min: z.union([z.literal(15), z.literal(30)]).optional(),
    focus_blocker: z.string().optional(),
  })
  .optional();

export const RouteRequestSchema = z.object({
  transcript: z.string().min(1, "transcript is required"),
  demoMode: z.boolean().optional(),
  source_url: z.string().optional(),
  source_title: z.string().optional(),
  provider: z.enum(["auto", "demo", "gemini", "ollama"]).optional().default("auto"),
  user_profile: UserProfileSchema,
  existing_projects: z.array(z.string()).optional().default([]),
});
