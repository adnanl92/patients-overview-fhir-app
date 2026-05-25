const BASE = `${process.env.REACT_APP_BACKEND_URL}/api/fhir`;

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
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const msg = data?.issue?.[0]?.diagnostics || data?.issue?.[0]?.details?.text || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
};

export const fhirApi = {
  listPatients: (params) => request('GET', 'Patient', null, params),
  getPatient: (id) => request('GET', `Patient/${id}`),
  createPatient: (data) => request('POST', 'Patient', data),
  updatePatient: (id, data) => request('PUT', `Patient/${id}`, data),
  searchPatients: (name, params = {}) =>
    request('GET', 'Patient', null, { name, _total: 'accurate', ...params }),

  getObservations: (patientId) =>
    request('GET', 'Observation', null, {
      subject: `Patient/${patientId}`,
      code: '8867-4,8310-5,9279-1,59408-5,8302-2,29463-7,39156-5,55284-4',
      _count: 500,
    }),
  getConditions: (patientId) =>
    request('GET', 'Condition', null, { patient: patientId, _count: 100 }),
  getMedications: (patientId) =>
    request('GET', 'MedicationRequest', null, { patient: patientId, _count: 100 }),
};
