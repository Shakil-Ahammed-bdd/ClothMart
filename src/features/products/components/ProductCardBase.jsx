// frontend/src/features/products/components/ProductCardBase.jsx
// Base shell for both retail and wholesale product cards.

export default function ProductCardBase({ children, className = '' }) {
  return (
    <div
      className={`card flex flex-col justify-between hover:shadow-lg transition-all duration-200 border border-gray-100 ${className}`}
    >
      {children}
    </div>
  );
}
