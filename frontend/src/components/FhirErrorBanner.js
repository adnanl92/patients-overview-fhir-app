import { AlertTriangle, AlertCircle, Info, XCircle } from 'lucide-react';

const SEVERITY_STYLES = {
  fatal:       { wrap: 'bg-red-50 border-red-200 text-red-800',       icon: <XCircle className="w-5 h-5 text-red-600" />,       label: 'Fatal'   },
  error:       { wrap: 'bg-red-50 border-red-200 text-red-800',       icon: <AlertCircle className="w-5 h-5 text-red-600" />,   label: 'Error'   },
  warning:     { wrap: 'bg-amber-50 border-amber-200 text-amber-800', icon: <AlertTriangle className="w-5 h-5 text-amber-600" />, label: 'Warning' },
  information: { wrap: 'bg-blue-50 border-blue-200 text-blue-800',    icon: <Info className="w-5 h-5 text-blue-600" />,         label: 'Info'    },
};

const friendlyCode = (code) =>
  (code || '').replace(/-/g, ' ').replace(/^./, c => c.toUpperCase());

export default function FhirErrorBanner({ title, error, outcome, className = '', testid = 'fhir-error-banner' }) {
  // Accept either an Error (with .outcome) or a raw OperationOutcome
  const oo = outcome || error?.outcome || null;
  const issues = oo?.issue?.length ? oo.issue : null;
  const status = error?.status;
  const fallbackMsg = error?.message || 'An error occurred';

  // No OperationOutcome — render a simple banner using the error message
  if (!issues) {
    const sev = SEVERITY_STYLES.error;
    const showMsg = fallbackMsg && fallbackMsg !== `HTTP ${status}`;
    return (
      <div
        className={`rounded-xl border px-4 py-3 flex items-start gap-3 ${sev.wrap} ${className}`}
        data-testid={testid}
      >
        {sev.icon}
        <div className="flex-1 min-w-0">
          <p className="font-semibold">
            {title || 'Request failed'}
            {status ? <span className="ml-2 text-xs font-mono opacity-75">HTTP {status}</span> : null}
          </p>
          {showMsg && <p className="text-sm mt-0.5 break-words">{fallbackMsg}</p>}
        </div>
      </div>
    );
  }

  // Render the highest-severity style as the wrapper
  const topSev = issues[0]?.severity || 'error';
  const sev = SEVERITY_STYLES[topSev] || SEVERITY_STYLES.error;

  return (
    <div
      className={`rounded-xl border px-4 py-3 ${sev.wrap} ${className}`}
      data-testid={testid}
    >
      <div className="flex items-start gap-3">
        {sev.icon}
        <div className="flex-1 min-w-0">
          <p className="font-semibold">
            {title || 'FHIR server returned an issue'}
            {status ? <span className="ml-2 text-xs font-mono opacity-75">HTTP {status}</span> : null}
          </p>
          <ul className="mt-2 space-y-2">
            {issues.map((iss, i) => (
              <li key={i} className="text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full bg-white/60 border border-current/20 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide">
                    {iss.severity || 'error'}
                  </span>
                  {iss.code && (
                    <span className="inline-flex items-center rounded-full bg-white/60 border border-current/20 px-2 py-0.5 text-xs font-mono">
                      {friendlyCode(iss.code)}
                    </span>
                  )}
                </div>
                {(iss.details?.text || iss.diagnostics) && (
                  <p className="mt-1 break-words">
                    {iss.details?.text || iss.diagnostics}
                  </p>
                )}
                {iss.details?.text && iss.diagnostics && iss.details.text !== iss.diagnostics && (
                  <p className="mt-1 text-xs opacity-80 break-words">{iss.diagnostics}</p>
                )}
                {(iss.location?.length || iss.expression?.length) ? (
                  <p className="mt-1 text-xs font-mono opacity-75 break-words">
                    at {(iss.location || iss.expression).join(', ')}
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
