import { z } from "zod";

export const INTENT_VALUES = ["idea", "reminder", "note", "chart", "spec"];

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
  title: z.string().min(1).max(120),
  project_tag: z.string().min(1).max(50),
  summary: z.string().min(1),
  action_items: z.array(z.string()).default([]),
  due_date: z.string().nullable().default(null),
  mermaid_or_chart_data: MermaidOrChartDataSchema,
  confidence: z.number().min(0).max(1),
});

export const RouteRequestSchema = z.object({
  transcript: z.string().min(1, "transcript is required"),
  demoMode: z.boolean().optional(),
  source_url: z.string().optional(),
  source_title: z.string().optional(),
  provider: z.enum(["auto", "demo", "gemini", "ollama"]).optional().default("auto"),
});
