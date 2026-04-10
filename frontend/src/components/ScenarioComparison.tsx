import { useState } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import type { SimulationScenario } from "../types";

const COLORS = ["#2E86DE", "#E74C3C", "#27AE60"];
const SCENARIO_NAMES = ["시나리오 A", "시나리오 B", "시나리오 C"];

type MetricKey = "net_worth" | "assets" | "debt" | "monthly_cashflow";
const METRIC_OPTIONS: { key: MetricKey; label: string }[] = [
  { key: "net_worth", label: "순자산" },
  { key: "assets", label: "총 자산" },
  { key: "debt", label: "부채" },
  { key: "monthly_cashflow", label: "월 현금흐름" },
];

function formatKRW(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 100000000) return `${sign}${(abs / 100000000).toFixed(1)}억`;
  if (abs >= 10000) return `${sign}${(abs / 10000).toFixed(0)}만`;
  return value.toLocaleString();
}

// 비교 테이블에 표시할 주요 지표 연도
function pickKeyYears(scenarios: SimulationScenario[]): number[] {
  const maxLen = Math.max(...scenarios.map((s) => s.data.length));
  if (maxLen <= 5) return scenarios[0].data.map((d) => d.year);
  const years: Set<number> = new Set();
  years.add(1);
  years.add(5);
  if (maxLen >= 10) years.add(10);
  if (maxLen >= 20) years.add(20);
  years.add(maxLen);
  return Array.from(years).sort((a, b) => a - b);
}

function getLabel(s: SimulationScenario, i: number): string {
  return s.label || SCENARIO_NAMES[i] || `시나리오 ${String.fromCharCode(65 + i)}`;
}

export default function ScenarioComparison({
  scenarios,
}: {
  scenarios: SimulationScenario[];
}) {
  // 초기에 모든 시나리오 선택
  const [selected, setSelected] = useState<Set<number>>(
    () => new Set(scenarios.map((_, i) => i)),
  );
  const [metric, setMetric] = useState<MetricKey>("net_worth");

  if (scenarios.length === 0) return null;

  const toggleScenario = (idx: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) {
        // 최소 1개는 선택 유지
        if (next.size > 1) next.delete(idx);
      } else {
        next.add(idx);
      }
      return next;
    });
  };

  const activeScenarios = scenarios
    .map((s, i) => ({ scenario: s, originalIndex: i }))
    .filter(({ originalIndex }) => selected.has(originalIndex));

  // 차트 데이터
  const allYears = new Set<number>();
  activeScenarios.forEach(({ scenario }) =>
    scenario.data.forEach((d) => allYears.add(d.year)),
  );
  const sortedYears = Array.from(allYears).sort((a, b) => a - b);

  const chartData = sortedYears.map((year) => {
    const row: Record<string, number> = { year };
    activeScenarios.forEach(({ scenario, originalIndex }) => {
      const match = scenario.data.find((d) => d.year === year);
      if (match) row[`scenario_${originalIndex}`] = match[metric];
    });
    return row;
  });

  const keyYears = pickKeyYears(
    activeScenarios.map(({ scenario }) => scenario),
  );

  const metricLabel =
    METRIC_OPTIONS.find((m) => m.key === metric)?.label ?? "순자산";

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 my-3">
      <h3 className="text-sm font-bold text-im-dark mb-3">시나리오 비교</h3>

      {/* 시나리오 선택 토글 */}
      <div className="flex flex-wrap gap-2 mb-3">
        {scenarios.map((s, i) => {
          const active = selected.has(i);
          const color = COLORS[i % COLORS.length];
          return (
            <button
              key={i}
              onClick={() => toggleScenario(i)}
              className={`inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-full border transition-all ${
                active
                  ? "font-semibold shadow-sm"
                  : "opacity-40 bg-gray-50 border-gray-200 text-gray-400"
              }`}
              style={
                active
                  ? { borderColor: color, color, backgroundColor: `${color}10` }
                  : undefined
              }
            >
              <span
                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                style={{ backgroundColor: active ? color : "#d1d5db" }}
              />
              {getLabel(s, i)}
            </button>
          );
        })}
      </div>

      {/* 지표 선택 탭 */}
      <div className="flex gap-1 mb-3 bg-gray-100 rounded-lg p-0.5 w-fit">
        {METRIC_OPTIONS.map((opt) => (
          <button
            key={opt.key}
            onClick={() => setMetric(opt.key)}
            className={`text-xs px-3 py-1 rounded-md transition-all ${
              metric === opt.key
                ? "bg-white text-im-primary font-semibold shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* 라인 차트 */}
      <div className="mb-4">
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
            <XAxis
              dataKey="year"
              tick={{ fontSize: 11 }}
              label={{
                value: "년차",
                position: "insideBottomRight",
                offset: -5,
                fontSize: 11,
              }}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              tickFormatter={formatKRW}
              width={60}
            />
            <Tooltip
              formatter={(value) => formatKRW(Number(value))}
              labelFormatter={(label) => `${label}년차`}
            />
            <Legend />
            {activeScenarios.map(({ scenario, originalIndex }) => (
              <Line
                key={originalIndex}
                type="monotone"
                dataKey={`scenario_${originalIndex}`}
                name={getLabel(scenario, originalIndex)}
                stroke={COLORS[originalIndex % COLORS.length]}
                strokeWidth={2}
                dot={{ r: 3 }}
                activeDot={{ r: 5 }}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* 비교 테이블 */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="border-b border-gray-200">
              <th className="text-left py-2 px-2 text-gray-500 font-medium">
                지표
              </th>
              {activeScenarios.map(({ scenario, originalIndex }) => (
                <th
                  key={originalIndex}
                  className="text-right py-2 px-2 font-medium"
                  style={{ color: COLORS[originalIndex % COLORS.length] }}
                >
                  {getLabel(scenario, originalIndex)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keyYears.map((year) => (
              <tr
                key={year}
                className="border-b border-gray-50 hover:bg-gray-50"
              >
                <td className="py-1.5 px-2 text-gray-600 font-medium">
                  {year}년차 {metricLabel}
                </td>
                {activeScenarios.map(({ scenario, originalIndex }) => {
                  const match = scenario.data.find((d) => d.year === year);
                  return (
                    <td
                      key={originalIndex}
                      className="text-right py-1.5 px-2 tabular-nums"
                    >
                      {match ? formatKRW(match[metric]) : "-"}
                    </td>
                  );
                })}
              </tr>
            ))}
            {/* 최종 월 현금흐름 */}
            <tr className="border-t border-gray-200">
              <td className="py-1.5 px-2 text-gray-600 font-medium">
                최종 월 현금흐름
              </td>
              {activeScenarios.map(({ scenario, originalIndex }) => {
                const last = scenario.data[scenario.data.length - 1];
                return (
                  <td
                    key={originalIndex}
                    className="text-right py-1.5 px-2 tabular-nums"
                  >
                    {last ? formatKRW(last.monthly_cashflow) + "/월" : "-"}
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
