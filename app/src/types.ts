export type IntentType = "idea" | "reminder" | "note" | "chart" | "spec";

export interface ChartDataPoint {
  label: string;
  value: number;
  secondary?: number;
}

export interface MermaidOrChartData {
  type: "bar" | "line" | "pie" | "mermaid" | "table" | null;
  title?: string;
  x_label?: string;
  y_label?: string;
  data?: ChartDataPoint[];
  columns?: string[];
  rows?: (string | number)[][];
  mermaid?: string;
}

export interface Thought {
  id: string;
  created_at: string;
  intent: IntentType;
  title: string;
  project_tag: string;
  summary: string;
  action_items: string[];
  checked_items?: number[];
  due_date: string | null;
  mermaid_or_chart_data: MermaidOrChartData | null;
  confidence: number;
  raw_transcript?: string;
  provider?: string;
  latency_ms?: number;
  source_url?: string | null;
  source_title?: string | null;
  synced_google?: boolean;
}
