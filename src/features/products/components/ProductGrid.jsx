// frontend/src/features/products/components/ProductGrid.jsx
// Reusable responsive grid for product cards with loading and empty state support.

import { PackageX } from 'lucide-react';
import Loader from '../../../components/common/Loader.jsx';
import Button from '../../../components/common/Button.jsx';

export default function ProductGrid({
  products = [],
  loading = false,
  renderItem,
  onResetFilters,
}) {
  if (loading) {
    return <Loader message="Loading clothing collection..." />;
  }

  if (products.length === 0) {
    return (
      <div className="card p-12 text-center flex flex-col items-center justify-center my-6">
        <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center text-gray-400 mb-4">
          <PackageX size={32} />
        </div>
        <h3 className="text-lg font-bold text-gray-900 mb-1">No Clothing Products Found</h3>
        <p className="text-sm text-gray-500 max-w-sm mb-6">
          We couldn't find any products matching your current search or filter criteria. Try adjusting your filters.
        </p>
        {onResetFilters && (
          <Button variant="secondary" size="sm" onClick={onResetFilters}>
            Clear All Filters
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {products.map((product) => renderItem(product))}
    </div>
  );
}
