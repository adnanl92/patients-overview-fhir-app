import { useState, useEffect } from 'react';
import { Sparkles, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import FhirErrorBanner from '@/components/FhirErrorBanner';
import { aiApi } from '@/lib/api';
import {
  getPatientName, formatGender, getPatientPhone,
  VITAL_CONFIGS, VITAL_ORDER,
  getConditionName, getConditionCode, getConditionStatus,
  getMedicationName, getMedicationStatus,
  getDocumentTitle, getDocumentDate, getDocumentAttachments, decodeBase64Utf8,
} from '@/lib/fhirUtils';

const trendOf = (series) => {
  if (!series || series.length < 2) return 'insufficient data';
  const first = series[0];
  const last  = series[series.length - 1];
  const fv = first.value ?? first.systolic;
  const lv = last.value  ?? last.systolic;
  if (fv == null || lv == null) return 'insufficient data';
  const diff = lv - fv;
  const pct  = (Math.abs(diff) / Math.max(Math.abs(fv), 1)) * 100;
  if (pct < 3) return 'stable';
  return diff > 0 ? 'increasing' : 'decreasing';
};

const buildContext = (patient, observations, conditions, medications, documents) => {
  const vitals = {};
  VITAL_ORDER.forEach(code => {
    const series = observations[code] || [];
    if (!series.length) return;
    const config = VITAL_CONFIGS[code];
    const latest = series[series.length - 1];
    vitals[config.name] = {
      latest: code === '55284-4'
        ? { systolic: latest.systolic, diastolic: latest.diastolic, unit: 'mmHg', date: latest.date }
        : { value: latest.value, unit: latest.unit || config.unit, date: latest.date },
      trend: trendOf(series),
      points: series.length,
    };
  });

  const noteExcerpts = documents.slice(0, 2).map(doc => {
    const att = getDocumentAttachments(doc).find(a => (a.contentType || '').startsWith('text/'));
    let excerpt = '';
    if (att?.data) excerpt = decodeBase64Utf8(att.data).slice(0, 1200);
    return { title: getDocumentTitle(doc), date: getDocumentDate(doc), excerpt };
  }).filter(n => n.excerpt);

  return {
    patient: {
      name: getPatientName(patient),
      gender: formatGender(patient?.gender),
      birthDate: patient?.birthDate || '',
      phone: getPatientPhone(patient) || '',
    },
    activeConditions: conditions
      .filter(c => getConditionStatus(c) === 'active')
      .map(c => ({ name: getConditionName(c), code: getConditionCode(c), onset: c.onsetDateTime || c.onsetPeriod?.start || '' })),
    otherConditions: conditions
      .filter(c => getConditionStatus(c) !== 'active')
      .slice(0, 8)
      .map(c => ({ name: getConditionName(c), status: getConditionStatus(c) })),
    medications: medications.map(m => ({ name: getMedicationName(m), status: getMedicationStatus(m), authoredOn: m.authoredOn || '' })),
    vitals,
    recentNoteExcerpts: noteExcerpts,
  };
};

export default function AISummaryCard({ patient, observations, conditions, medications, documents, autoGenerate = false }) {
  const [summary, setSummary]     = useState(null);
  const [generatedAt, setGenAt]   = useState(null);
  const [cached, setCached]       = useState(false);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);

  const generate = async (forceRefresh = false) => {
    if (!patient) return;
    setLoading(true);
    setError(null);
    try {
      const ctx  = buildContext(patient, observations, conditions, medications, documents);
      const data = await aiApi.patientSummary(patient.id, ctx, forceRefresh);
      setSummary(data.summary);
      setGenAt(data.generatedAt);
      setCached(!!data.cached);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  // Auto-generate on mount when requested (e.g., tab activated)
  useEffect(() => {
    if (autoGenerate && !summary && !loading && !error && patient) {
      generate(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoGenerate, patient?.id]);

  return (
    <div
      className="rounded-xl border border-violet-200 bg-gradient-to-br from-violet-50 via-indigo-50 to-blue-50 p-5 shadow-sm print:hidden"
      data-testid="ai-summary-card"
    >
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-violet-600 text-white flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">AI Clinical Summary</h3>
            <p className="text-xs text-slate-500">
              Gemini 3 Pro · synthesizes conditions, meds, vital trends & recent notes
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {summary ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() => generate(true)}
              disabled={loading}
              className="gap-2"
              data-testid="regenerate-summary-btn"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Regenerate
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={() => generate(false)}
              disabled={loading}
              className="gap-2 bg-violet-600 hover:bg-violet-700 text-white"
              data-testid="generate-summary-btn"
            >
              <Sparkles className="w-4 h-4" />
              {loading ? 'Generating...' : 'Generate summary'}
            </Button>
          )}
        </div>
      </div>

      <div className="mt-4">
        {error ? (
          <FhirErrorBanner title="Could not generate AI summary" error={error} testid="ai-summary-error-banner" />
        ) : loading && !summary ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-4 w-full bg-white/60" />)}
            <Skeleton className="h-4 w-3/4 bg-white/60" />
          </div>
        ) : summary ? (
          <>
            <p className="text-sm leading-relaxed text-slate-800" data-testid="ai-summary-text">
              {summary}
            </p>
            <p className="text-xs text-slate-500 mt-3">
              {cached ? 'Cached' : 'Generated'} on {new Date(generatedAt).toLocaleString()}
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-600">
            Click <span className="font-semibold">Generate summary</span> to get a one-paragraph clinical synopsis for this patient.
          </p>
        )}
      </div>
    </div>
  );
}
