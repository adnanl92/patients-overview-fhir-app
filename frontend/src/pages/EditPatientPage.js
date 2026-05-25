import { useState, useEffect } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { ArrowLeft, Save, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { fhirApi } from '@/lib/api';
import { getPatientName, getPatientPhone, buildPatientResource, formatDate } from '@/lib/fhirUtils';

const GENDERS = [
  { value: 'male',    label: 'Male',    symbol: '♂' },
  { value: 'female',  label: 'Female',  symbol: '♀' },
  { value: 'other',   label: 'Other',   symbol: '⚥' },
  { value: 'unknown', label: 'Unknown', symbol: '?' },
];

export default function EditPatientPage() {
  const { id }      = useParams();
  const navigate    = useNavigate();

  const [patient, setPatient]       = useState(null);
  const [fetchLoading, setFetchLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  const [fullName, setFullName]     = useState('');
  const [gender, setGender]         = useState('');
  const [birthDate, setBirthDate]   = useState('');
  const [phone, setPhone]           = useState('');
  const [errors, setErrors]         = useState({});
  const [saving, setSaving]         = useState(false);
  const [serverError, setServerError] = useState(null);

  useEffect(() => {
    (async () => {
      setFetchLoading(true);
      try {
        const p = await fhirApi.getPatient(id);
        setPatient(p);
        setFullName(getPatientName(p));
        setGender(p.gender || '');
        setBirthDate(p.birthDate || '');
        setPhone(getPatientPhone(p));
      } catch (err) {
        setFetchError(err.message || 'Failed to load patient');
      } finally {
        setFetchLoading(false);
      }
    })();
  }, [id]);

  const validate = () => {
    const e = {};
    if (!fullName.trim())  e.fullName  = 'Full name is required';
    if (!gender)           e.gender    = 'Gender is required';
    if (!birthDate.trim()) e.birthDate = 'Date of birth is required';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) e.birthDate = 'Format must be YYYY-MM-DD';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setSaving(true);
    setServerError(null);
    try {
      const resource = buildPatientResource({ fullName, gender, birthDate, phone, existingPatient: patient });
      await fhirApi.updatePatient(id, resource);
      navigate(`/patient/${id}`);
    } catch (err) {
      setServerError(err.message || 'Failed to update patient');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (patient) {
      setFullName(getPatientName(patient));
      setGender(patient.gender || '');
      setBirthDate(patient.birthDate || '');
      setPhone(getPatientPhone(patient));
      setErrors({});
      setServerError(null);
    }
  };

  if (fetchLoading) {
    return (
      <div className="p-8 max-w-2xl space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="p-8 text-center text-red-500">
        <p>{fetchError}</p>
        <button onClick={() => navigate('/')} className="mt-3 text-sm text-blue-600 hover:underline">
          Back to patients
        </button>
      </div>
    );
  }

  const lastUpdated = patient?.meta?.lastUpdated
    ? new Date(patient.meta.lastUpdated).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
    : null;

  return (
    <div className="p-8 max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
            <Link to="/" className="text-blue-600 hover:underline">Patients</Link>
            <span>/</span>
            <Link to={`/patient/${id}`} className="text-blue-600 hover:underline">{getPatientName(patient)}</Link>
            <span>/</span>
            <span>Edit</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-900">Edit Patient</h1>
          <p className="text-sm text-slate-500 mt-1">
            Open an existing patient, change details, and update the Patient on the FHIR server.
          </p>
        </div>
        <Link to="/">
          <Button variant="outline" className="gap-2" data-testid="back-to-patients-btn">
            <ArrowLeft className="w-4 h-4" />
            Back to patients
          </Button>
        </Link>
      </div>

      {/* Meta banner */}
      <div className="flex items-center gap-4 bg-green-50 border border-green-200 rounded-lg px-4 py-3 mb-6 text-sm">
        <div className="flex items-center gap-1.5 text-green-700">
          <CheckCircle className="w-4 h-4" />
          Loaded from FHIR server
        </div>
        <span className="text-slate-400">|</span>
        <span className="text-slate-600">
          Patient ID: <span className="font-mono text-xs text-slate-800">{id}</span>
        </span>
        {lastUpdated && (
          <>
            <span className="text-slate-400">|</span>
            <span className="text-slate-600">Last updated: {lastUpdated}</span>
          </>
        )}
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6 space-y-6">

          {/* Full Name */}
          <div className="space-y-2">
            <Label htmlFor="fullName" className="text-sm font-semibold text-slate-700">
              Full name <span className="text-red-500">*</span>
            </Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => { setFullName(e.target.value); setErrors(p => ({ ...p, fullName: undefined })); }}
              className={errors.fullName ? 'border-red-400' : ''}
              data-testid="edit-fullname-input"
            />
            {errors.fullName && <p className="text-xs text-red-500">{errors.fullName}</p>}
            <p className="text-xs text-slate-400">This is the patient's legal full name.</p>
          </div>

          {/* Gender */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-slate-700">
              Gender <span className="text-red-500">*</span>
            </Label>
            <div className="grid grid-cols-3 gap-3" data-testid="edit-gender-selector">
              {GENDERS.slice(0, 3).map(({ value, label, symbol }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => { setGender(value); setErrors(p => ({ ...p, gender: undefined })); }}
                  className={`flex items-center justify-center gap-2 py-3 rounded-lg border text-sm font-medium transition-colors ${
                    gender === value
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600'
                  }`}
                  data-testid={`edit-gender-option-${value}`}
                >
                  <span className="text-base">{symbol}</span> {label}
                </button>
              ))}
            </div>
            {errors.gender && <p className="text-xs text-red-500">{errors.gender}</p>}
          </div>

          {/* Date of birth */}
          <div className="space-y-2">
            <Label htmlFor="birthDate" className="text-sm font-semibold text-slate-700">
              Date of birth <span className="text-red-500">*</span>
            </Label>
            <Input
              id="birthDate"
              type="date"
              value={birthDate}
              onChange={(e) => { setBirthDate(e.target.value); setErrors(p => ({ ...p, birthDate: undefined })); }}
              className={`max-w-xs ${errors.birthDate ? 'border-red-400' : ''}`}
              data-testid="edit-birthdate-input"
            />
            {errors.birthDate && <p className="text-xs text-red-500">{errors.birthDate}</p>}
            <p className="text-xs text-slate-400">Format: YYYY-MM-DD</p>
          </div>

          {/* Phone */}
          <div className="space-y-2">
            <Label htmlFor="phone" className="text-sm font-semibold text-slate-700">
              Phone number <span className="text-slate-400 font-normal">(optional)</span>
            </Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="max-w-xs"
              data-testid="edit-phone-input"
            />
          </div>

          {serverError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700" data-testid="edit-error">
              {serverError}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 mt-6">
          <Link to={`/patient/${id}`}>
            <Button type="button" variant="outline" data-testid="edit-cancel-btn">Cancel</Button>
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={handleReset}
            data-testid="edit-reset-btn"
          >
            Reset
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
            data-testid="update-patient-submit-btn"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Updating...' : 'Update Patient'}
          </Button>
        </div>
      </form>
    </div>
  );
}
