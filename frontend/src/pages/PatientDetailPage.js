import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Edit, BarChart2, Table, CheckCircle, User, Calendar, Phone, Trash2, Download, Printer, Thermometer } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { fhirApi, activityApi } from '@/lib/api';
import {
  getPatientName, getPatientInitials, getAvatarColor, formatGender, getPatientPhone,
  parseObservations, VITAL_CONFIGS, VITAL_ORDER,
  getConditionName, getConditionCode, getConditionStatus,
  getMedicationName, getMedicationStatus, formatDate,
} from '@/lib/fhirUtils';

const GENDER_SYMBOL = { male: '♂', female: '♀', other: '⚥', unknown: '?' };
const GENDER_COLOR  = { male: 'text-blue-600', female: 'text-purple-600', other: 'text-slate-500', unknown: 'text-slate-400' };

// ─── Temperature helpers ─────────────────────────────────────────────────────
const celToFahr = (c) => Math.round((c * 9 / 5 + 32) * 10) / 10;
const isTempCode = (code) => code === '8310-5';

function applyTempUnit(value, unit, code, tempUnit) {
  if (!isTempCode(code) || value === undefined || value === null) return { val: value, unit };
  const isCel = unit === 'Cel' || unit === '°C' || unit === 'C' || !unit;
  if (tempUnit === 'F' && isCel) return { val: celToFahr(value), unit: '°F' };
  return { val: Math.round(value * 10) / 10, unit: '°C' };
}

// ─── Vital summary card ──────────────────────────────────────────────────────
function VitalSummaryCard({ code, data, tempUnit }) {
  const config = VITAL_CONFIGS[code];
  const latest = data?.length ? data[data.length - 1] : null;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm" data-testid={`vital-card-${code}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">{config.name}</p>
      {!latest ? (
        <p className="text-sm text-slate-400">No data</p>
      ) : code === '55284-4' ? (
        <>
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-900">{latest.systolic ?? '—'}</span>
            <span className="text-slate-400 text-xl mx-1">/</span>
            <span className="text-3xl font-bold text-slate-900">{latest.diastolic ?? '—'}</span>
            <span className="text-sm text-slate-500 ml-1">mmHg</span>
          </div>
          <div className="flex gap-3 mt-1">
            <span className="text-xs text-slate-400">Systolic</span>
            <span className="text-xs text-slate-400">Diastolic</span>
          </div>
        </>
      ) : (() => {
        const { val, unit } = applyTempUnit(latest.value, latest.unit, code, tempUnit);
        return (
          <div className="flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-900">{val ?? '—'}</span>
            <span className="text-sm text-slate-500 ml-1">{unit || config.unit}</span>
          </div>
        );
      })()}
      {latest?.date && (
        <p className="text-xs text-slate-400 mt-2">{formatDate(latest.date)}</p>
      )}
    </div>
  );
}

