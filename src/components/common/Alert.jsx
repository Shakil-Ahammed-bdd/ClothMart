// frontend/src/components/common/Alert.jsx
// Dismissible alert for success, error, warning, info states.

import { CheckCircle, AlertCircle, AlertTriangle, Info, X } from 'lucide-react';
import { useState } from 'react';

const config = {
  success: { icon: CheckCircle,    bg: 'bg-green-50',  border: 'border-green-200',  text: 'text-green-800',  iconCls: 'text-green-500' },
  error:   { icon: AlertCircle,    bg: 'bg-red-50',    border: 'border-red-200',    text: 'text-red-800',    iconCls: 'text-red-500'   },
  warning: { icon: AlertTriangle,  bg: 'bg-yellow-50', border: 'border-yellow-200', text: 'text-yellow-800', iconCls: 'text-yellow-500' },
  info:    { icon: Info,           bg: 'bg-blue-50',   border: 'border-blue-200',   text: 'text-blue-800',   iconCls: 'text-blue-500'  },
};

export default function Alert({ type = 'info', message, dismissible = false, className = '' }) {
  const [visible, setVisible] = useState(true);
  if (!visible || !message) return null;

  const { icon: Icon, bg, border, text, iconCls } = config[type] ?? config.info;

  return (
    <div className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${bg} ${border} ${className}`} role="alert">
      <Icon size={18} className={`mt-0.5 flex-shrink-0 ${iconCls}`} />
      <p className={`text-sm flex-1 ${text}`}>{message}</p>
      {dismissible && (
        <button onClick={() => setVisible(false)} className={`${text} hover:opacity-70 transition`}>
          <X size={16} />
        </button>
      )}
    </div>
  );
}
