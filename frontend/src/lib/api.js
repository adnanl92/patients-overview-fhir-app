const BASE = `${process.env.REACT_APP_BACKEND_URL}/api/fhir`;
const ACTIVITY_BASE = `${process.env.REACT_APP_BACKEND_URL}/api`;

const request = async (method, path, body, params) => {
  const url = new URL(`${BASE}/${path}`);
  if (params) {
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.append(k, String(v));
    });
  }

  const options = {
    method,
    headers: { 'Content-Type': 'application/fhir+json', Accept: 'application/fhir+json' },
  };
  if (body) options.body = JSON.stringify(body);

  const res = await fetch(url.toString(), options);
  // 204 No Content (DELETE success) returns no body
  if (res.status === 204) return {};
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = data?.issue?.[0]?.diagnostics || data?.issue?.[0]?.details?.text || `HTTP ${res.status}`;
    const err = new Error(msg);
    err.status = res.status;
    err.outcome = data?.resourceType === 'OperationOutcome' ? data : null;
    throw err;
  }
  return data;
};

export const fhirApi = {
  listPatients: (params) => request('GET', 'Patient', null, { _sort: '-_lastUpdated', ...params }),
  getPatient: (id) => request('GET', `Patient/${id}`),
  createPatient: (data) => request('POST', 'Patient', data),
  updatePatient: (id, data) => request('PUT', `Patient/${id}`, data),
  deletePatient: (id) => request('DELETE', `Patient/${id}`),
  searchPatients: (name, params = {}) =>
    request('GET', 'Patient', null, { name, _total: 'accurate', ...params }),

  getObservations: (patientId) =>
    request('GET', 'Observation', null, {
      subject: `Patient/${patientId}`,
      // Include alternate codes: 2708-6 (O2 sat alternate), 85354-9 (BP US Core)
      code: '8867-4,8310-5,9279-1,59408-5,2708-6,8302-2,29463-7,39156-5,55284-4,85354-9',
      _count: 500,
    }),
  getConditions: (patientId) =>
    request('GET', 'Condition', null, { patient: patientId, _count: 100 }),
  getMedications: (patientId) =>
    request('GET', 'MedicationRequest', null, { patient: patientId, _count: 100 }),
  getDocuments: (patientId) =>
    request('GET', 'DocumentReference', null, { patient: patientId, _count: 100 }),
  getBinary: (id) =>
    request('GET', `Binary/${id}`),
  getAllergies: (patientId) =>
    request('GET', 'AllergyIntolerance', null, { patient: patientId, _count: 100 }),
};

export const activityApi = {
  log: (action, patientName, resourceId) =>
    fetch(`${ACTIVITY_BASE}/activity/log`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, patientName, resourceId }),
    }).catch(() => {}), // non-blocking

  list: () =>
    fetch(`${ACTIVITY_BASE}/activity`)
      .then(r => r.json())
      .catch(() => []),
};

export const aiApi = {
  patientSummary: async (patientId, context, forceRefresh = false) => {
    const res = await fetch(`${ACTIVITY_BASE}/ai/patient-summary`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ patientId, context, forceRefresh }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.detail || `HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return data;
  },
};
