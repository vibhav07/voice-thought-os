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

const CHART_COLORS = ["#FACC15", "#F8FAFC", "#38BDF8", "#34D399", "#FB923C", "#A78BFA"];

let mermaidInitialized = false;

function ensureMermaidInit() {
  if (mermaidInitialized) return;
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    securityLevel: "loose",
    themeVariables: {
      primaryColor: "#1E242E",
      primaryTextColor: "#F8FAFC",
      primaryBorderColor: "#FACC15",
      lineColor: "#FACC15",
      secondaryColor: "#12151B",
      tertiaryColor: "#171B22",
      fontFamily: "Inter, system-ui, sans-serif",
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
      <pre className="overflow-x-auto rounded-lg bg-charcoal-950 p-3 text-xs text-slate-300 font-mono border border-charcoal-700">
        {code}
      </pre>
    );
  }

  return (
    <div
      className="mermaid-container overflow-x-auto rounded-lg bg-charcoal-950/80 p-3 border border-charcoal-700/80"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function ChartRenderer({ viz }: { viz: MermaidOrChartData }) {
  if (!viz || !viz.type) return null;

  if (viz.type === "mermaid" && viz.mermaid) {
    return (
      <div className="mt-3">
        {viz.title && (
          <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-volt-400/90">
            {viz.title}
          </p>
        )}
        <MermaidDiagram code={viz.mermaid} />
      </div>
    );
  }

  if (viz.type === "table" && viz.columns && viz.rows) {
    return (
      <div className="mt-3 overflow-x-auto rounded-lg border border-charcoal-700 bg-charcoal-950">
        {viz.title && (
          <p className="border-b border-charcoal-700 px-3 py-2 text-xs font-medium uppercase tracking-wider text-volt-400">
            {viz.title}
          </p>
        )}
        <table className="w-full text-left text-xs text-slate-200">
          <thead className="bg-charcoal-900 text-slate-400">
            <tr>
              {viz.columns.map((c) => (
                <th key={c} className="px-3 py-2 font-medium">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {viz.rows.map((row, idx) => (
              <tr key={idx} className="border-t border-charcoal-800">
                {row.map((cell, ci) => (
                  <td key={ci} className="px-3 py-2 font-mono">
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
    <div className="mt-3 rounded-lg border border-charcoal-700/80 bg-charcoal-950/90 p-3">
      {viz.title && (
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-volt-400/90">
          {viz.title}
        </p>
      )}
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {viz.type === "line" ? (
            <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A3240" />
              <XAxis dataKey="label" tick={{ fill: "#94A3B8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#12151B",
                  border: "1px solid #2A3240",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#F8FAFC",
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#FACC15"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#FACC15" }}
                activeDot={{ r: 6, fill: "#FDE047" }}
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
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "#12151B",
                  border: "1px solid #2A3240",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#F8FAFC",
                }}
              />
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#2A3240" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "#94A3B8", fontSize: 11 }} />
              <YAxis tick={{ fill: "#94A3B8", fontSize: 11 }} />
              <Tooltip
                cursor={{ fill: "rgba(250, 204, 21, 0.08)" }}
                contentStyle={{
                  backgroundColor: "#12151B",
                  border: "1px solid #2A3240",
                  borderRadius: "8px",
                  fontSize: "12px",
                  color: "#F8FAFC",
                }}
              />
              <Bar dataKey="value" fill="#FACC15" radius={[6, 6, 0, 0]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
