import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Save, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { fhirApi } from '@/lib/api';
import { buildPatientResource } from '@/lib/fhirUtils';

const GENDERS = [
  { value: 'male',    label: 'Male',    symbol: '♂' },
  { value: 'female',  label: 'Female',  symbol: '♀' },
  { value: 'other',   label: 'Other',   symbol: '⚥' },
  { value: 'unknown', label: 'Unknown', symbol: '?' },
];

export default function CreatePatientPage() {
  const navigate        = useNavigate();
  const [fullName, setFullName] = useState('');
  const [gender, setGender]     = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [phone, setPhone]       = useState('');
  const [errors, setErrors]     = useState({});
  const [loading, setLoading]   = useState(false);
  const [serverError, setServerError] = useState(null);

  const validate = () => {
    const e = {};
    if (!fullName.trim())   e.fullName  = 'Full name is required';
    if (!gender)            e.gender    = 'Gender is required';
    if (!birthDate.trim())  e.birthDate = 'Date of birth is required';
    else if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) e.birthDate = 'Format must be YYYY-MM-DD';
    return e;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }
    setLoading(true);
    setServerError(null);
    try {
      const resource = buildPatientResource({ fullName, gender, birthDate, phone });
      await fhirApi.createPatient(resource);
      navigate('/');
    } catch (err) {
      setServerError(err.message || 'Failed to create patient');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 max-w-2xl">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <div className="flex items-center gap-2 text-sm text-slate-500 mb-2">
            <Link to="/" className="text-blue-600 hover:underline">Patients</Link>
            <span>/</span>
            <span>Create</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
              <UserPlus className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-slate-900">Create Patient</h1>
              <p className="text-sm text-slate-500 mt-0.5">Add a new patient to the FHIR server.</p>
            </div>
          </div>
        </div>
        <Link to="/">
          <Button variant="outline" className="gap-2" data-testid="back-to-patients-btn">
            <ArrowLeft className="w-4 h-4" />
            Back to patients
          </Button>
        </Link>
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
              placeholder="e.g. John Smith"
              className={errors.fullName ? 'border-red-400 focus-visible:ring-red-400' : ''}
              data-testid="patient-fullname-input"
            />
            {errors.fullName && <p className="text-xs text-red-500" data-testid="fullname-error">{errors.fullName}</p>}
            <p className="text-xs text-slate-400">This is the patient's legal full name.</p>
          </div>

          {/* Gender */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-slate-700">
              Gender <span className="text-red-500">*</span>
            </Label>
            <div className="grid grid-cols-4 gap-3" data-testid="gender-selector">
              {GENDERS.map(({ value, label, symbol }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => { setGender(value); setErrors(p => ({ ...p, gender: undefined })); }}
                  className={`flex items-center justify-center gap-2 py-3 rounded-lg border text-sm font-medium transition-colors ${
                    gender === value
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-600'
                  }`}
                  data-testid={`gender-option-${value}`}
                >
                  <span className="text-base">{symbol}</span> {label}
                </button>
              ))}
            </div>
            {errors.gender && <p className="text-xs text-red-500" data-testid="gender-error">{errors.gender}</p>}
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
              className={`max-w-xs ${errors.birthDate ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
              data-testid="patient-birthdate-input"
            />
            {errors.birthDate && <p className="text-xs text-red-500" data-testid="birthdate-error">{errors.birthDate}</p>}
            <p className="text-xs text-slate-400">Format: YYYY-MM-DD</p>
          </div>

          {/* Phone (optional) */}
          <div className="space-y-2">
            <Label htmlFor="phone" className="text-sm font-semibold text-slate-700">
              Phone number <span className="text-slate-400 font-normal">(optional)</span>
            </Label>
            <Input
              id="phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +1 415 555 0198"
              className="max-w-xs"
              data-testid="patient-phone-input"
            />
          </div>

          {serverError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700" data-testid="create-error">
              {serverError}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 mt-6">
          <Link to="/">
            <Button type="button" variant="outline" data-testid="cancel-btn">Cancel</Button>
          </Link>
          <Button
            type="submit"
            disabled={loading}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
            data-testid="create-patient-submit-btn"
          >
            <Save className="w-4 h-4" />
            {loading ? 'Creating...' : 'Create Patient'}
          </Button>
        </div>
      </form>
    </div>
  );
}
