import { useEffect, useId, useState } from "react";
import mermaid from "mermaid";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { MermaidOrChartData } from "../types";

const CHART_COLORS = ["#0071E3", "#34C759", "#FF9500", "#5856D6", "#AF52DE", "#8E8E93"];

let mermaidInitialized = false;

function ensureMermaidInit() {
  if (mermaidInitialized) return;
  mermaid.initialize({
    startOnLoad: false,
    theme: "base",
    securityLevel: "loose",
    themeVariables: {
      primaryColor: "#F5F5F7",
      primaryTextColor: "#1D1D1F",
      primaryBorderColor: "#D2D2D7",
      lineColor: "#0071E3",
      secondaryColor: "#FFFFFF",
      tertiaryColor: "#FBFBFD",
      fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, sans-serif',
      fontSize: "13px",
    },
  });
  mermaidInitialized = true;
}

function MermaidDiagram({ code }: { code: string }) {
  const rawId = useId();
  const id = `mermaid-${rawId.replace(/[^a-zA-Z0-9]/g, "")}`;
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string>("");

  useEffect(() => {
    let active = true;
    ensureMermaidInit();
    mermaid
      .render(id, code)
      .then((res) => {
        if (active) {
          setSvg(res.svg);
          setError("");
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Mermaid render error");
        }
      });
    return () => {
      active = false;
    };
  }, [id, code]);

  if (error) {
    return (
      <pre className="overflow-x-auto rounded-2xl bg-subtle p-4 text-xs text-ink-body font-mono">
        {code}
      </pre>
    );
  }

  return (
    <div
      className="mermaid-container overflow-x-auto rounded-2xl bg-subtle/80 p-4 border border-black/[0.04]"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function ChartRenderer({ viz }: { viz: MermaidOrChartData }) {
  if (!viz || !viz.type) return null;

  if (viz.type === "mermaid" && viz.mermaid) {
    return (
      <div className="mt-4">
        {viz.title && (
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-tertiary">
            {viz.title}
          </p>
        )}
        <MermaidDiagram code={viz.mermaid} />
      </div>
    );
  }

  if (viz.type === "table" && viz.columns && viz.rows) {
    return (
      <div className="mt-4 overflow-x-auto rounded-2xl border border-black/[0.06] bg-subtle/60">
        {viz.title && (
          <p className="border-b border-black/[0.05] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-tertiary">
            {viz.title}
          </p>
        )}
        <table className="w-full text-left text-xs text-ink-primary">
          <thead className="text-ink-secondary">
            <tr>
              {viz.columns.map((c) => (
                <th key={c} className="px-4 py-2 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {viz.rows.map((row, idx) => (
              <tr key={idx} className="border-t border-black/[0.05]">
                {row.map((cell, ci) => (
                  <td key={ci} className="px-4 py-2 font-mono text-[12px]">
                    {String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  const data = viz.data || [];
  if (data.length === 0) return null;

  return (
    <div className="mt-4 rounded-2xl bg-subtle/75 p-4 border border-black/[0.04]">
      {viz.title && (
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-tertiary">
          {viz.title}
        </p>
      )}
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {viz.type === "line" ? (
            <LineChart data={data} margin={{ top: 6, right: 12, left: -16, bottom: 2 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="#E5E5EA" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#86868B", fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#86868B", fontSize: 11 }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(255,255,255,0.96)",
                  border: "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "12px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                  fontSize: "12px",
                  color: "#1D1D1F",
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#0071E3"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#FFFFFF", stroke: "#0071E3", strokeWidth: 2 }}
                activeDot={{ r: 6, fill: "#0071E3", stroke: "#FFFFFF", strokeWidth: 2 }}
              />
            </LineChart>
          ) : viz.type === "pie" ? (
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="label"
                cx="50%"
                cy="50%"
                outerRadius={70}
                stroke="#FFFFFF"
                strokeWidth={2}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgba(255,255,255,0.96)",
                  border: "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "12px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                  fontSize: "12px",
                  color: "#1D1D1F",
                }}
              />
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 6, right: 12, left: -16, bottom: 2 }}>
              <CartesianGrid strokeDasharray="2 4" stroke="#E5E5EA" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#86868B", fontSize: 11 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#86868B", fontSize: 11 }}
              />
              <Tooltip
                cursor={{ fill: "rgba(0, 113, 227, 0.06)" }}
                contentStyle={{
                  backgroundColor: "rgba(255,255,255,0.96)",
                  border: "1px solid rgba(0,0,0,0.08)",
                  borderRadius: "12px",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.08)",
                  fontSize: "12px",
                  color: "#1D1D1F",
                }}
              />
              <Bar dataKey="value" fill="#0071E3" radius={[8, 8, 2, 2]} maxBarSize={54} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
