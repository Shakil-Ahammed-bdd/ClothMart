// frontend/src/components/dashboard/StatCard.jsx
// Dashboard KPI card used in Admin, Customer, and Wholesale dashboards.

import { TrendingUp, TrendingDown } from 'lucide-react';

export default function StatCard({
  title,
  value,
  icon: Icon,
  color    = 'primary',
  trend,       // e.g. '+12%'
  trendUp,     // boolean
  subtitle,
  loading  = false,
}) {
  const colorMap = {
    primary: { bg: 'bg-primary-100', text: 'text-primary-600' },
    green:   { bg: 'bg-green-100',   text: 'text-green-600'   },
    blue:    { bg: 'bg-blue-100',    text: 'text-blue-600'    },
    yellow:  { bg: 'bg-yellow-100',  text: 'text-yellow-600'  },
    red:     { bg: 'bg-red-100',     text: 'text-red-600'     },
    purple:  { bg: 'bg-purple-100',  text: 'text-purple-600'  },
  };
  const { bg, text } = colorMap[color] ?? colorMap.primary;

  return (
    <div className="card p-6 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          {loading ? (
            <div className="mt-1 h-8 w-24 bg-gray-200 animate-pulse rounded" />
          ) : (
            <p className="mt-1 text-3xl font-bold text-gray-900">{value}</p>
          )}
          {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
          {trend && (
            <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${trendUp ? 'text-green-600' : 'text-red-600'}`}>
              {trendUp ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
              {trend}
            </div>
          )}
        </div>
        {Icon && (
          <div className={`p-3 rounded-xl ${bg}`}>
            <Icon size={22} className={text} />
          </div>
        )}
      </div>
    </div>
  );
}