// ─── Vital line chart ────────────────────────────────────────────────────────
function VitalChart({ code, data, tempUnit }) {
  const config = VITAL_CONFIGS[code];
  if (!data || data.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
        <p className="text-sm font-semibold text-slate-700 mb-2">{config.name}</p>
        <div className="h-32 flex items-center justify-center text-slate-400 text-sm">No data available</div>
      </div>
    );
  }

  const chartData = data.map(d => {
    const base = {
      date: d.date ? new Date(d.date).toLocaleDateString('en-US', { month: 'short', day: '2-digit' }) : '?',
    };
    if (code === '55284-4') {
      return { ...base, systolic: d.systolic, diastolic: d.diastolic };
    }
    const { val } = applyTempUnit(d.value, d.unit, code, tempUnit);
    return { ...base, value: val };
  });

  const displayUnit = isTempCode(code)
    ? (tempUnit === 'F' ? '°F' : '°C')
    : (config.unit);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm" data-testid={`vital-chart-${code}`}>
      <p className="text-sm font-semibold text-slate-700 mb-4">
        {config.name}
        <span className="ml-2 text-xs font-normal text-slate-400">({displayUnit})</span>
      </p>
      <ResponsiveContainer width="100%" height={160}>
        <LineChart data={chartData} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
          <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
          <Tooltip contentStyle={{ borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '12px' }} />
          {code === '55284-4' ? (
            <>
              <Legend wrapperStyle={{ fontSize: 11 }} />
              <Line type="monotone" dataKey="systolic" name="Systolic" stroke="#EF4444" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
              <Line type="monotone" dataKey="diastolic" name="Diastolic" stroke="#3B82F6" strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
            </>
          ) : (
            <Line type="monotone" dataKey="value" stroke={config.color} strokeWidth={2} dot={false} activeDot={{ r: 5 }} />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// ─── Vitals table ────────────────────────────────────────────────────────────
function VitalsTable({ observations, tempUnit }) {
  const rows = [];
  VITAL_ORDER.forEach(code => {
    const config = VITAL_CONFIGS[code];
    const data   = observations[code] || [];
    data.forEach(d => {
      if (code === '55284-4') {
        rows.push({ date: d.date, name: config.name, value: `${d.systolic ?? '—'} / ${d.diastolic ?? '—'}`, unit: 'mmHg' });
      } else {
        const { val, unit } = applyTempUnit(d.value, d.unit, code, tempUnit);
        rows.push({ date: d.date, name: config.name, value: val ?? '—', unit: unit || config.unit });
      }
    });
  });
  rows.sort((a, b) => new Date(b.date) - new Date(a.date));

  if (rows.length === 0) return <div className="py-10 text-center text-slate-400">No vitals recorded</div>;

  return (
    <div className="overflow-x-auto" data-testid="vitals-table">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/50">
            {['Date', 'Vital', 'Value', 'Unit'].map(h => (
              <th key={h} className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-slate-100 hover:bg-slate-50">
              <td className="px-4 py-3 text-slate-600">{formatDate(r.date)}</td>
              <td className="px-4 py-3 font-medium text-slate-900">{r.name}</td>
              <td className="px-4 py-3 text-slate-900">{String(r.value)}</td>
              <td className="px-4 py-3 text-slate-500">{r.unit}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────
const STATUS_STYLES = {
  active:     'bg-green-100 text-green-800 border border-green-200',
  resolved:   'bg-slate-100 text-slate-700 border border-slate-200',
  inactive:   'bg-slate-100 text-slate-600 border border-slate-200',
  completed:  'bg-blue-50 text-blue-700 border border-blue-200',
  stopped:    'bg-red-50 text-red-700 border border-red-200',
  recurrence: 'bg-amber-50 text-amber-700 border border-amber-200',
  unknown:    'bg-slate-100 text-slate-500 border border-slate-200',
};

function StatusBadge({ status }) {
  const s = (status || 'unknown').toLowerCase();
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[s] || STATUS_STYLES.unknown}`}>
      <CheckCircle className="w-3 h-3" />
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
}

// ─── CSV Export ───────────────────────────────────────────────────────────────
function buildCSV(patient, observations, conditions, medications, tempUnit) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [];

  rows.push(['PATIENT EXPORT']);
  rows.push(['Name',          getPatientName(patient)]);
  rows.push(['Gender',        formatGender(patient?.gender)]);
  rows.push(['Date of Birth', patient?.birthDate || '']);
  rows.push(['Phone',         getPatientPhone(patient) || '']);
  rows.push([]);

  rows.push(['VITALS (LATEST)']);
  rows.push(['Vital', 'Value', 'Unit', 'Date']);
  VITAL_ORDER.forEach(code => {
    const config = VITAL_CONFIGS[code];
    const data   = observations[code] || [];
    if (!data.length) return;
    const latest = data[data.length - 1];
    if (code === '55284-4') {
      rows.push([config.name, `${latest.systolic ?? ''}/${latest.diastolic ?? ''}`, 'mmHg', formatDate(latest.date)]);
    } else {
      const { val, unit } = applyTempUnit(latest.value, latest.unit, code, tempUnit);
      rows.push([config.name, val ?? '', unit || config.unit, formatDate(latest.date)]);
    }
  });
  rows.push([]);

  rows.push(['CONDITIONS']);
  rows.push(['Condition', 'Code', 'Onset Date', 'Status']);
  conditions.forEach(c => {
    rows.push([getConditionName(c), getConditionCode(c), formatDate(c.onsetDateTime || c.onsetPeriod?.start || ''), getConditionStatus(c)]);
  });
  rows.push([]);

  rows.push(['MEDICATIONS']);
  rows.push(['Medication', 'Status', 'Authored On']);
  medications.forEach(m => {
    rows.push([getMedicationName(m), getMedicationStatus(m), formatDate(m.authoredOn || '')]);
  });

  return rows.map(r => r.map(q).join(',')).join('\n');
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function PatientDetailPage() {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [patient, setPatient]         = useState(null);
  const [observations, setObs]        = useState({});
  const [conditions, setConditions]   = useState([]);
  const [medications, setMedications] = useState([]);

  const [loadingPatient, setLoadingPatient] = useState(true);
  const [loadingObs, setLoadingObs]         = useState(true);
  const [loadingCond, setLoadingCond]       = useState(true);
  const [loadingMeds, setLoadingMeds]       = useState(true);
  const [patientError, setPatientError]     = useState(null);

  const [vitalsView, setVitalsView]           = useState('charts');
  const [tempUnit, setTempUnit]               = useState('C');  // 'C' | 'F'
  const [conditionFilter, setConditionFilter] = useState('all');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting]                 = useState(false);

  useEffect(() => {
    fhirApi.getPatient(id)
      .then(p => setPatient(p))
      .catch(err => setPatientError(err.message || 'Failed to load patient'))
      .finally(() => setLoadingPatient(false));

    fhirApi.getObservations(id)
      .then(bundle => setObs(parseObservations(bundle)))
      .catch(() => setObs({}))
      .finally(() => setLoadingObs(false));

    fhirApi.getConditions(id)
      .then(bundle => setConditions((bundle.entry || []).map(e => e.resource).filter(Boolean)))
      .catch(() => setConditions([]))
      .finally(() => setLoadingCond(false));

    fhirApi.getMedications(id)
      .then(bundle => setMedications((bundle.entry || []).map(e => e.resource).filter(Boolean)))
      .catch(() => setMedications([]))
      .finally(() => setLoadingMeds(false));
  }, [id]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await fhirApi.deletePatient(id);
      activityApi.log('delete', getPatientName(patient), id);
      navigate('/');
    } catch (err) {
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  const handleExportCSV = () => {
    if (!patient) return;
    const csv  = buildCSV(patient, observations, conditions, medications, tempUnit);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href     = url;
    a.download = `patient_${getPatientName(patient).replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => window.print();

  // Filtered conditions
  const filteredConditions = conditionFilter === 'all'
    ? conditions
    : conditions.filter(c => getConditionStatus(c) === conditionFilter);

  // Unique statuses for filter dropdown
  const conditionStatuses = [...new Set(conditions.map(c => getConditionStatus(c)))].sort();

  if (loadingPatient) {
    return (
      <div className="p-8 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (patientError) {
    return (
      <div className="p-8 text-center">
        <p className="text-red-500">{patientError}</p>
        <button onClick={() => navigate('/')} className="mt-3 text-sm text-blue-600 hover:underline">
          Back to patients
        </button>
      </div>
    );
  }

  const name     = getPatientName(patient);
  const initials = getPatientInitials(patient);
  const color    = getAvatarColor(name);
  const gender   = patient?.gender || 'unknown';
  const phone    = getPatientPhone(patient);

  return (
    <div className="p-8 space-y-8" data-testid="patient-detail-page">
      {/* Breadcrumb + header */}
      <div className="flex items-start justify-between print:hidden">
        <div>
          <nav className="flex items-center gap-1.5 text-sm text-slate-500 mb-3">
            <Link to="/" className="text-blue-600 hover:underline" data-testid="breadcrumb-patients">Patients</Link>
            <span>/</span>
            <span className="text-slate-700 font-medium">{name}</span>
          </nav>
          <h1 className="text-3xl font-bold text-slate-900">Patient Details</h1>
          <p className="text-sm text-slate-500 mt-1">View the patient's clinical summary from the FHIR server.</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <Button variant="outline" onClick={handleExportCSV} className="gap-2" data-testid="export-csv-btn">
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
          <Button variant="outline" onClick={handlePrint} className="gap-2" data-testid="print-btn">
            <Printer className="w-4 h-4" />
            Print / PDF
          </Button>
          <Button variant="outline" onClick={() => navigate(`/patient/${id}/edit`)} className="gap-2" data-testid="edit-patient-btn">
            <Edit className="w-4 h-4" />
            Edit
          </Button>
          <Button
            variant="outline"
            onClick={() => setShowDeleteDialog(true)}
            className="gap-2 border-red-200 text-red-600 hover:bg-red-50"
            data-testid="delete-patient-btn"
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </Button>
          <Button variant="outline" onClick={() => navigate('/')} className="gap-2" data-testid="back-to-patients-btn">
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>
        </div>
      </div>

      {/* Print header (only visible when printing) */}
      <div className="hidden print:block mb-4">
        <h1 className="text-2xl font-bold">Patient Export — {name}</h1>
        <p className="text-sm text-slate-500">Generated: {new Date().toLocaleString()}</p>
      </div>

      {/* Demographics card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6" data-testid="demographics-card">
        <div className="flex items-center gap-4 mb-6">
          <div className={`w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold shrink-0 ${color}`}>
            {initials}
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-900">{name}</h2>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-0 divide-x divide-slate-100 border border-slate-100 rounded-lg overflow-hidden">
          {[
            { label: 'Full name',      icon: <User className="w-4 h-4 text-slate-400" />,                                      value: name,                    testid: 'demo-fullname'  },
            { label: 'Gender',         icon: <span className={`text-base ${GENDER_COLOR[gender]}`}>{GENDER_SYMBOL[gender]}</span>, value: formatGender(gender),   testid: 'demo-gender'    },
            { label: 'Date of birth',  icon: <Calendar className="w-4 h-4 text-slate-400" />,                                  value: patient?.birthDate || '—', testid: 'demo-birthdate' },
            { label: 'Phone number',   icon: <Phone className="w-4 h-4 text-slate-400" />,                                     value: phone || '—',             testid: 'demo-phone'     },
          ].map(({ label, icon, value, testid }) => (
            <div key={label} className="p-4">
              <p className="text-xs text-slate-400 mb-1">{label}</p>
              <div className="flex items-center gap-2" data-testid={testid}>
                {icon}
                <span className="text-sm font-medium text-slate-900">{value}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Vitals section */}
      <section data-testid="vitals-section">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Vital signs</h2>
            <p className="text-sm text-slate-500 mt-0.5">Latest recorded vital measurements from the FHIR server.</p>
          </div>
          {/* Temperature unit toggle */}
          <div className="flex items-center gap-2 print:hidden">
            <Thermometer className="w-4 h-4 text-slate-400" />
            <span className="text-sm text-slate-500">Temperature:</span>
            <div className="flex rounded-lg border border-slate-200 overflow-hidden text-sm">
              {['C', 'F'].map(u => (
                <button
                  key={u}
                  onClick={() => setTempUnit(u)}
                  className={`px-3 py-1.5 font-medium transition-colors ${
                    tempUnit === u
                      ? 'bg-blue-600 text-white'
                      : 'bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                  data-testid={`temp-unit-${u}`}
                >
                  °{u}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loadingObs ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[...Array(8)].map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {VITAL_ORDER.map(code => (
              <VitalSummaryCard key={code} code={code} data={observations[code]} tempUnit={tempUnit} />
            ))}
          </div>
        )}

        {/* Chart / Table toggle */}
        <div className="flex items-center gap-2 mb-4 print:hidden">
          {[
            { key: 'charts', icon: <BarChart2 className="w-4 h-4" />, label: 'Chart view',  testid: 'vitals-chart-toggle' },
            { key: 'table',  icon: <Table className="w-4 h-4" />,     label: 'Table view', testid: 'vitals-table-toggle' },
          ].map(({ key, icon, label, testid }) => (
            <button
              key={key}
              onClick={() => setVitalsView(key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                vitalsView === key
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
              data-testid={testid}
            >
              {icon} {label}
            </button>
          ))}
        </div>

        {loadingObs ? (
          <Skeleton className="h-64 w-full rounded-xl" />
        ) : vitalsView === 'charts' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {VITAL_ORDER.map(code => (
              <VitalChart key={code} code={code} data={observations[code] || []} tempUnit={tempUnit} />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <VitalsTable observations={observations} tempUnit={tempUnit} />
          </div>
        )}
      </section>

      {/* Conditions */}
      <section data-testid="conditions-section">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-xl font-bold text-slate-900">Conditions</h2>
              <span className="text-sm font-semibold text-green-700 bg-green-100 border border-green-200 rounded-full px-2.5 py-0.5">
                {conditions.filter(c => getConditionStatus(c) === 'active').length} active
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-0.5">Conditions recorded for the patient.</p>
          </div>
          {/* Filter by status */}
          {conditionStatuses.length > 0 && (
            <div className="flex items-center gap-2 print:hidden">
              <span className="text-sm text-slate-500">Filter:</span>
              <Select value={conditionFilter} onValueChange={setConditionFilter}>
                <SelectTrigger className="w-40 h-8 text-sm" data-testid="condition-filter-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  {conditionStatuses.map(s => (
                    <SelectItem key={s} value={s}>
                      {s.charAt(0).toUpperCase() + s.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loadingCond ? (
            <div className="p-6 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : filteredConditions.length === 0 ? (
            <div className="py-10 text-center text-slate-400">
              {conditions.length === 0 ? 'No conditions recorded' : `No conditions with status "${conditionFilter}"`}
            </div>
          ) : (
            <table className="w-full text-sm" data-testid="conditions-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  {['Condition', 'Code', 'Onset date', 'Clinical status'].map(h => (
                    <th key={h} className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredConditions.map((cond, i) => (
                  <tr key={cond.id || i} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium text-slate-900">{getConditionName(cond)}</td>
                    <td className="px-6 py-4 text-slate-500 font-mono text-xs">{getConditionCode(cond)}</td>
                    <td className="px-6 py-4 text-slate-600">{formatDate(cond.onsetDateTime || cond.onsetPeriod?.start || '')}</td>
                    <td className="px-6 py-4"><StatusBadge status={getConditionStatus(cond)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Medications */}
      <section data-testid="medications-section">
        <div className="mb-4">
          <h2 className="text-xl font-bold text-slate-900">Current medications</h2>
          <p className="text-sm text-slate-500 mt-0.5">Active medication requests from the FHIR server.</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          {loadingMeds ? (
            <div className="p-6 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : medications.length === 0 ? (
            <div className="py-10 text-center text-slate-400">No medications recorded</div>
          ) : (
            <table className="w-full text-sm" data-testid="medications-table">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  {['Medication', 'Status', 'Authored on'].map(h => (
                    <th key={h} className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {medications.map((med, i) => (
                  <tr key={med.id || i} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-6 py-4 font-medium text-slate-900">{getMedicationName(med)}</td>
                    <td className="px-6 py-4"><StatusBadge status={getMedicationStatus(med)} /></td>
                    <td className="px-6 py-4 text-slate-600">{formatDate(med.authoredOn || '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Delete confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete patient?</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to permanently delete{' '}
              <span className="font-semibold text-slate-900">{name}</span>{' '}
              from the FHIR server. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="delete-dialog-cancel">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="delete-dialog-confirm"
            >
              {deleting ? 'Deleting...' : 'Delete patient'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
