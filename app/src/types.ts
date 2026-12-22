export type IntentType = "idea" | "reminder" | "note" | "chart" | "spec";
export type DomainType = "work" | "personal";
export type EnergyLevel = "low" | "medium" | "high";
export type AppTab = "inbox" | "dice" | "life" | "graph";

export interface MicroTask {
  id: string;
  title: string;
  duration_min: 15 | 30;
  energy: EnergyLevel;
  hp_tier?: EnergyLevel;
  xp?: number;
  done: boolean;
}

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
  domain?: DomainType;
  project_name?: string;
  title: string;
  project_tag: string;
  summary: string;
  action_items: string[];
  micro_tasks?: MicroTask[];
  related_tags?: string[];
  checked_items?: number[];
  due_date: string | null;
  mermaid_or_chart_data: MermaidOrChartData | null;
  confidence: number;
  raw_transcript?: string;
  recording_id?: string;
  recording_transcript?: string;
  merge_into_thought_id?: string | null;
  provider?: string;
  latency_ms?: number;
  source_url?: string | null;
  source_title?: string | null;
  synced_google?: boolean;
}

export interface ExistingThoughtRef {
  id: string;
  title: string;
  project_name: string;
  domain: DomainType;
  action_items: string[];
}

export interface RawTranscript {
  id: string;
  created_at: string;
  transcript: string;
  engine: string;
  thought_ids: string[];
}

export interface LifeRefinement {
  id: string;
  kicker: string;
  question: string;
  answer: string;
  source_project?: string;
  answered_at: string;
}

export interface LifeProfile {
  primary_role: string;
  personal_focus: string;
  peak_energy_window: string;
  default_sprint_min: 15 | 30;
  focus_blocker: string;
  nudge_style?: string;
  refinements?: Record<string, LifeRefinement>;
}

export interface UserPreferences {
  id: "default";
  work_start: string;
  work_end: string;
  off_time_note: string;
  blocked_times: string;
  google_email: string;
  outlook_email: string;
  daily_capture_goal: number;
  daily_focus_goal_min: number;
  daily_shipped_goal: number;
  life_profile: LifeProfile;
  calibrated: boolean;
}

export interface GamificationStats {
  id: "default";
  last_active_date: string;
  streak_days: number;
  xp: number;
  hp: number;
  cookies_completed: number;
  today_captures: number;
  today_focus_min: number;
  today_shipped: number;
}
