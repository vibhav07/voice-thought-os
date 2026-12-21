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

const CHART_COLORS = ["#EA580C", "#F5C451", "#FB923C", "#FAF4EB", "#34D399", "#D97706"];

let mermaidInitialized = false;

function ensureMermaidInit() {
  if (mermaidInitialized) return;
  mermaid.initialize({
    startOnLoad: false,
    theme: "dark",
    securityLevel: "loose",
    themeVariables: {
      primaryColor: "#201914",
      primaryTextColor: "#FAF4EB",
      primaryBorderColor: "#EA580C",
      lineColor: "#F5C451",
      secondaryColor: "#17120E",
      tertiaryColor: "#2C221B",
      fontFamily: "Plus Jakarta Sans, system-ui, sans-serif",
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
      <pre className="overflow-x-auto rounded-xl bg-arena-950 p-3 text-xs text-chalk-200 font-mono border border-arena-700">
        {code}
      </pre>
    );
  }

  return (
    <div
      className="mermaid-container overflow-x-auto rounded-xl bg-arena-950/90 p-3.5 border border-arena-700/80 shadow-amp"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function ChartRenderer({ viz }: { viz: MermaidOrChartData }) {
  if (!viz || !viz.type) return null;

  if (viz.type === "mermaid" && viz.mermaid) {
    return (
      <div className="mt-3.5">
        {viz.title && (
          <p className="mb-1.5 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-brass-300">
            {viz.title}
          </p>
        )}
        <MermaidDiagram code={viz.mermaid} />
      </div>
    );
  }

  if (viz.type === "table" && viz.columns && viz.rows) {
    return (
      <div className="mt-3.5 overflow-x-auto rounded-xl border border-arena-700 bg-arena-950/95">
        {viz.title && (
          <p className="border-b border-arena-700 px-3 py-2 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-brass-300">
            {viz.title}
          </p>
        )}
        <table className="w-full text-left text-xs text-chalk-100">
          <thead className="bg-arena-900 text-chalk-300">
            <tr>
              {viz.columns.map((c) => (
                <th key={c} className="px-3 py-2 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {viz.rows.map((row, idx) => (
              <tr key={idx} className="border-t border-arena-800">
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

  const gradId = `barGrad-${viz.type}-${data.length}`;

  return (
    <div className="mt-3.5 rounded-xl border border-arena-700/90 bg-arena-950/90 p-3.5 shadow-amp">
      {viz.title && (
        <p className="mb-2 font-display text-[11px] font-semibold uppercase tracking-[0.14em] text-brass-300">
          {viz.title}
        </p>
      )}
      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          {viz.type === "line" ? (
            <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#3E3026" />
              <XAxis dataKey="label" tick={{ fill: "#C7B8A5", fontSize: 11 }} />
              <YAxis tick={{ fill: "#C7B8A5", fontSize: 11 }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#17120E",
                  border: "1px solid #EA580C",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#FAF4EB",
                }}
              />
              <Line
                type="monotone"
                dataKey="value"
                stroke="#F5C451"
                strokeWidth={3}
                dot={{ r: 5, fill: "#EA580C", stroke: "#FAF4EB", strokeWidth: 1.5 }}
                activeDot={{ r: 7, fill: "#F5C451", stroke: "#0E0B09", strokeWidth: 2 }}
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
                stroke="#17120E"
                strokeWidth={2}
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {data.map((_, idx) => (
                  <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: "#17120E",
                  border: "1px solid #F5C451",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#FAF4EB",
                }}
              />
            </PieChart>
          ) : (
            <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
              <defs>
                <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#F5C451" />
                  <stop offset="55%" stopColor="#FB923C" />
                  <stop offset="100%" stopColor="#C2410C" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#3E3026" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: "#C7B8A5", fontSize: 11 }} />
              <YAxis tick={{ fill: "#C7B8A5", fontSize: 11 }} />
              <Tooltip
                cursor={{ fill: "rgba(234, 88, 12, 0.12)" }}
                contentStyle={{
                  backgroundColor: "#17120E",
                  border: "1px solid #F5C451",
                  borderRadius: "10px",
                  fontSize: "12px",
                  color: "#FAF4EB",
                }}
              />
              <Bar dataKey="value" fill={`url(#${gradId})`} radius={[7, 7, 2, 2]} />
            </BarChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
}
