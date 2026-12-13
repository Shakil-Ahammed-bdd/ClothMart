// frontend/src/features/retail/components/HomeCollectionRow.jsx
// Reusable YUSHA-inspired curated product collection row powered by live PostgreSQL products.

import { ArrowRight } from 'lucide-react';
import RetailProductCard from './RetailProductCard.jsx';

export default function HomeCollectionRow({
  title,
  subtitle,
  products = [],
  onQuickView,
  onViewAll,
  badgeColor = 'text-primary-600',
  renderCard,
}) {
  if (!products || products.length === 0) return null;

  return (
    <section className="py-6">
      <div className="flex items-end justify-between gap-4 mb-5 border-b border-gray-100 pb-3">
        <div>
          {subtitle && (
            <span className={`text-[11px] font-bold uppercase tracking-wider ${badgeColor} block mb-0.5`}>
              {subtitle}
            </span>
          )}
          <h2 className="text-base sm:text-lg font-extrabold uppercase tracking-wide text-gray-900">
            {title}
          </h2>
          <div className="mt-1.5 h-0.5 w-10 bg-primary-600 rounded-full" />
        </div>
        {onViewAll && (
          <button
            type="button"
            onClick={onViewAll}
            className="text-xs font-semibold uppercase tracking-wider text-primary-600 hover:text-primary-700 inline-flex items-center gap-1.5 shrink-0 underline underline-offset-4"
          >
            View All Items <ArrowRight size={13} />
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {products.slice(0, 10).map((product) =>
          renderCard ? (
            renderCard(product)
          ) : (
            <RetailProductCard key={product.id} product={product} onQuickView={onQuickView} />
          )
        )}
      </div>
    </section>
  );
}
