import {
  BarChart3,
  BellRing,
  BookOpen,
  Briefcase,
  CalendarClock,
  Car,
  Cpu,
  FileCheck2,
  FileText,
  Gauge,
  Globe,
  Headphones,
  HeartPulse,
  Layers,
  Lightbulb,
  Palette,
  PieChart,
  Plane,
  Rocket,
  ShieldCheck,
  ShoppingBag,
  Table2,
  Terminal,
  TrendingUp,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { DomainType, IntentType, MermaidOrChartData } from "../types";

export type CardIconTone = "blue" | "purple" | "orange" | "green" | "red" | "indigo";

export interface CardIconSpec {
  icon: LucideIcon;
  tone: CardIconTone;
  label: string;
}

export interface CardIconInput {
  title?: string;
  projectName?: string;
  projectTag?: string;
  intent?: IntentType;
  domain?: DomainType;
  chartType?: MermaidOrChartData["type"];
}

export const CARD_ICON_TONES: Record<CardIconTone, { light: string; dark: string }> = {
  blue: {
    light: "bg-apple-blue/[0.10] text-apple-blue ring-apple-blue/[0.16]",
    dark: "bg-apple-blue/20 text-[#5AC8FA] ring-apple-blue/30",
  },
  purple: {
    light: "bg-apple-purple/[0.10] text-apple-purple ring-apple-purple/[0.16]",
    dark: "bg-apple-purple/20 text-[#DA8FFF] ring-apple-purple/30",
  },
  orange: {
    light: "bg-apple-orange/[0.12] text-[#C93400] ring-apple-orange/[0.18]",
    dark: "bg-apple-orange/20 text-[#FFB340] ring-apple-orange/30",
  },
  green: {
    light: "bg-apple-green/[0.12] text-[#248A3D] ring-apple-green/[0.18]",
    dark: "bg-apple-green/20 text-[#63E683] ring-apple-green/30",
  },
  red: {
    light: "bg-apple-red/[0.10] text-[#D70015] ring-apple-red/[0.16]",
    dark: "bg-apple-red/20 text-[#FF6961] ring-apple-red/30",
  },
  indigo: {
    light: "bg-apple-indigo/[0.10] text-apple-indigo ring-apple-indigo/[0.16]",
    dark: "bg-apple-indigo/20 text-[#8E8DFF] ring-apple-indigo/30",
  },
};

interface TopicRule {
  match: RegExp;
  spec: CardIconSpec;
}

const TOPIC_RULES: TopicRule[] = [
  {
    match: /\b(visa|passport|ds-160|biometrics?|embassy|immigration|filing)\b/i,
    spec: { icon: FileCheck2, tone: "red", label: "Documents & Visa" },
  },
  {
    match: /\b(travel|trips?|flights?|tickets?|hotels?|luggage|pack|packing|vacation|itinerary)\b/i,
    spec: { icon: Plane, tone: "blue", label: "Travel" },
  },
  {
    match: /\b(driving|drive|car)\b/i,
    spec: { icon: Car, tone: "indigo", label: "Drive" },
  },
  {
    match: /\b(latency|p95|p50|benchmarks?|speed|perf|performance)\b/i,
    spec: { icon: Gauge, tone: "blue", label: "Performance" },
  },
  {
    match: /\b(workflow|pipeline|flowchart|architecture|routing|gate|diagram|mermaid)\b/i,
    spec: { icon: Workflow, tone: "indigo", label: "Workflow" },
  },
  {
    match: /\b(funnel|bar\s*chart|analytics|conversion|retention|metrics)\b/i,
    spec: { icon: BarChart3, tone: "blue", label: "Analytics" },
  },
  {
    match: /\b(line\s*chart|trend|growth|revenue|mrr)\b/i,
    spec: { icon: TrendingUp, tone: "green", label: "Trend" },
  },
  {
    match: /\b(pie\s*chart|breakdown|share)\b/i,
    spec: { icon: PieChart, tone: "purple", label: "Breakdown" },
  },
  {
    match: /\b(table|matrix|comparison|compare)\b/i,
    spec: { icon: Table2, tone: "blue", label: "Table" },
  },
  {
    match: /\b(audio|digest|podcasts?|commute|briefings?)\b/i,
    spec: { icon: Headphones, tone: "purple", label: "Audio" },
  },
  {
    match: /\b(finance|costs?|costing|depaging|pricing|budget|invoice|banks?|statements?|billing|rent|salary)\b/i,
    spec: { icon: Wallet, tone: "green", label: "Finance" },
  },
  {
    match: /\b(design|ui|ux|figma|palette|mobile\s+capture|mockup|prototype|icons?)\b/i,
    spec: { icon: Palette, tone: "purple", label: "Design" },
  },
  {
    match: /\b(reading|read|books?|chapters?|articles?|blogs?|papers?|learn|learning|course|study|rehearse|guide)\b/i,
    spec: { icon: BookOpen, tone: "purple", label: "Reading & Learning" },
  },
  {
    match: /\b(domain|website|dns|ssl|registrar)\b/i,
    spec: { icon: Globe, tone: "indigo", label: "Domain & Web" },
  },
  {
    match: /\b(ollama|local\s*ai|llm|models?|edge|evals?)\b/i,
    spec: { icon: Cpu, tone: "indigo", label: "AI & Models" },
  },
  {
    match: /\b(code|api|backend|frontend|repo|github|extension|chrome|deploy|infra|server)\b/i,
    spec: { icon: Terminal, tone: "blue", label: "Engineering" },
  },
  {
    match: /\b(career|resume|cv|interview|portfolio|linkedin|job)\b/i,
    spec: { icon: Briefcase, tone: "indigo", label: "Career" },
  },
  {
    match: /\b(meeting|sync|standup|1:1|team|client|stakeholder|email|call)\b/i,
    spec: { icon: Users, tone: "blue", label: "Team & Sync" },
  },
  {
    match: /\b(roadmap|launch|okr|strategy|demo|pitch|milestone)\b/i,
    spec: { icon: Rocket, tone: "orange", label: "Launch & Roadmap" },
  },
  {
    match: /\b(health|gym|workout|fitness|doctor|sleep|run|walk|meditate)\b/i,
    spec: { icon: HeartPulse, tone: "green", label: "Health" },
  },
  {
    match: /\b(shopping|grocery|groceries|buy|order|errands?|home|food|dinner)\b/i,
    spec: { icon: ShoppingBag, tone: "orange", label: "Errands" },
  },
  {
    match: /\b(security|auth|password|privacy|vault|encrypt)\b/i,
    spec: { icon: ShieldCheck, tone: "indigo", label: "Security" },
  },
  {
    match: /\b(calendar|schedule|outlook|appointments?|slot)\b/i,
    spec: { icon: CalendarClock, tone: "red", label: "Schedule" },
  },
];

const CHART_FALLBACKS: Record<Exclude<MermaidOrChartData["type"], null>, CardIconSpec> = {
  line: { icon: TrendingUp, tone: "green", label: "Line Chart" },
  pie: { icon: PieChart, tone: "purple", label: "Pie Chart" },
  mermaid: { icon: Workflow, tone: "indigo", label: "Workflow Diagram" },
  table: { icon: Table2, tone: "blue", label: "Table" },
  bar: { icon: BarChart3, tone: "blue", label: "Bar Chart" },
};

const INTENT_FALLBACKS: Record<IntentType, CardIconSpec> = {
  reminder: { icon: BellRing, tone: "red", label: "Reminder" },
  idea: { icon: Lightbulb, tone: "orange", label: "Idea" },
  note: { icon: FileText, tone: "indigo", label: "Note" },
  chart: { icon: BarChart3, tone: "blue", label: "Chart" },
  spec: { icon: Layers, tone: "purple", label: "Spec" },
};

export function resolveCardIcon(input: CardIconInput): CardIconSpec {
  const titleText = (input.title || "").toLowerCase();
  const combinedText = `${input.title || ""} ${input.projectName || ""} ${input.projectTag || ""}`.toLowerCase();

  // Pass 1: match card-specific header title first
  if (titleText) {
    for (const rule of TOPIC_RULES) {
      if (rule.match.test(titleText)) return rule.spec;
    }
  }

  // Pass 2: match broader project context
  if (combinedText.trim()) {
    for (const rule of TOPIC_RULES) {
      if (rule.match.test(combinedText)) return rule.spec;
    }
  }

  // Fallbacks: chart type -> intent
  if (input.chartType && CHART_FALLBACKS[input.chartType]) {
    return CHART_FALLBACKS[input.chartType];
  }

  if (input.intent && INTENT_FALLBACKS[input.intent]) {
    return INTENT_FALLBACKS[input.intent];
  }

  return INTENT_FALLBACKS.idea;
}
