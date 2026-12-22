// frontend/src/features/admin/components/StatCard.jsx
// Visual KPI card with icon, title, value, and subtle accent styling.

import { Link } from 'react-router-dom';

export default function StatCard({
  title,
  value,
  icon,
  trend,
  color = "purple",
  subtitle,
  to,
}) {
  const colorStyles = {
    purple: "bg-purple-50 text-purple-700 border-purple-100",
    blue: "bg-blue-50 text-blue-700 border-blue-100",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    red: "bg-red-50 text-red-700 border-red-100",
    gray: "bg-gray-50 text-gray-700 border-gray-100",
  };

  const currentStyle = colorStyles[color] || colorStyles.purple;

  const content = (
    <>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold uppercase tracking-wider text-gray-500">
          {title}
        </span>
        <div className={`p-2.5 rounded-xl border ${currentStyle}`}>{icon}</div>
      </div>
      <div className="flex items-baseline justify-between">
        <span className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">
          {value}
        </span>
        {trend && (
          <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
            {trend}
          </span>
        )}
      </div>
      {subtitle && <p className="text-xs text-gray-400 mt-1.5">{subtitle}</p>}
    </>
  );

  if (to) {
    return (
      <Link
        to={to}
        className="card block p-5 bg-white border border-gray-100 shadow-sm rounded-2xl cursor-pointer hover:shadow-md hover:-translate-y-0.5 hover:border-pink-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400 transition"
      >
        {content}
      </Link>
    );
  }

  return (
    <div className="card p-5 bg-white border border-gray-100 shadow-sm rounded-2xl hover:shadow-md transition">
      {content}
    </div>
  );
}
