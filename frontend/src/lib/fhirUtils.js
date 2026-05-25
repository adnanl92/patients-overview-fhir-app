export const getPatientName = (patient) => {
  if (!patient?.name?.[0]) return 'Unknown';
  const name = patient.name[0];
  const given = (name.given || []).join(' ');
  const family = name.family || '';
  return `${given} ${family}`.trim() || 'Unknown';
};

export const getPatientInitials = (patient) => {
  const name = getPatientName(patient);
  const parts = name.split(' ').filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const AVATAR_COLORS = [
  'bg-blue-100 text-blue-700',
  'bg-green-100 text-green-700',
  'bg-purple-100 text-purple-700',
  'bg-pink-100 text-pink-700',
  'bg-amber-100 text-amber-700',
  'bg-red-100 text-red-700',
  'bg-teal-100 text-teal-700',
];

export const getAvatarColor = (name) => {
  if (!name) return AVATAR_COLORS[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = ((hash << 5) - hash) + name.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
};

export const formatGender = (gender) => {
  if (!gender) return 'Unknown';
  return gender.charAt(0).toUpperCase() + gender.slice(1);
};

export const getPatientPhone = (patient) => {
  const entry = patient?.telecom?.find(t => t.system === 'phone');
  return entry?.value || '';
};

export const buildPatientResource = ({ fullName, gender, birthDate, phone, existingPatient }) => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const family = parts.length > 1 ? parts[parts.length - 1] : parts[0] || '';
  const given = parts.length > 1 ? parts.slice(0, -1) : [parts[0] || ''];

  const resource = {
    ...(existingPatient || {}),
    resourceType: 'Patient',
    name: [{ use: 'official', given, family }],
    gender: gender || 'unknown',
    birthDate: birthDate || '',
  };

  if (phone) {
    resource.telecom = [{ system: 'phone', value: phone, use: 'mobile' }];
  } else if (!existingPatient) {
    delete resource.telecom;
  }

  return resource;
};

export const VITAL_CONFIGS = {
  '8867-4':  { name: 'Heart rate',        unit: 'bpm',    color: '#EF4444' },
  '8310-5':  { name: 'Temperature',       unit: '°F',     color: '#F97316' },
  '9279-1':  { name: 'Respiratory rate',  unit: '/min',   color: '#8B5CF6' },
  '59408-5': { name: 'Oxygen saturation', unit: '%',      color: '#10B981' },
  '8302-2':  { name: 'Height',            unit: 'cm',     color: '#3B82F6' },
  '29463-7': { name: 'Weight',            unit: 'kg',     color: '#6366F1' },
  '39156-5': { name: 'BMI',               unit: 'kg/m²',  color: '#EC4899' },
  '55284-4': { name: 'Blood pressure',    unit: 'mmHg',   color: '#EF4444' },
};

export const VITAL_ORDER = ['55284-4', '8867-4', '8310-5', '9279-1', '59408-5', '8302-2', '29463-7', '39156-5'];

// Normal ranges per vital. BP uses {systolic:[min,max], diastolic:[min,max]}.
// Temperature ranges are in °C (frontend converts to/from °F via applyTempUnit).
export const VITAL_RANGES = {
  '8867-4':  { min: 60,   max: 100,  unit: 'bpm',    label: 'Normal 60-100 bpm' },
  '8310-5':  { min: 36.1, max: 37.5, unit: '°C',     label: 'Normal 36.1-37.5 °C' },
  '9279-1':  { min: 12,   max: 20,   unit: '/min',   label: 'Normal 12-20 breaths/min' },
  '59408-5': { min: 95,   max: 100,  unit: '%',      label: 'Normal ≥95%' },
  '39156-5': { min: 18.5, max: 24.9, unit: 'kg/m²',  label: 'Healthy 18.5-24.9' },
  '55284-4': {
    systolic:  { min: 90, max: 130 },
    diastolic: { min: 60, max: 85 },
    label: 'Normal 90-130 / 60-85 mmHg',
  },
};

// Returns { status: 'normal'|'low'|'high'|'unknown', message?: string }
// For BP: returns the most severe component status.
export const checkVitalRange = (code, value, options = {}) => {
  const range = VITAL_RANGES[code];
  if (!range || value == null) return { status: 'unknown' };

  if (code === '55284-4') {
    const { systolic, diastolic } = value;
    const sysStatus = systolic == null ? 'unknown'
      : systolic < range.systolic.min ? 'low'
      : systolic > range.systolic.max ? 'high' : 'normal';
    const diaStatus = diastolic == null ? 'unknown'
      : diastolic < range.diastolic.min ? 'low'
      : diastolic > range.diastolic.max ? 'high' : 'normal';
    if (sysStatus === 'high' || diaStatus === 'high') return { status: 'high', message: 'Elevated blood pressure' };
    if (sysStatus === 'low'  || diaStatus === 'low')  return { status: 'low',  message: 'Low blood pressure' };
    if (sysStatus === 'normal' && diaStatus === 'normal') return { status: 'normal' };
    return { status: 'unknown' };
  }

  // Temperature uses a unit param to compare against the °C range
  let v = value;
  if (code === '8310-5' && options.unit === '°F') {
    v = (value - 32) * 5 / 9;
  }
  if (v < range.min) return { status: 'low',  message: `Below normal (${range.label})` };
  if (v > range.max) return { status: 'high', message: `Above normal (${range.label})` };
  return { status: 'normal' };
};

export const parseObservations = (bundle) => {
  if (!bundle?.entry) return {};
  const grouped = {};

  // All codes we track (mapped to canonical code key)
  const VITAL_CODES = new Set(Object.keys(VITAL_CONFIGS));
  // Blood pressure can appear as 55284-4 (FHIR) or 85354-9 (US Core)
  const BP_CODES = new Set(['55284-4', '85354-9']);

  bundle.entry.forEach(({ resource }) => {
    if (!resource || resource.resourceType !== 'Observation') return;

    const codings = resource.code?.coding || [];
    let matchedCode = null;

    // Check ALL coding entries (not just coding[0]) to find a match
    for (const coding of codings) {
      if (BP_CODES.has(coding.code)) {
        matchedCode = '55284-4'; // normalize both BP codes to same key
        break;
      }
      if (VITAL_CODES.has(coding.code)) {
        matchedCode = coding.code;
        break;
      }
    }

    if (!matchedCode) return;
    if (!grouped[matchedCode]) grouped[matchedCode] = [];

    const date = resource.effectiveDateTime || resource.effectivePeriod?.start || '';

    if (matchedCode === '55284-4') {
      const systolicComp = resource.component?.find(c =>
        c.code?.coding?.some(cd => cd.code === '8480-6')
      );
      const diastolicComp = resource.component?.find(c =>
        c.code?.coding?.some(cd => cd.code === '8462-4')
      );
      grouped[matchedCode].push({
        date,
        systolic: systolicComp?.valueQuantity?.value,
        diastolic: diastolicComp?.valueQuantity?.value,
        unit: 'mmHg',
      });
    } else {
      grouped[matchedCode].push({
        date,
        value: resource.valueQuantity?.value,
        unit: resource.valueQuantity?.unit || resource.valueQuantity?.code || VITAL_CONFIGS[matchedCode]?.unit || '',
      });
    }
  });

  Object.keys(grouped).forEach(code => {
    grouped[code].sort((a, b) => new Date(a.date) - new Date(b.date));
  });

  return grouped;
};

export const formatDate = (dateStr) => {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: '2-digit',
    });
  } catch {
    return dateStr;
  }
};

