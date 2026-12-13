// frontend/src/features/admin/pages/AdminAuditLogsPage.jsx
import { useState, useEffect } from 'react';
import { History } from 'lucide-react';
import api from '../../../services/api.js';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/admin/audit-logs')
      .then((res) => setLogs(res.data?.data?.logs || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-gray-900 flex items-center gap-2">
          <History size={22} className="text-primary-600" /> Admin Audit Logs
        </h1>
        <p className="text-sm text-gray-500 mt-1">Security and administrative activity trail recorded in PostgreSQL.</p>
      </div>

      <div className="card p-6">
        {loading ? <p className="text-sm text-gray-500">Loading audit logs...</p> : logs.length === 0 ? (
          <p className="text-sm text-gray-500">No audit events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b text-gray-500 uppercase">
                  <th className="py-2 pr-4">Action</th>
                  <th className="py-2 pr-4">Entity</th>
                  <th className="py-2 pr-4">Admin</th>
                  <th className="py-2 pr-4">Details</th>
                  <th className="py-2">Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id} className="border-b last:border-0">
                    <td className="py-2.5 pr-4 font-bold text-gray-900">{l.action}</td>
                    <td className="py-2.5 pr-4">{l.entityType} {l.entityId ? `#${l.entityId}` : ''}</td>
                    <td className="py-2.5 pr-4">{l.admin?.name || 'System'}</td>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-gray-500">{l.details ? JSON.stringify(l.details) : '—'}</td>
                    <td className="py-2.5 text-gray-500">{new Date(l.createdAt).toLocaleString('en-BD')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
