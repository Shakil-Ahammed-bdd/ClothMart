// frontend/src/features/products/components/ProductCardBase.jsx
// Base shell for both retail and wholesale product cards.

export default function ProductCardBase({ children, className = '' }) {
  return (
    <div
      className={`card cm-card-hover flex flex-col justify-between hover:shadow-lg transition-shadow duration-250 border border-gray-100 ${className}`}
    >
      {children}
    </div>
  );
}