export const getConditionName = (condition) =>
  condition?.code?.text || condition?.code?.coding?.[0]?.display || 'Unknown condition';

export const getConditionCode = (condition) =>
  condition?.code?.coding?.[0]?.code || '—';

export const getConditionStatus = (condition) =>
  condition?.clinicalStatus?.coding?.[0]?.code || 'unknown';

export const getMedicationName = (med) =>
  med?.medicationCodeableConcept?.text ||
  med?.medicationCodeableConcept?.coding?.[0]?.display ||
  med?.medicationReference?.display ||
  'Unknown medication';

export const getMedicationStatus = (med) => med?.status || 'unknown';

// ── AllergyIntolerance ────────────────────────────────────────────────────────
export const getAllergyName = (a) =>
  a?.code?.text ||
  a?.code?.coding?.[0]?.display ||
  'Unknown allergy';

export const getAllergyCode = (a) => a?.code?.coding?.[0]?.code || '—';

export const getAllergyCategories = (a) => a?.category || [];

export const isDrugAllergy = (a) => (a?.category || []).includes('medication');

export const getAllergyCriticality = (a) => a?.criticality || 'unknown';

export const getAllergyClinicalStatus = (a) =>
  a?.clinicalStatus?.coding?.[0]?.code || 'unknown';

export const getAllergyReactions = (a) => {
  const reactions = a?.reaction || [];
  const out = [];
  reactions.forEach(r => {
    (r.manifestation || []).forEach(m => {
      const name = m.text || m.coding?.[0]?.display;
      if (name) out.push(name);
    });
  });
  return out;
};

export const getAllergyRecordedDate = (a) =>
  a?.recordedDate || a?.onsetDateTime || a?.meta?.lastUpdated || '';

// ── DocumentReference (clinical notes) ───────────────────────────────────────
export const getDocumentTitle = (doc) =>
  doc?.description ||
  doc?.type?.text ||
  doc?.type?.coding?.[0]?.display ||
  doc?.category?.[0]?.text ||
  doc?.category?.[0]?.coding?.[0]?.display ||
  'Clinical note';

export const getDocumentDate = (doc) =>
  doc?.date || doc?.context?.period?.start || doc?.meta?.lastUpdated || '';

export const getDocumentStatus = (doc) => doc?.status || 'unknown';

// Returns array of { contentType, data, url, title } from DocumentReference.content
export const getDocumentAttachments = (doc) => {
  const items = doc?.content || [];
  return items
    .map(c => c?.attachment)
    .filter(Boolean)
    .map(a => ({
      contentType: a.contentType || 'application/octet-stream',
      data: a.data || null,            // base64
      url: a.url || null,              // may be a Binary/{id} reference or absolute URL
      title: a.title || '',
      size: a.size,
      creation: a.creation,
    }));
};

// Decode base64 (browser-safe, handles UTF-8)
export const decodeBase64Utf8 = (b64) => {
  try {
    const bin = atob(b64);
    const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
};
