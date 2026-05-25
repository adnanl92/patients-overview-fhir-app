import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { RefreshCw, Plus, Search, MoreVertical, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { fhirApi, activityApi } from '@/lib/api';
import { getPatientName, getPatientInitials, getAvatarColor, formatGender } from '@/lib/fhirUtils';

const GENDER_SYMBOL = { male: '♂', female: '♀', other: '⚥', unknown: '?' };
const GENDER_COLOR  = { male: 'text-blue-600', female: 'text-purple-600', other: 'text-slate-500', unknown: 'text-slate-400' };

function PatientAvatar({ patient }) {
  const name    = getPatientName(patient);
  const initials = getPatientInitials(patient);
  const color    = getAvatarColor(name);
  return (
    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-semibold shrink-0 ${color}`}>
      {initials}
    </div>
  );
}

export default function PatientsPage() {
  const navigate = useNavigate();
  const [patients, setPatients]   = useState([]);
  const [total, setTotal]         = useState(0);
  const [page, setPage]           = useState(1);
  const [pageSize, setPageSize]   = useState(10);
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState(null);
  const [search, setSearch]       = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null); // patient to delete
  const [deleting, setDeleting]         = useState(false);

  const fetchPatients = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { _count: pageSize, _offset: (page - 1) * pageSize, _total: 'accurate' };
      if (search.trim()) params.name = search.trim();
      const bundle = await fhirApi.listPatients(params);
      setTotal(bundle.total ?? 0);
      setPatients((bundle.entry || []).map(e => e.resource).filter(Boolean));
    } catch (err) {
      setError(err.message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, search]);

  useEffect(() => { fetchPatients(); }, [fetchPatients]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await fhirApi.deletePatient(deleteTarget.id);
      activityApi.log('delete', getPatientName(deleteTarget), deleteTarget.id);
      setDeleteTarget(null);
      fetchPatients();
    } catch (err) {
      setError(err.message || 'Delete failed');
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const renderPageNumbers = () => {
    const pages = [];
    const MAX_VISIBLE = 5;
    let start = Math.max(1, page - 2);
    let end   = Math.min(totalPages, start + MAX_VISIBLE - 1);
    if (end - start < MAX_VISIBLE - 1) start = Math.max(1, end - MAX_VISIBLE + 1);

    if (start > 1) pages.push(1, start > 2 ? '...' : null);
    for (let p = start; p <= end; p++) pages.push(p);
    if (end < totalPages) pages.push(end < totalPages - 1 ? '...' : null, totalPages);

    return pages.filter(Boolean).map((p, i) =>
      p === '...'
        ? <span key={`ellipsis-${i}`} className="w-8 text-center text-slate-400 text-sm">…</span>
        : <button
            key={p}
            onClick={() => setPage(p)}
            className={`w-8 h-8 rounded text-sm transition-colors ${
              page === p
                ? 'border border-blue-600 text-blue-600 font-semibold'
                : 'hover:bg-slate-100 text-slate-600'
            }`}
          >{p}</button>
    );
  };

  return (
    <div className="p-8">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Patients</h1>
          <p className="text-sm text-slate-500 mt-1">List of patients on the FHIR server.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={fetchPatients} data-testid="refresh-btn" className="gap-2">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
          <Button
            onClick={() => navigate('/create')}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
            data-testid="create-patient-btn"
          >
            <Plus className="w-4 h-4" />
            Create Patient
          </Button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        <Input
          placeholder="Search by name..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="pl-9 bg-white"
          data-testid="patient-search-input"
        />
      </div>

      {/* Table card */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm" data-testid="patients-table">

        {/* Top bar: total + page numbers */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <p className="text-sm text-slate-600">
            Total <span className="font-semibold text-slate-900">{total}</span> patients
          </p>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 transition-colors"
              data-testid="prev-page-top"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {renderPageNumbers()}
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 transition-colors"
              data-testid="next-page-top"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {loading ? (
          <div className="p-6 space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton className="w-10 h-10 rounded-full" />
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="py-16 text-center" data-testid="patients-error">
            <p className="text-red-500 font-medium">{error}</p>
            <button onClick={fetchPatients} className="mt-3 text-sm text-blue-600 hover:underline">Retry</button>
          </div>
        ) : patients.length === 0 ? (
          <div className="py-16 text-center text-slate-500" data-testid="patients-empty">
            No patients found
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Name ↑
                </th>
                <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Gender
                </th>
                <th className="text-left px-6 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Date of birth
                </th>
                <th className="w-12" />
              </tr>
            </thead>
            <tbody>
              {patients.map((patient) => {
                const name   = getPatientName(patient);
                const gender = patient.gender || 'unknown';
                return (
                  <tr
                    key={patient.id}
                    className="border-b border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors"
                    onClick={() => navigate(`/patient/${patient.id}`)}
                    data-testid={`patient-row-${patient.id}`}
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
                          <button
                            className="p-1 rounded hover:bg-slate-200 transition-colors"
                            data-testid={`patient-actions-${patient.id}`}
                          >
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
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-red-600 focus:text-red-700 focus:bg-red-50"
                            onClick={() => setDeleteTarget(patient)}
                          >
                            <Trash2 className="w-4 h-4 mr-2" />
                            Delete patient
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Footer: rows per page + nav */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-100">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span>Rows per page:</span>
            <Select
              value={String(pageSize)}
              onValueChange={(v) => { setPageSize(Number(v)); setPage(1); }}
            >
              <SelectTrigger className="w-20 h-8 text-sm" data-testid="rows-per-page">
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
              {total === 0 ? '0' : (page - 1) * pageSize + 1}
              {' – '}
              {Math.min(page * pageSize, total)} of {total}
            </span>
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 transition-colors"
              data-testid="prev-page-btn"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1 rounded hover:bg-slate-100 disabled:opacity-40 transition-colors"
              data-testid="next-page-btn"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete patient?</AlertDialogTitle>
            <AlertDialogDescription>
              You are about to permanently delete{' '}
              <span className="font-semibold text-slate-900">
                {deleteTarget ? getPatientName(deleteTarget) : ''}
              </span>{' '}
              from the FHIR server. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="delete-cancel-btn">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-red-600 hover:bg-red-700 text-white"
              data-testid="delete-confirm-btn"
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
