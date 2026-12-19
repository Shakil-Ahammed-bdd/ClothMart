// frontend/src/features/products/components/SearchResultsSections.jsx
// Shared Search Results & Remaining Catalogue presentation for Retail (/shop) and Wholesale (/wholesale/shop).
// Displays:
//   - Standard mode: single grid + numbered pagination
//   - Search mode: Section 1 (Matching Products with count & pagination or "No matching products found.")
//                  followed by Section 2 (Explore All Other Products excluding matching IDs, with Load More)

import { PackageX, ChevronLeft, ChevronRight, Search, Sparkles } from 'lucide-react';
import Loader from '../../../components/common/Loader.jsx';
import Button from '../../../components/common/Button.jsx';

export default function SearchResultsSections({
  isSearchMode = false,
  searchQuery = '',
  loading = false,
  error = '',
  products = [],
  totalProducts = 0,
  totalPages = 1,
  currentPage = 1,
  startIdx = 0,
  endIdx = 0,
  onPageChange,
  onClearAll,
  remainingProducts = [],
  remainingTotal = 0,
  remainingPage = 1,
  remainingTotalPages = 1,
  loadingMoreRemaining = false,
  onLoadMoreRemaining,
  renderCard,
  itemLabel = 'Products',
  remainingHeading = 'Explore All Other Products',
  emptyMessage = '',
}) {
  if (loading) {
    return <Loader message={`Loading ${itemLabel.toLowerCase()}...`} />;
  }

  if (error) {
    return (
      <div className="bg-white border border-red-200 rounded-xl p-8 text-center text-sm text-red-600 font-medium">
        {error}
      </div>
    );
  }

  const renderPagination = () =>
    totalProducts > 0 && (
      <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-gray-200">
        <p className="text-xs text-gray-600">
          Showing <span className="font-semibold text-gray-900">{startIdx}</span> -{' '}
          <span className="font-semibold text-gray-900">{endIdx}</span> of{' '}
          <span className="font-semibold text-gray-900">{totalProducts}</span> results
        </p>

        {totalPages > 1 && (
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              aria-label="Previous page"
              className="p-2 rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-primary-600 disabled:opacity-40"
            >
              <ChevronLeft size={14} />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => onPageChange(pg)}
                className={`min-w-[32px] h-8 px-2 rounded-lg text-xs font-semibold border transition ${
                  pg === currentPage
                    ? 'bg-primary-600 text-white border-primary-600'
                    : 'bg-white text-gray-700 border-gray-200 hover:border-primary-600'
                }`}
              >
                {pg}
              </button>
            ))}
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              aria-label="Next page"
              className="p-2 rounded-lg border border-gray-200 bg-white text-gray-600 hover:border-primary-600 disabled:opacity-40"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        )}
      </div>
    );

  // Standard (non-search) Shop All view
  if (!isSearchMode) {
    return (
      <>
        {products.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-12 text-center flex flex-col items-center">
            <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-3">
              <PackageX size={28} />
            </div>
            <h2 className="text-base font-bold text-gray-900 mb-1">
              {emptyMessage || `No Matching ${itemLabel} Found`}
            </h2>
            <p className="text-xs text-gray-500 max-w-sm mb-5">
              {emptyMessage
                ? 'This category is visible in Wholesale and will stay available when products are added.'
                : 'Try adjusting your price range or selected filters.'}
            </p>
            <Button variant="primary" size="sm" onClick={onClearAll}>
              Clear All Filters
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {products.map((product) => renderCard(product))}
          </div>
        )}
        {renderPagination()}
      </>
    );
  }

  // Search Mode: Section 1 (Matching) + Section 2 (Explore All Other Products)
  return (
    <div className="space-y-8">
      {/* SECTION 1: MATCHING PRODUCTS */}
      <section aria-label="Matching products" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2.5">
          <div className="flex items-center gap-2">
            <Search size={16} className="text-primary-600 shrink-0" />
            <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
              Matching {itemLabel}
            </h2>
            <span className="text-xs font-bold bg-primary-50 text-primary-700 border border-primary-100 px-2.5 py-0.5 rounded-full">
              {totalProducts}
            </span>
          </div>
          <span className="text-xs text-gray-500">
            Ranked by relevance for &ldquo;{searchQuery}&rdquo;
          </span>
        </div>

        {products.length === 0 ? (
          <div className="bg-white border border-amber-200 rounded-xl p-6 text-center flex flex-col items-center">
            <div className="w-11 h-11 bg-amber-50 rounded-full flex items-center justify-center text-amber-600 mb-2.5">
              <PackageX size={22} />
            </div>
            <h3 className="text-sm font-bold text-gray-900 mb-1">
              No matching products found.
            </h3>
            <p className="text-xs text-gray-500 max-w-md mb-3">
              No items matched &ldquo;{searchQuery}&rdquo; with your current filters. Browse all available{' '}
              {itemLabel.toLowerCase()} below or clear your search.
            </p>
            <Button variant="secondary" size="sm" onClick={onClearAll}>
              Clear Search &amp; Filters
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {products.map((product) => renderCard(product))}
            </div>
            {renderPagination()}
          </>
        )}
      </section>

      {/* SECTION 2: EXPLORE ALL OTHER PRODUCTS */}
      {remainingTotal > 0 && (
        <section
          aria-label={remainingHeading}
          className="pt-6 border-t border-gray-200 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-gray-700 shrink-0" />
              <h2 className="text-base sm:text-lg font-extrabold text-gray-900">
                {remainingHeading}
              </h2>
              <span className="text-xs font-bold bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-full">
                {remainingTotal}
              </span>
            </div>
            <span className="text-xs text-gray-500">
              Showing {remainingProducts.length} of {remainingTotal} remaining{' '}
              {itemLabel.toLowerCase()}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
            {remainingProducts.map((product) => renderCard(product))}
          </div>

          {remainingPage < remainingTotalPages && (
            <div className="pt-2 flex justify-center">
              <Button
                type="button"
                variant="secondary"
                disabled={loadingMoreRemaining}
                onClick={onLoadMoreRemaining}
                className="px-6 py-2.5 text-xs font-bold"
              >
                {loadingMoreRemaining
                  ? 'Loading more...'
                  : `Load More ${itemLabel} (${remainingTotal - remainingProducts.length} remaining)`}
              </Button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
