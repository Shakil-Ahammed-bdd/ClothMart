// frontend/src/components/common/ShipmentTrackingCard.jsx
// Reusable Courier Shipment Progress & Tracking Viewer for Retail & Wholesale Orders.

import { Truck, ExternalLink, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';

const PROGRESS_STEPS = [
  { key: 'PENDING', label: 'Pending' },
  { key: 'BOOKED', label: 'Booked' },
  { key: 'PICKED_UP', label: 'Picked Up' },
  { key: 'IN_TRANSIT', label: 'In Transit' },
  { key: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' },
  { key: 'DELIVERED', label: 'Delivered' },
];

const EXCEPTION_STATUSES = new Set(['DELIVERY_FAILED', 'RETURNED', 'CANCELLED']);

export default function ShipmentTrackingCard({ order, shipment: explicitShipment = null }) {
  const activeShipment =
    explicitShipment ||
    order?.activeShipment ||
    order?.shipments?.find((s) => s.isActive) ||
    order?.shipments?.[0] ||
    null;

  const courierName = activeShipment?.provider || order?.deliveryPartner;
  const trackingNumber =
    activeShipment?.trackingCode || activeShipment?.consignmentId || order?.trackingNumber;
  const trackingUrl = activeShipment?.trackingUrl;
  const shipmentStatus = activeShipment?.status || null;
  const providerStatus = activeShipment?.providerStatus || null;

  if (!activeShipment && !courierName && !trackingNumber) {
    return null;
  }

  const isException = shipmentStatus && EXCEPTION_STATUSES.has(shipmentStatus);
  const currentIdx = shipmentStatus
    ? PROGRESS_STEPS.findIndex((s) => s.key === shipmentStatus)
    : -1;

  return (
    <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-bold text-blue-950">
          <Truck size={15} className="text-blue-600" />
          <span>Courier: {courierName || 'Assigned Courier'}</span>
          {shipmentStatus && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isException
                  ? 'bg-red-100 text-red-700'
                  : shipmentStatus === 'DELIVERED'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-blue-100 text-blue-800'
              }`}
            >
              {shipmentStatus.replace(/_/g, ' ')}
            </span>
          )}
        </div>

        {trackingUrl && (
          <a
            href={trackingUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 font-bold text-blue-700 hover:text-blue-900 hover:underline"
          >
            Track on {courierName || 'Courier'} <ExternalLink size={12} />
          </a>
        )}
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-blue-900">
        {trackingNumber && (
          <span>
            <strong>Tracking #:</strong>{' '}
            <span className="font-mono font-bold">{trackingNumber}</span>
          </span>
        )}
        {activeShipment?.consignmentId && activeShipment.consignmentId !== trackingNumber && (
          <span>
            <strong>Consignment ID:</strong>{' '}
            <span className="font-mono font-bold">{activeShipment.consignmentId}</span>
          </span>
        )}
        {providerStatus && (
          <span>
            <strong>Courier Status:</strong> {providerStatus}
          </span>
        )}
      </div>

      {/* Normalized Progress Stepper */}
      {shipmentStatus && !isException && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 pt-1">
          {PROGRESS_STEPS.map((step, idx) => {
            const done = currentIdx >= idx;
            return (
              <div
                key={step.key}
                className={`p-2 rounded-lg border text-center ${
                  done
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : 'bg-white border-blue-100 text-gray-400'
                }`}
              >
                <div className="flex justify-center mb-0.5">
                  {done ? <CheckCircle2 size={13} /> : <Clock size={13} />}
                </div>
                <span className="text-[10px] font-bold block leading-tight">{step.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {isException && (
        <div className="flex items-center gap-1.5 text-red-700 bg-red-50 border border-red-200 rounded-lg px-2.5 py-1.5 font-semibold">
          <AlertTriangle size={13} />
          <span>Shipment status: {shipmentStatus.replace(/_/g, ' ')}</span>
        </div>
      )}

      {activeShipment?.statusHistory?.length > 0 && (
        <div className="border-t border-blue-200/70 pt-2 space-y-1">
          <div className="text-[10px] font-bold uppercase text-blue-700">Courier Updates</div>
          {activeShipment.statusHistory.slice(0, 4).map((h) => (
            <div key={h.id} className="flex items-center justify-between text-[11px] text-blue-900">
              <span>
                <strong>{h.status.replace(/_/g, ' ')}</strong>
                {h.message ? ` — ${h.message}` : ''}
              </span>
              <span className="text-[10px] text-blue-600">
                {new Date(h.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
