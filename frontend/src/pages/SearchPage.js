import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, CheckCircle, ChevronLeft, ChevronRight, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { fhirApi } from '@/lib/api';
import { getPatientName, getPatientInitials, getAvatarColor, formatGender } from '@/lib/fhirUtils';
import { useNavigate as useNav } from 'react-router-dom';
import { Plus, RefreshCw } from 'lucide-react';

const GENDER_SYMBOL = { male: '♂', female: '♀', other: '⚥', unknown: '?' };
const GENDER_COLOR  = { male: 'text-blue-600', female: 'text-purple-600', other: 'text-slate-500', unknown: 'text-slate-400' };

function PatientAvatar({ patient }) {
  const name     = getPatientName(patient);
  const initials = getPatientInitials(patient);
  const color    = getAvatarColor(name);
  return (
    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${color}`}>
      {initials}
    </div>
  );
}

export default function SearchPage() {
  const navigate             = useNavigate();
  const [query, setQuery]    = useState('');
  const [results, setResults] = useState([]);
  const [total, setTotal]    = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]    = useState(null);
  const [searched, setSearched] = useState(false);
  const [page, setPage]      = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const debounceRef          = useRef(null);

  const runSearch = async (name, p = 1, ps = pageSize) => {
    if (!name.trim()) { setResults([]); setTotal(null); setSearched(false); return; }
    setLoading(true);
    setError(null);
    try {
      const bundle = await fhirApi.searchPatients(name.trim(), {
        _count: ps,
        _offset: (p - 1) * ps,
      });
      setTotal(bundle.total ?? 0);
      setResults((bundle.entry || []).map(e => e.resource).filter(Boolean));
      setSearched(true);
    } catch (err) {
      setError(err.message || 'Search failed');
    } finally {
      setLoading(false);
    }
  };

  const handleInput = (val) => {
    setQuery(val);
    setPage(1);
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(val, 1, pageSize), 400);
  };

  const clearSearch = () => { setQuery(''); setResults([]); setTotal(null); setSearched(false); };

  const totalPages = total ? Math.max(1, Math.ceil(total / pageSize)) : 1;

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Search Patients</h1>
          <p className="text-sm text-slate-500 mt-1">
            Find patients on the FHIR server by typing all or part of a name.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => runSearch(query, page, pageSize)} className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          <Button
            onClick={() => navigate('/create')}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
            data-testid="search-create-patient-btn"
          >
            <Plus className="w-4 h-4" />
            Create Patient
          </Button>
        </div>
      </div>

      {/* Search input */}
      <div className="flex items-center gap-3 mb-6">
        <div className="relative flex-1 max-w-xl">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 pointer-events-none" />
          <Input
            placeholder="Search patients by name..."
            value={query}
            onChange={(e) => handleInput(e.target.value)}
            className="pl-11 pr-10 py-3 h-12 text-base bg-white border-slate-300 focus:border-blue-500"
            data-testid="search-name-input"
          />
          {query && (
            <button
              onClick={clearSearch}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full bg-slate-200 hover:bg-slate-300 transition-colors"
              data-testid="search-clear-btn"
            >
              <X className="w-3.5 h-3.5 text-slate-600" />
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-3 py-1.5">
          <CheckCircle className="w-4 h-4" />
          Supports partial match
        </div>
      </div>

      {/* Results */}
      {loading && (
        <div className="bg-white rounded-xl border border-slate-200 p-12 text-center text-slate-500">
          Searching...
        </div>
      )}

      {error && (
        <div className="bg-white rounded-xl border border-red-200 p-6 text-center text-red-500" data-testid="search-error">
          {error}
        </div>
      )}

      {!loading && searched && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm" data-testid="search-results">
          <div className="px-6 py-4 border-b border-slate-100">
            <p className="text-sm text-slate-600">
              Showing{' '}
              <span className="font-semibold text-slate-900">{total}</span>{' '}
              matching patients
            </p>
          </div>

          {results.length === 0 ? (
            <div className="py-16 text-center text-slate-500" data-testid="search-no-results">
              No patients found matching "{query}"
            </div>
          ) : (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Name ↑</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Gender</th>
                    <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Date of birth</th>
                    <th className="w-12" />
                  </tr>
                </thead>
                <tbody>
                  {results.map((patient) => {
                    const name   = getPatientName(patient);
                    const gender = patient.gender || 'unknown';
                    return (
                      <tr
                        key={patient.id}
                        className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors"
                        onClick={() => navigate(`/patient/${patient.id}`)}
                        data-testid={`search-result-row-${patient.id}`}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <PatientAvatar patient={patient} />
                            <span className="font-medium text-slate-900">{name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`font-medium ${GENDER_COLOR[gender] || 'text-slate-600'}`}>
                            {GENDER_SYMBOL[gender]} {formatGender(gender)}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-slate-600">{patient.birthDate || '—'}</td>
                        <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button className="p-1 rounded hover:bg-slate-200 transition-colors">
                                <MoreVertical className="w-4 h-4 text-slate-500" />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => navigate(`/patient/${patient.id}`)}>
                                View details
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => navigate(`/patient/${patient.id}/edit`)}>
                                Edit patient
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Footer */}
              <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <span>Rows per page:</span>
                  <Select
                    value={String(pageSize)}
                    onValueChange={(v) => {
                      const ps = Number(v);
                      setPageSize(ps);
                      setPage(1);
                      runSearch(query, 1, ps);
                    }}
                  >
                    <SelectTrigger className="w-20 h-8 text-sm">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {[10, 20, 50].map(n => (
                        <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <span>
                    {(page - 1) * pageSize + 1} – {Math.min(page * pageSize, total ?? 0)} of {total ?? 0}
                  </span>
                  <button
                    onClick={() => { const p = Math.max(1, page - 1); setPage(p); runSearch(query, p, pageSize); }}
                    disabled={page === 1}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-40"
                    data-testid="search-prev-page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => { const p = Math.min(totalPages, page + 1); setPage(p); runSearch(query, p, pageSize); }}
                    disabled={page >= totalPages}
                    className="p-1 rounded hover:bg-slate-100 disabled:opacity-40"
                    data-testid="search-next-page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {!loading && !searched && (
        <div className="bg-white rounded-xl border border-slate-200 p-16 text-center text-slate-400">
          <Search className="w-10 h-10 mx-auto mb-3 opacity-30" />
          <p className="text-base">Type a patient name to search</p>
        </div>
      )}
    </div>
  );
}
