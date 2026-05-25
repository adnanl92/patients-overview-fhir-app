import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Edit, BarChart2, Table, CheckCircle, User, Calendar, Phone, Trash2, Download, Printer, Thermometer, FileText, Pill, Activity, ExternalLink, AlertTriangle, ArrowUp, ArrowDown, Sparkles, ShieldAlert } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { jsPDF } from 'jspdf';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  Tooltip as UITooltip, TooltipContent, TooltipProvider, TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import FhirErrorBanner from '@/components/FhirErrorBanner';
import AISummaryCard from '@/components/AISummaryCard';
import { fhirApi, activityApi } from '@/lib/api';
import {
  getPatientName, getPatientInitials, getAvatarColor, formatGender, getPatientPhone,
  parseObservations, VITAL_CONFIGS, VITAL_ORDER, VITAL_RANGES, checkVitalRange,
  getConditionName, getConditionCode, getConditionStatus,
  getMedicationName, getMedicationStatus, formatDate,
  getDocumentTitle, getDocumentDate, getDocumentStatus, getDocumentAttachments, decodeBase64Utf8,
  getAllergyName, getAllergyCode, getAllergyCriticality, getAllergyClinicalStatus,
  getAllergyReactions, getAllergyRecordedDate, isDrugAllergy,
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
const RANGE_STYLES = {
  high:    { card: 'border-red-300 bg-red-50/30',     pill: 'bg-red-100 text-red-700 border-red-200',     icon: <ArrowUp className="w-3 h-3" />,   text: 'text-red-700'   },
  low:     { card: 'border-amber-300 bg-amber-50/30', pill: 'bg-amber-100 text-amber-700 border-amber-200', icon: <ArrowDown className="w-3 h-3" />, text: 'text-amber-700' },
  normal:  { card: 'border-slate-200',                pill: 'bg-emerald-50 text-emerald-700 border-emerald-200', icon: <CheckCircle className="w-3 h-3" />, text: 'text-slate-900' },
  unknown: { card: 'border-slate-200',                pill: '',                                            icon: null,                              text: 'text-slate-900' },
};

function VitalSummaryCard({ code, data, tempUnit }) {
  const config = VITAL_CONFIGS[code];
  const latest = data?.length ? data[data.length - 1] : null;

  let rangeStatus = { status: 'unknown' };
  if (latest) {
    if (code === '55284-4') {
      rangeStatus = checkVitalRange(code, { systolic: latest.systolic, diastolic: latest.diastolic });
    } else if (VITAL_RANGES[code]) {
      const { val, unit } = applyTempUnit(latest.value, latest.unit, code, tempUnit);
      rangeStatus = checkVitalRange(code, val, { unit });
    }
  }
  const style = RANGE_STYLES[rangeStatus.status] || RANGE_STYLES.unknown;

  return (
    <div
      className={`rounded-xl border p-4 shadow-sm ${style.card}`}
      data-testid={`vital-card-${code}`}
      data-range-status={rangeStatus.status}
    >
      <div className="flex items-start justify-between mb-3 gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{config.name}</p>
        {(rangeStatus.status === 'high' || rangeStatus.status === 'low') && (
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${style.pill}`}
            data-testid={`vital-alert-${code}`}
            title={rangeStatus.message}
          >
            {style.icon}
            {rangeStatus.status === 'high' ? 'HIGH' : 'LOW'}
          </span>
        )}
      </div>
      {!latest ? (
        <p className="text-sm text-slate-400">No data</p>
      ) : code === '55284-4' ? (
        <>
          <div className="flex items-baseline gap-1">
            <span className={`text-3xl font-bold ${style.text}`}>{latest.systolic ?? '—'}</span>
            <span className="text-slate-400 text-xl mx-1">/</span>
            <span className={`text-3xl font-bold ${style.text}`}>{latest.diastolic ?? '—'}</span>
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
            <span className={`text-3xl font-bold ${style.text}`}>{val ?? '—'}</span>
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
  const [documents, setDocuments]     = useState([]);
  const [allergies, setAllergies]     = useState([]);

  const [loadingPatient, setLoadingPatient] = useState(true);
  const [loadingObs, setLoadingObs]         = useState(true);
  const [loadingCond, setLoadingCond]       = useState(true);
  const [loadingMeds, setLoadingMeds]       = useState(true);
  const [loadingDocs, setLoadingDocs]       = useState(true);
  const [loadingAllergies, setLoadingAllergies] = useState(true);
  const [patientError, setPatientError]     = useState(null);
  const [obsError, setObsError]             = useState(null);
  const [condError, setCondError]           = useState(null);
  const [medsError, setMedsError]           = useState(null);
  const [docsError, setDocsError]           = useState(null);
  const [allergiesError, setAllergiesError] = useState(null);

  const [vitalsView, setVitalsView]             = useState('charts');
  const [tempUnit, setTempUnit]                 = useState('C');  // 'C' | 'F'
  const [conditionFilter, setConditionFilter]   = useState('all');
  const [medicationFilter, setMedicationFilter] = useState('all');
  const [clinicalTab, setClinicalTab]           = useState('conditions'); // conditions | medications | notes | allergies | ai
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting]                 = useState(false);
  const [activeNote, setActiveNote]             = useState(null); // { doc, text, error }
  const [noteLoading, setNoteLoading]           = useState(false);

  useEffect(() => {
    fhirApi.getPatient(id)
      .then(p => setPatient(p))
      .catch(err => setPatientError(err))
      .finally(() => setLoadingPatient(false));

    fhirApi.getObservations(id)
      .then(bundle => { setObs(parseObservations(bundle)); setObsError(null); })
      .catch(err => { setObs({}); setObsError(err); })
      .finally(() => setLoadingObs(false));

    fhirApi.getConditions(id)
      .then(bundle => { setConditions((bundle.entry || []).map(e => e.resource).filter(Boolean)); setCondError(null); })
      .catch(err => { setConditions([]); setCondError(err); })
      .finally(() => setLoadingCond(false));

    fhirApi.getMedications(id)
      .then(bundle => { setMedications((bundle.entry || []).map(e => e.resource).filter(Boolean)); setMedsError(null); })
      .catch(err => { setMedications([]); setMedsError(err); })
      .finally(() => setLoadingMeds(false));

    fhirApi.getDocuments(id)
      .then(bundle => { setDocuments((bundle.entry || []).map(e => e.resource).filter(Boolean)); setDocsError(null); })
      .catch(err => { setDocuments([]); setDocsError(err); })
      .finally(() => setLoadingDocs(false));

    fhirApi.getAllergies(id)
      .then(bundle => { setAllergies((bundle.entry || []).map(e => e.resource).filter(Boolean)); setAllergiesError(null); })
      .catch(err => { setAllergies([]); setAllergiesError(err); })
      .finally(() => setLoadingAllergies(false));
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

  const handlePrint = () => {
    if (!patient) return;
    const name = getPatientName(patient);
    const doc  = new jsPDF({ unit: 'pt', format: 'letter' });
    const M    = 40;        // margin
    let y      = M;
    const W    = doc.internal.pageSize.getWidth();
    const H    = doc.internal.pageSize.getHeight();

    const ensureSpace = (needed = 20) => {
      if (y + needed > H - M) {
        doc.addPage();
        y = M;
      }
    };
    const heading = (text, size = 16) => {
      ensureSpace(size + 10);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(size);
      doc.setTextColor(15, 23, 42);
      doc.text(text, M, y);
      y += size + 4;
    };
    const subheading = (text) => {
      ensureSpace(20);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11);
      doc.setTextColor(71, 85, 105);
      doc.text(text, M, y);
      y += 14;
    };
    const line = (text, opts = {}) => {
      ensureSpace(14);
      doc.setFont('helvetica', opts.bold ? 'bold' : 'normal');
      doc.setFontSize(opts.size || 10);
      doc.setTextColor(opts.color || 51);
      const wrapped = doc.splitTextToSize(text, W - 2 * M);
      doc.text(wrapped, M, y);
      y += wrapped.length * 12;
    };
    const divider = () => {
      ensureSpace(10);
      doc.setDrawColor(226, 232, 240);
      doc.line(M, y, W - M, y);
      y += 10;
    };

    // Header
    heading(`Patient Summary — ${name}`, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, M, y);
    y += 18;
    divider();

    // Demographics
    subheading('Demographics');
    line(`Name: ${name}`);
    line(`Gender: ${formatGender(patient?.gender)}`);
    line(`Date of birth: ${patient?.birthDate || '—'}`);
    line(`Phone: ${getPatientPhone(patient) || '—'}`);
    y += 6;
    divider();

    // Vitals
    subheading('Latest vitals');
    let anyVital = false;
    VITAL_ORDER.forEach(code => {
      const config = VITAL_CONFIGS[code];
      const series = observations[code] || [];
      if (!series.length) return;
      anyVital = true;
      const latest = series[series.length - 1];
      if (code === '55284-4') {
        line(`${config.name}: ${latest.systolic ?? '—'}/${latest.diastolic ?? '—'} mmHg  (${formatDate(latest.date)})`);
      } else {
        const { val, unit } = applyTempUnit(latest.value, latest.unit, code, tempUnit);
        const rangeS = checkVitalRange(code, val, { unit });
        const flag   = rangeS.status === 'high' ? '  [HIGH]' : rangeS.status === 'low' ? '  [LOW]' : '';
        line(`${config.name}: ${val ?? '—'} ${unit || config.unit}${flag}  (${formatDate(latest.date)})`);
      }
    });
    if (!anyVital) line('No vital signs recorded', { color: 150 });
    y += 6;
    divider();

    // Conditions
    subheading(`Conditions (${conditions.length})`);
    if (conditions.length === 0) {
      line('No conditions recorded', { color: 150 });
    } else {
      conditions.forEach(c => {
        line(`• ${getConditionName(c)} — ${getConditionStatus(c)} (${formatDate(c.onsetDateTime || c.onsetPeriod?.start || '')})`);
      });
    }
    y += 6;
    divider();

    // Medications
    subheading(`Current medications (${medications.length})`);
    if (medications.length === 0) {
      line('No medications recorded', { color: 150 });
    } else {
      medications.forEach(m => {
        line(`• ${getMedicationName(m)} — ${getMedicationStatus(m)} (${formatDate(m.authoredOn || '')})`);
      });
    }
    y += 6;
    divider();

    // Drug allergies
    const drugAllergies = allergies.filter(isDrugAllergy);
    subheading(`Drug allergies (${drugAllergies.length})`);
    if (drugAllergies.length === 0) {
      line('No drug allergies recorded', { color: 150 });
    } else {
      drugAllergies.forEach(a => {
        const reactions = getAllergyReactions(a).join(', ');
        line(`• ${getAllergyName(a)} — ${getAllergyCriticality(a)}${reactions ? ` (${reactions})` : ''}`);
      });
    }

    doc.save(`patient_${name.replace(/\s+/g, '_')}.pdf`);
  };

  // Open a clinical note in dialog. Resolves attachment data inline or via Binary fetch.
  const openNote = async (doc) => {
    setActiveNote({ doc, text: '', error: null, contentType: null, url: null });
    const attachments = getDocumentAttachments(doc);
    if (attachments.length === 0) {
      setActiveNote({ doc, text: '', error: new Error('This note has no attachment content.'), contentType: null, url: null });
      return;
    }
    // Pick first text attachment if available, else first
    const att = attachments.find(a => (a.contentType || '').startsWith('text/')) || attachments[0];

    // Inline base64 data
    if (att.data) {
      const decoded = decodeBase64Utf8(att.data);
      setActiveNote({ doc, text: decoded, error: null, contentType: att.contentType, url: null });
      return;
    }
    // URL — try to fetch Binary via proxy if it's a Binary/{id} reference
    if (att.url) {
      const binaryMatch = att.url.match(/(?:^|\/)Binary\/([^/?#]+)/);
      if (binaryMatch) {
        setNoteLoading(true);
        try {
          const bin = await fhirApi.getBinary(binaryMatch[1]);
          const decoded = bin?.data ? decodeBase64Utf8(bin.data) : '';
          setActiveNote({ doc, text: decoded, error: decoded ? null : new Error('Binary returned no decodable text content.'), contentType: bin?.contentType || att.contentType, url: att.url });
        } catch (err) {
          setActiveNote({ doc, text: '', error: err, contentType: att.contentType, url: att.url });
        } finally {
          setNoteLoading(false);
        }
        return;
      }
      // External URL — just expose it for "Open" button
      setActiveNote({ doc, text: '', error: null, contentType: att.contentType, url: att.url });
      return;
    }
    setActiveNote({ doc, text: '', error: new Error('Attachment has no inline data or URL.'), contentType: att.contentType, url: null });
  };

  // Filtered conditions
  const filteredConditions = conditionFilter === 'all'
    ? conditions
    : conditions.filter(c => getConditionStatus(c) === conditionFilter);

  // Filtered medications
  const filteredMedications = medicationFilter === 'all'
    ? medications
    : medications.filter(m => getMedicationStatus(m) === medicationFilter);

  // Unique statuses for filter dropdowns
  const conditionStatuses  = [...new Set(conditions.map(c => getConditionStatus(c)))].sort();
  const medicationStatuses = [...new Set(medications.map(m => getMedicationStatus(m)))].sort();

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
      <div className="p-8 space-y-4">
        <FhirErrorBanner title="Failed to load patient" error={patientError} testid="patient-error-banner" />
        <button onClick={() => navigate('/')} className="text-sm text-blue-600 hover:underline">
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
            Download PDF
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

        {obsError && (
          <FhirErrorBanner title="Failed to load vitals" error={obsError} className="mb-4" testid="vitals-error-banner" />
        )}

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

      {/* Clinical sections — tabbed (Conditions / Medications / Clinical Notes) */}
      <section data-testid="clinical-section">
        <TooltipProvider delayDuration={200}>
          <div className="flex items-center gap-2 mb-4 flex-wrap print:hidden">
            {[
              { key: 'conditions',  icon: <Activity className="w-4 h-4" />,     label: 'Conditions',           count: conditions.length,  testid: 'tab-conditions',  tooltip: "Click to see patient's conditions" },
              { key: 'medications', icon: <Pill className="w-4 h-4" />,         label: 'Current Medications',  count: medications.length, testid: 'tab-medications', tooltip: "Click to see patient's current medications" },
              { key: 'notes',       icon: <FileText className="w-4 h-4" />,     label: 'Clinical Notes',       count: documents.length,   testid: 'tab-notes',       tooltip: "Click to see patient's clinical notes" },
              { key: 'allergies',   icon: <ShieldAlert className="w-4 h-4" />,  label: 'Drug Allergy',         count: allergies.filter(isDrugAllergy).length, testid: 'tab-allergies', tooltip: "Click to see patient's drug allergies" },
              { key: 'ai',          icon: <Sparkles className="w-4 h-4" />,     label: 'Generate AI Summary',  count: null,               testid: 'tab-ai',          tooltip: "Click to see patient's AI clinical summary" },
            ].map(({ key, icon, label, count, testid, tooltip }) => (
              <UITooltip key={key}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setClinicalTab(key)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border transition-colors ${
                      key === 'ai'
                        ? clinicalTab === key
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-violet-700 border-violet-200 hover:bg-violet-50'
                        : clinicalTab === key
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                    data-testid={testid}
                  >
                    {icon} {label}
                    {count !== null && (
                      <span className={`ml-1 inline-flex items-center justify-center min-w-[20px] h-5 rounded-full text-xs font-semibold px-1.5 ${
                        clinicalTab === key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-600'
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top" className="bg-slate-900 text-white">
                  {tooltip}
                </TooltipContent>
              </UITooltip>
            ))}
          </div>
        </TooltipProvider>

        {/* Conditions tab */}
        {clinicalTab === 'conditions' && (
          <div data-testid="conditions-section">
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

            {condError && (
              <FhirErrorBanner title="Failed to load conditions" error={condError} className="mb-4" testid="conditions-error-banner" />
            )}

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
          </div>
        )}

        {/* Medications tab */}
        {clinicalTab === 'medications' && (
          <div data-testid="medications-section">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Current medications</h2>
                <p className="text-sm text-slate-500 mt-0.5">Active medication requests from the FHIR server.</p>
              </div>
              {medicationStatuses.length > 0 && (
                <div className="flex items-center gap-2 print:hidden">
                  <span className="text-sm text-slate-500">Filter:</span>
                  <Select value={medicationFilter} onValueChange={setMedicationFilter}>
                    <SelectTrigger className="w-40 h-8 text-sm" data-testid="medication-filter-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      {medicationStatuses.map(s => (
                        <SelectItem key={s} value={s}>
                          {s.charAt(0).toUpperCase() + s.slice(1)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            {medsError && (
              <FhirErrorBanner title="Failed to load medications" error={medsError} className="mb-4" testid="medications-error-banner" />
            )}

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              {loadingMeds ? (
                <div className="p-6 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : filteredMedications.length === 0 ? (
                <div className="py-10 text-center text-slate-400">
                  {medications.length === 0 ? 'No medications recorded' : `No medications with status "${medicationFilter}"`}
                </div>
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
                    {filteredMedications.map((med, i) => (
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
          </div>
        )}

        {/* Clinical Notes tab */}
        {clinicalTab === 'notes' && (
          <div data-testid="notes-section">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-slate-900">Clinical notes</h2>
              <p className="text-sm text-slate-500 mt-0.5">DocumentReference records from the FHIR server. Click a note to view its content.</p>
            </div>

            {docsError && (
              <FhirErrorBanner title="Failed to load clinical notes" error={docsError} className="mb-4" testid="notes-error-banner" />
            )}

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              {loadingDocs ? (
                <div className="p-6 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : documents.length === 0 ? (
                <div className="py-10 text-center text-slate-400">No clinical notes recorded</div>
              ) : (
                <ul className="divide-y divide-slate-100" data-testid="notes-list">
                  {documents.map((doc, i) => (
                    <li key={doc.id || i} className="flex items-center justify-between gap-4 px-6 py-4 hover:bg-slate-50">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                          <FileText className="w-4 h-4 text-slate-400 shrink-0" />
                          <span className="font-medium text-slate-900 truncate">{getDocumentTitle(doc)}</span>
                          <StatusBadge status={getDocumentStatus(doc)} />
                        </div>
                        <p className="text-xs text-slate-500 mt-1 ml-7">{formatDate(getDocumentDate(doc))}</p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openNote(doc)}
                        className="gap-2 shrink-0"
                        data-testid={`view-note-btn-${doc.id || i}`}
                      >
                        <FileText className="w-4 h-4" />
                        View note
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Drug Allergy tab */}
        {clinicalTab === 'allergies' && (
          <div data-testid="allergies-section">
            <div className="mb-4">
              <h2 className="text-xl font-bold text-slate-900">Drug allergies</h2>
              <p className="text-sm text-slate-500 mt-0.5">Medication allergies (AllergyIntolerance, category=medication) recorded for the patient.</p>
            </div>

            {allergiesError && (
              <FhirErrorBanner title="Failed to load allergies" error={allergiesError} className="mb-4" testid="allergies-error-banner" />
            )}

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              {loadingAllergies ? (
                <div className="p-6 space-y-3">{[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
              ) : (() => {
                const drugAllergies = allergies.filter(isDrugAllergy);
                if (drugAllergies.length === 0) {
                  return <div className="py-10 text-center text-slate-400">No drug allergies recorded</div>;
                }
                return (
                  <table className="w-full text-sm" data-testid="allergies-table">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/50">
                        {['Allergen', 'Code', 'Criticality', 'Reactions', 'Status', 'Recorded'].map(h => (
                          <th key={h} className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {drugAllergies.map((a, i) => {
                        const crit = getAllergyCriticality(a);
                        const critColor =
                          crit === 'high'   ? 'bg-red-100 text-red-700 border-red-200' :
                          crit === 'low'    ? 'bg-amber-100 text-amber-700 border-amber-200' :
                                              'bg-slate-100 text-slate-600 border-slate-200';
                        return (
                          <tr key={a.id || i} className="border-b border-slate-100 hover:bg-slate-50">
                            <td className="px-6 py-4 font-medium text-slate-900 flex items-center gap-2">
                              <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                              {getAllergyName(a)}
                            </td>
                            <td className="px-6 py-4 text-slate-500 font-mono text-xs">{getAllergyCode(a)}</td>
                            <td className="px-6 py-4">
                              <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${critColor}`}>
                                {crit.charAt(0).toUpperCase() + crit.slice(1)}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-slate-600">{getAllergyReactions(a).join(', ') || '—'}</td>
                            <td className="px-6 py-4"><StatusBadge status={getAllergyClinicalStatus(a)} /></td>
                            <td className="px-6 py-4 text-slate-600">{formatDate(getAllergyRecordedDate(a))}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                );
              })()}
            </div>
          </div>
        )}

        {/* AI summary tab */}
        {clinicalTab === 'ai' && (
          <div data-testid="ai-summary-section">
            <AISummaryCard
              patient={patient}
              observations={observations}
              conditions={conditions}
              medications={medications}
              documents={documents}
              autoGenerate
            />
          </div>
        )}
      </section>

      {/* Clinical note dialog */}
      <Dialog open={!!activeNote} onOpenChange={(open) => { if (!open) setActiveNote(null); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col" data-testid="note-dialog">
          <DialogHeader>
            <DialogTitle>{activeNote ? getDocumentTitle(activeNote.doc) : 'Clinical note'}</DialogTitle>
            <DialogDescription>
              {activeNote?.doc ? formatDate(getDocumentDate(activeNote.doc)) : ''}
              {activeNote?.contentType ? <span className="ml-2 font-mono text-xs">{activeNote.contentType}</span> : null}
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-auto flex-1 -mx-6 px-6">
            {noteLoading ? (
              <div className="space-y-2 py-2">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-4 w-full" />)}</div>
            ) : activeNote?.error ? (
              <FhirErrorBanner title="Could not load note content" error={activeNote.error} testid="note-error-banner" />
            ) : activeNote?.text ? (
              <pre className="whitespace-pre-wrap break-words text-sm text-slate-800 font-sans" data-testid="note-content">
                {activeNote.text}
              </pre>
            ) : activeNote?.url ? (
              <p className="text-sm text-slate-500">
                This note is hosted at an external URL. Use the button below to open it.
              </p>
            ) : (
              <p className="text-sm text-slate-400">No content available.</p>
            )}
          </div>

          <DialogFooter>
            {activeNote?.url && !activeNote?.url.startsWith('Binary/') && (
              <Button asChild variant="outline" className="gap-2" data-testid="note-open-external-btn">
                <a href={activeNote.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="w-4 h-4" />
                  Open source
                </a>
              </Button>
            )}
            <Button onClick={() => setActiveNote(null)} data-testid="note-dialog-close">Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
