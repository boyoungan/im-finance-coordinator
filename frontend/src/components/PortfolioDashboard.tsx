import type { Product } from "../types";
import ProductCard from "./ProductCard";

interface Props {
  products: Product[];
}

export default function PortfolioDashboard({ products }: Props) {
  if (products.length === 0) return null;

  // 계열사별 그룹핑
  const grouped = products.reduce<Record<string, Product[]>>((acc, p) => {
    const key = p.affiliate_kr;
    if (!acc[key]) acc[key] = [];
    acc[key].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-bold text-im-dark">추천 포트폴리오</h2>
      {Object.entries(grouped).map(([affiliate, items]) => (
        <div key={affiliate}>
          <h3 className="text-xs font-semibold text-gray-500 mb-2">{affiliate}</h3>
          <div className="space-y-2">
            {items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
