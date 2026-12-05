import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Eye,
  EyeOff,
  FileText,
  Lock,
  RefreshCw,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { useMedPortal } from '../context/MedPortalContext';
import { MedicalRecord, RecordCategory } from '../types/portal';
import { computeSha256Short, downloadTextFile } from '../utils/hipaaCrypto';
import { ClinicalFlagText } from './StatusIndicator';

const CATEGORY_LABELS: Record<'all' | RecordCategory, string> = {
  all: 'All Records',
  labs: 'Lab Results',
  notes: 'Clinical Notes',
  medications: 'Medications',
  imaging: 'Imaging',
};

export const MedicalRecordsView: React.FC = () => {
  const {
    patient,
    records,
    phiMasked,
    selectedRecordId,
    setSelectedRecordId,
    requestMedicationRefill,
    recordAuditEvent,
  } = useMedPortal();

  const [categoryFilter, setCategoryFilter] = useState<'all' | RecordCategory>('all');
  const [flagFilter, setFlagFilter] = useState<'all' | 'attention'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [revealedRecordIds, setRevealedRecordIds] = useState<Record<string, boolean>>({});
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);

  const selectedRecord: MedicalRecord | undefined = useMemo(
    () => records.find((r) => r.id === selectedRecordId),
    [records, selectedRecordId]
  );

  useEffect(() => {
    setShareLink(null);
    setCopiedShare(false);
  }, [selectedRecordId]);

  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      if (categoryFilter !== 'all' && rec.category !== categoryFilter) return false;
      if (flagFilter === 'attention' && rec.flag === 'normal') return false;
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const text = `${rec.title} ${rec.orderingPhysician} ${rec.department} ${rec.summary}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [categoryFilter, flagFilter, records, searchQuery]);

  const handleSyncRecords = () => {
    setIsSyncing(true);
    window.setTimeout(() => {
      setIsSyncing(false);
      void recordAuditEvent('Synchronized Hospital EHR Chart', 'Full Patient Chart', 'access');
    }, 650);
  };

  const handleSelectRecord = (rec: MedicalRecord) => {
    setSelectedRecordId(rec.id);
    void recordAuditEvent('Viewed Protected Medical Record', `${rec.title} (${rec.id})`, 'access');
  };

  const handleDownloadSummary = async (rec: MedicalRecord) => {
    const lines = [
      'MEDPORTAL HIPAA PROTECTED CLINICAL RECORD SUMMARY',
      '================================================',
      `Patient: ${patient.fullName} (${patient.mrn})`,
      `Date of Birth: ${patient.dob}`,
      `Record ID: ${rec.id}`,
      `Title: ${rec.title}`,
      `Date: ${rec.date}`,
      `Ordering Physician: ${rec.orderingPhysician}`,
      `Department: ${rec.department}`,
      `Integrity Digest: ${rec.encryptedHash}`,
      '',
      'Summary:',
      rec.summary,
    ];

    if (rec.metrics) {
      lines.push('', 'Laboratory Analytes:');
      rec.metrics.forEach((m) => {
        lines.push(`- ${m.analyte}: ${m.value} ${m.unit} (Ref: ${m.referenceRange}) [${m.flag.toUpperCase()}]`);
      });
    }
    if (rec.soapNote) {
      lines.push(
        '',
        'Clinical SOAP Note:',
        `Subjective: ${rec.soapNote.subjective}`,
        `Objective: ${rec.soapNote.objective}`,
        `Assessment: ${rec.soapNote.assessment}`,
        `Plan: ${rec.soapNote.plan}`
      );
    }
    if (rec.imagingDetails) {
      lines.push(
        '',
        'Imaging Report:',
        `Modality: ${rec.imagingDetails.modality}`,
        `Site: ${rec.imagingDetails.bodySite}`,
        `Findings: ${rec.imagingDetails.findings}`,
        `Impression: ${rec.imagingDetails.impression}`
      );
    }
    if (rec.medicationDetails) {
      lines.push(
        '',
        'Medication Prescription:',
        `Dosage: ${rec.medicationDetails.dosage}`,
        `Directions: ${rec.medicationDetails.frequency}`,
        `Pharmacy: ${rec.medicationDetails.pharmacy}`,
        `Refills Remaining: ${rec.medicationDetails.refillsRemaining}`
      );
    }

    downloadTextFile(`${rec.id}-clinical-summary.txt`, lines.join('\n'));
    await recordAuditEvent('Downloaded Clinical Summary', `${rec.title} (${rec.id})`, 'disclosure');
  };

  const handleGenerateEncryptedShare = async (rec: MedicalRecord) => {
    const token = await computeSha256Short(`${rec.id}-${Date.now()}-${patient.mrn}`);
    const link = `https://share.medportal.hospital/rx/${token.replace('sha256:', '')}?exp=24h`;
    setShareLink(link);
    await recordAuditEvent(
      'Generated 24h Encrypted Provider Share Link',
      `${rec.title} (${rec.id})`,
      'disclosure'
    );
  };

  const isRecordMasked = (id: string) => phiMasked && !revealedRecordIds[id];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Medical Records & Lab Chart
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Inspect signed laboratory panels, clinician SOAP notes, imaging, and active prescriptions.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSyncRecords}
          disabled={isSyncing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{isSyncing ? 'Syncing EHR...' : 'Sync EHR Records'}</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'labs', 'notes', 'medications', 'imaging'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  categoryFilter === cat
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setFlagFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                flagFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              All Statuses
            </button>
            <button
              type="button"
              onClick={() => setFlagFilter('attention')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                flagFilter === 'attention' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Flagged Only
            </button>
          </div>
        </div>

        <div className="relative w-full xl:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search labs, medications, doctors..."
            aria-label="Search medical records"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isSyncing ? (
          <div className="divide-y divide-slate-200" aria-label="Loading clinical records">
            {[1, 2, 3, 4].map((row) => (
              <div key={row} className="px-6 py-4 flex items-center justify-between gap-4 animate-pulse">
                <div className="space-y-2 flex-1">
                  <div className="h-4 w-56 bg-slate-200 rounded" />
                  <div className="h-3 w-80 bg-slate-100 rounded" />
                </div>
                <div className="h-4 w-24 bg-slate-200 rounded" />
              </div>
            ))}
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-900">No medical records match</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search query or switching record categories.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Clinical Document</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Physician</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Integrity / Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredRecords.map((rec) => {
                  const masked = isRecordMasked(rec.id);
                  return (
                    <tr
                      key={rec.id}
                      onClick={() => handleSelectRecord(rec)}
                      className="hover:bg-slate-50/80 cursor-pointer transition-colors"
                    >
                      <td className="py-3.5 px-6">
                        <div className="font-medium text-slate-900">
                          {masked ? 'Protected Clinical Document (Masked)' : rec.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5 line-clamp-1">
                          {masked ? 'Reveal PHI or disable Privacy Shield to inspect details' : rec.summary}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {CATEGORY_LABELS[rec.category]}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {rec.orderingPhysician}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="py-3.5 px-4">
                        <ClinicalFlagText flag={rec.flag} />
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectRecord(rec);
                          }}
                          className="text-xs font-medium text-teal-700 hover:text-teal-800"
                        >
                          Inspect Record
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Slide-Over Record Detail Drawer */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
          role="dialog"
          aria-modal="true"
          aria-labelledby="record-drawer-title"
        >
          <div className="bg-white border-l border-slate-200 w-full max-w-2xl h-full overflow-y-auto flex flex-col justify-between shadow-xl">
            <div>
              {/* Drawer Header */}
              <div className="px-6 py-5 border-b border-slate-200 flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{CATEGORY_LABELS[selectedRecord.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{selectedRecord.date}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      {selectedRecord.encryptedHash}
                    </span>
                  </div>
                  <h2 id="record-drawer-title" className="mt-1 text-lg font-semibold text-slate-900">
                    {isRecordMasked(selectedRecord.id)
                      ? 'Protected Health Record (Masked)'
                      : selectedRecord.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecordId(null)}
                  aria-label="Close record drawer"
                  className="p-2 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* Per-record PHI Reveal Banner when global Privacy Shield is active */}
                {phiMasked && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-4">
                    <div className="text-xs text-slate-700">
                      {isRecordMasked(selectedRecord.id)
                        ? 'PHI Privacy Shield is hiding clinical metrics in this record.'
                        : 'Temporarily revealed for your inspection (logged in HIPAA audit trail).'}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const currentlyMasked = isRecordMasked(selectedRecord.id);
                        setRevealedRecordIds((prev) => ({
                          ...prev,
                          [selectedRecord.id]: currentlyMasked,
                        }));
                        void recordAuditEvent(
                          currentlyMasked ? 'Temporarily Unmasked Record PHI' : 'Re-masked Record PHI',
                          `${selectedRecord.title} (${selectedRecord.id})`,
                          'security'
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      {isRecordMasked(selectedRecord.id) ? (
                        <>
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Reveal PHI</span>
                        </>
                      ) : (
                        <>
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Mask PHI</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                {/* Ordering Info */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-200 text-xs">
                  <div>
                    <span className="text-slate-500 block">Ordering Clinician</span>
                    <span className="font-medium text-slate-900 mt-0.5 block">
                      {selectedRecord.orderingPhysician}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Department</span>
                    <span className="font-medium text-slate-900 mt-0.5 block">
                      {selectedRecord.department}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Clinical Flag</span>
                    <div className="mt-0.5">
                      <ClinicalFlagText flag={selectedRecord.flag} />
                    </div>
                  </div>
                </div>

                {/* Clinical Summary */}
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Clinical Summary
                  </h3>
                  <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                    {isRecordMasked(selectedRecord.id)
                      ? 'Clinical narrative hidden while Privacy Shield is enabled.'
                      : selectedRecord.summary}
                  </p>
                </div>

                {/* Lab Metrics Table */}
                {selectedRecord.metrics && (
                  <div>
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
                      Laboratory Values
                    </h3>
                    <div className="border border-slate-200 rounded-lg overflow-hidden">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                            <th className="py-2.5 px-4 font-medium">Analyte</th>
                            <th className="py-2.5 px-4 font-medium text-right">Result</th>
                            <th className="py-2.5 px-4 font-medium text-right">Reference</th>
                            <th className="py-2.5 px-4 font-medium text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {selectedRecord.metrics.map((m) => (
                            <tr key={m.analyte}>
                              <td className="py-2.5 px-4 font-medium text-slate-900">{m.analyte}</td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900">
                                {isRecordMasked(selectedRecord.id) ? '•••' : `${m.value} ${m.unit}`}
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono tabular-nums text-xs text-slate-500">
                                {m.referenceRange}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <div className="inline-flex justify-end">
                                  <ClinicalFlagText flag={m.flag} />
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* SOAP Note */}
                {selectedRecord.soapNote && (
                  <div className="space-y-4">
                    <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Physician SOAP Note
                    </h3>
                    <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
                      {Object.entries(selectedRecord.soapNote).map(([key, text]) => (
                        <div key={key} className="p-4">
                          <span className="text-xs font-semibold text-slate-500 capitalize">
                            {key}
                          </span>
                          <p className="mt-1 text-slate-800 leading-relaxed">
                            {isRecordMasked(selectedRecord.id) ? 'Protected clinical note masked.' : text}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Imaging Details */}
                {selectedRecord.imagingDetails && (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
                    <div className="p-4 flex justify-between gap-4">
                      <span className="text-xs text-slate-500">Modality</span>
                      <span className="font-medium text-slate-900">
                        {selectedRecord.imagingDetails.modality}
                      </span>
                    </div>
                    <div className="p-4 flex justify-between gap-4">
                      <span className="text-xs text-slate-500">Anatomical Site</span>
                      <span className="font-medium text-slate-900">
                        {selectedRecord.imagingDetails.bodySite}
                      </span>
                    </div>
                    <div className="p-4">
                      <span className="text-xs text-slate-500 block">Findings</span>
                      <p className="mt-1 text-slate-800 leading-relaxed">
                        {isRecordMasked(selectedRecord.id)
                          ? 'Protected imaging findings masked.'
                          : selectedRecord.imagingDetails.findings}
                      </p>
                    </div>
                    <div className="p-4">
                      <span className="text-xs text-slate-500 block">Radiologist Impression</span>
                      <p className="mt-1 font-medium text-slate-900">
                        {isRecordMasked(selectedRecord.id)
                          ? 'Masked'
                          : selectedRecord.imagingDetails.impression}
                      </p>
                    </div>
                  </div>
                )}

                {/* Medication Details */}
                {selectedRecord.medicationDetails && (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
                    <div className="p-4 flex justify-between gap-4">
                      <span className="text-xs text-slate-500">Dosage</span>
                      <span className="font-medium text-slate-900">
                        {isRecordMasked(selectedRecord.id)
                          ? '•••'
                          : selectedRecord.medicationDetails.dosage}
                      </span>
                    </div>
                    <div className="p-4 flex justify-between gap-4">
                      <span className="text-xs text-slate-500">Instructions</span>
                      <span className="font-medium text-slate-900 text-right">
                        {isRecordMasked(selectedRecord.id)
                          ? '•••'
                          : selectedRecord.medicationDetails.frequency}
                      </span>
                    </div>
                    <div className="p-4 flex justify-between gap-4">
                      <span className="text-xs text-slate-500">Dispensing Pharmacy</span>
                      <span className="font-medium text-slate-900 text-right">
                        {selectedRecord.medicationDetails.pharmacy}
                      </span>
                    </div>
                    <div className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <span className="text-xs text-slate-500 block">Refills Remaining</span>
                        <span className="font-mono tabular-nums font-semibold text-slate-900">
                          {selectedRecord.medicationDetails.refillsRemaining}
                        </span>
                      </div>
                      {selectedRecord.medicationDetails.refillStatus === 'refill-requested' ? (
                        <span className="text-xs font-medium text-emerald-700">
                          Refill Requested
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void requestMedicationRefill(selectedRecord.id)}
                          className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                        >
                          Request Pharmacy Refill
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Generated Encrypted Share Link */}
                {shareLink && (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800">
                        24-Hour Encrypted Provider Link
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard) {
                            void navigator.clipboard.writeText(shareLink);
                          }
                          setCopiedShare(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
                      >
                        {copiedShare ? <Check className="w-3.5 h-3.5" /> : null}
                        <span>{copiedShare ? 'Copied' : 'Copy Link'}</span>
                      </button>
                    </div>
                    <p className="text-xs font-mono text-slate-600 break-all">{shareLink}</p>
                  </div>
                )}
              </div>
            </div>

            {/* Drawer Footer Actions */}
            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => void handleGenerateEncryptedShare(selectedRecord)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Share with External Provider</span>
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadSummary(selectedRecord)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Download Summary</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
