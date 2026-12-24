// frontend/src/components/common/OrderProgressTracker.jsx
// Unified 3-Step Order Progress Tracker + separate Order Cancelled banner.
// Used consistently on Customer My Orders, Order Details, and Admin Order Details.

import { PhoneCall, Package, Truck, Check, XCircle } from 'lucide-react';
import { ORDER_STEPS, getOrderStepIndex, getCancellationMeta } from '../../utils/orderWorkflow.js';

const STEP_ICONS = [PhoneCall, Package, Truck];

export default function OrderProgressTracker({ order, compact = false }) {
  if (!order) return null;

  const status = String(order.status || 'PENDING').toUpperCase();
  const isCancelled = status === 'CANCELLED';

  if (isCancelled) {
    const cancelInfo = getCancellationMeta(order);
    return (
      <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
          <XCircle size={18} />
        </div>
        <div className="min-w-0 text-xs">
          <p className="font-bold text-red-800 uppercase tracking-wide">Order Cancelled</p>
          <p className="text-red-700 mt-0.5 leading-relaxed">
            {cancelInfo?.reason || 'This order has been cancelled.'}
          </p>
          {cancelInfo?.cancelledAt && (
            <p className="text-red-500 text-[11px] mt-1">
              Cancelled on {new Date(cancelInfo.cancelledAt).toLocaleString('en-GB', {
                day: '2-digit',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              })}
              {cancelInfo.cancelledBy ? ` · By ${cancelInfo.cancelledBy}` : ''}
            </p>
          )}
        </div>
      </div>
    );
  }

  const activeIdx = getOrderStepIndex(status);

  return (
    <div className={`grid grid-cols-1 md:grid-cols-3 ${compact ? 'gap-2.5' : 'gap-3'}`}>
      {ORDER_STEPS.map((step, idx) => {
        const Icon = STEP_ICONS[idx];
        const isCompleted = idx < activeIdx || (status === 'DELIVERED' && idx === 2);
        const isCurrent = idx === activeIdx && status !== 'DELIVERED';

        return (
          <div
            key={step.key}
            className={`relative rounded-xl border p-3.5 flex items-start gap-3 transition ${
              isCompleted
                ? 'bg-emerald-50/60 border-emerald-200'
                : isCurrent
                ? 'bg-blue-50/60 border-blue-300 ring-1 ring-blue-100'
                : 'bg-gray-50/70 border-gray-200 opacity-75'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                isCompleted
                  ? 'bg-emerald-600 text-white'
                  : isCurrent
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-200 text-gray-500'
              }`}
            >
              {isCompleted ? <Check size={15} strokeWidth={2.5} /> : <Icon size={15} />}
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span
                  className={`text-[10px] font-bold uppercase tracking-wider ${
                    isCompleted
                      ? 'text-emerald-700'
                      : isCurrent
                      ? 'text-blue-700'
                      : 'text-gray-400'
                  }`}
                >
                  {step.stepLabel}
                </span>
                {isCurrent && (
                  <span className="text-[9px] font-bold uppercase bg-blue-600 text-white px-1.5 py-0.5 rounded-full">
                    Current
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-gray-900 mt-0.5">{step.title}</p>
              {!compact && (
                <p className="text-[11px] text-gray-600 mt-0.5 leading-snug">{step.description}</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
