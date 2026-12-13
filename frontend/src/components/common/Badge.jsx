// frontend/src/components/common/Badge.jsx
// Status badge for order status, user roles, wholesale application status, etc.

const variants = {
  pending:    'badge-yellow',
  confirmed:  'badge-blue',
  processing: 'badge-purple',
  shipped:    'badge-blue',
  delivered:  'badge-green',
  cancelled:  'badge-red',
  approved:   'badge-green',
  rejected:   'badge-red',
  active:     'badge-green',
  inactive:   'badge-gray',
  admin:      'badge-purple',
  customer:   'badge-blue',
  wholesale:  'badge-yellow',
};

export default function Badge({ label, variant }) {
  const cls = variants[variant?.toLowerCase()] ?? 'badge-gray';
  return <span className={cls}>{label || variant}</span>;
}
