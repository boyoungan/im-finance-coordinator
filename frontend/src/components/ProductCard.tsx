import type { Product } from "../types";

const RISK_COLORS: Record<string, string> = {
  very_low: "bg-green-100 text-green-800",
  low: "bg-blue-100 text-blue-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-red-100 text-red-800",
};

const RISK_LABELS: Record<string, string> = {
  very_low: "매우 낮음",
  low: "낮음",
  medium: "보통",
  high: "높음",
};

const AFFILIATE_COLORS: Record<string, string> = {
  "iM Bank": "border-l-blue-600",
  "iM Life Insurance": "border-l-emerald-600",
  "iM Securities": "border-l-purple-600",
  "iM Capital": "border-l-orange-600",
};

export default function ProductCard({ product }: { product: Product }) {
  const d = product.details as Record<string, number | string | undefined>;
  const riskColor = RISK_COLORS[product.risk_level] || "bg-gray-100 text-gray-800";
  const riskLabel = RISK_LABELS[product.risk_level] || product.risk_level;
  const borderColor = AFFILIATE_COLORS[product.affiliate] || "border-l-gray-400";

  return (
    <div
      className={`bg-white rounded-lg shadow-sm border-l-4 ${borderColor} p-4 hover:shadow-md transition-shadow`}
    >
      <div className="flex items-start justify-between mb-2">
        <div>
          <span className="text-xs font-medium text-gray-500">
            {product.affiliate_kr}
          </span>
          <h3 className="text-sm font-bold text-gray-900">{product.name_kr}</h3>
        </div>
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${riskColor}`}>
          {riskLabel}
        </span>
      </div>
      <p className="text-xs text-gray-600 mb-2">{product.description}</p>
      <div className="flex flex-wrap gap-1">
        {product.features.slice(0, 3).map((f, i) => (
          <span
            key={i}
            className="text-xs bg-im-light text-im-primary px-2 py-0.5 rounded"
          >
            {f}
          </span>
        ))}
      </div>
      {/* 주요 수치 표시 */}
      <div className="mt-2 flex gap-3 text-xs text-gray-500">
        {d.interest_rate != null && (
          <span>금리 {String(d.interest_rate)}%</span>
        )}
        {d.interest_rate_min != null && (
          <span>
            금리 {String(d.interest_rate_min)}~{String(d.interest_rate_max)}%
          </span>
        )}
        {d.monthly_premium_example != null && (
          <span>
            월 {Number(d.monthly_premium_example).toLocaleString()}원
          </span>
        )}
        {d.expected_return_rate != null && (
          <span>기대수익률 {String(d.expected_return_rate)}%</span>
        )}
      </div>
    </div>
  );
}
