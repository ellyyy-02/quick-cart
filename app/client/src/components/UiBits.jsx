import { Database, AlertTriangle, CheckCircle2 } from 'lucide-react';

export function DbBadge({ type = 'mysql', label }) {
  const styles =
    type === 'mongo'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : type === 'both'
      ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
      : 'bg-sky-50 text-sky-800 border-sky-200';
  const defaultLabel =
    type === 'mongo' ? 'MongoDB Atlas' : type === 'both' ? 'MySQL + MongoDB Atlas' : 'MySQL 8.0';
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      <Database className="h-3.5 w-3.5" />
      {label || defaultLabel}
    </span>
  );
}

export function AlertBanner({ alert, onClose }) {
  if (!alert) return null;
  const isErr = alert.type === 'error';
  return (
    <div
      className={`mb-4 rounded-lg border p-3.5 text-sm shadow-sm ${
        isErr
          ? 'border-red-300 bg-red-50 text-red-900'
          : 'border-emerald-300 bg-emerald-50 text-emerald-900'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {isErr ? (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          )}
          <div>
            {alert.source && (
              <div className="mb-1 inline-flex items-center gap-1.5 rounded bg-red-100 px-2 py-0.5 font-mono text-xs font-bold text-red-800">
                {alert.source} {alert.errno ? `• Error ${alert.errno}` : ''} {alert.sqlState ? `(SQLSTATE ${alert.sqlState})` : ''}
              </div>
            )}
            <p className="font-medium leading-snug">{alert.message}</p>
            {alert.detail && <p className="mt-1 font-mono text-xs opacity-80">{alert.detail}</p>}
          </div>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-xs font-semibold underline opacity-75 hover:opacity-100">
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

export function StatusPill({ status }) {
  const map = {
    Pending: 'bg-amber-100 text-amber-800',
    Confirmed: 'bg-sky-100 text-sky-800',
    Processing: 'bg-indigo-100 text-indigo-800',
    Completed: 'bg-emerald-100 text-emerald-800',
    Cancelled: 'bg-rose-100 text-rose-800',
    Paid: 'bg-emerald-100 text-emerald-800',
    Failed: 'bg-rose-100 text-rose-800'
  };
  return (
    <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${map[status] || 'bg-slate-100 text-slate-700'}`}>
      {status}
    </span>
  );
}
