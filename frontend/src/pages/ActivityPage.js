import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { RefreshCw, Clock, UserPlus, Edit, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { activityApi } from '@/lib/api';

const ACTION_CONFIG = {
  create: { icon: UserPlus, colorClass: 'bg-green-100 text-green-700',  label: 'Created' },
  update: { icon: Edit,     colorClass: 'bg-blue-100 text-blue-700',    label: 'Updated' },
  delete: { icon: Trash2,   colorClass: 'bg-red-100 text-red-700',      label: 'Deleted' },
};

export default function ActivityPage() {
  const navigate = useNavigate();
  const [logs, setLogs]       = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchLogs = async () => {
    setLoading(true);
    const data = await activityApi.list();
    setLogs(data);
    setLoading(false);
  };

  useEffect(() => { fetchLogs(); }, []);

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Activity Log</h1>
          <p className="text-sm text-slate-500 mt-1">Audit trail of patient record operations on the FHIR server.</p>
        </div>
        <Button variant="outline" onClick={fetchLogs} className="gap-2" data-testid="activity-refresh-btn">
          <RefreshCw className="w-4 h-4" />
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
          Loading activity...
        </div>
      ) : logs.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 py-20 text-center">
          <Clock className="w-12 h-12 mx-auto text-slate-200 mb-4" />
          <p className="text-slate-500 font-medium">No activity recorded yet</p>
          <p className="text-sm text-slate-400 mt-1">
            Creating, editing, or deleting patients will appear here.
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden" data-testid="activity-table">
          <div className="px-6 py-4 border-b border-slate-100">
            <p className="text-sm text-slate-600">
              <span className="font-semibold text-slate-900">{logs.length}</span> recorded operations
            </p>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Action</th>
                <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Patient</th>
                <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Patient ID</th>
                <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => {
                const config = ACTION_CONFIG[log.action] || ACTION_CONFIG.create;
                const Icon = config.icon;
                const ts = log.timestamp
                  ? new Date(log.timestamp).toLocaleString('en-US', {
                      month: 'short', day: '2-digit', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })
                  : '—';
                return (
                  <tr key={log.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors" data-testid={`activity-row-${log.id}`}>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${config.colorClass}`}>
                        <Icon className="w-3.5 h-3.5" />
                        {config.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {log.resourceId && log.action !== 'delete' ? (
                        <button
                          onClick={() => navigate(`/patient/${log.resourceId}`)}
                          className="hover:text-blue-600 hover:underline transition-colors"
                        >
                          {log.patientName || 'Unknown'}
                        </button>
                      ) : (
                        log.patientName || 'Unknown'
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-slate-400">{log.resourceId}</td>
                    <td className="px-6 py-4 text-slate-600">{ts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
