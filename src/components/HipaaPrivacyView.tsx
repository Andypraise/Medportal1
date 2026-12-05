import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { useMedPortal } from '../context/MedPortalContext';
import { HipaaAuditEntry, HipaaConsents } from '../types/portal';
import { downloadTextFile, maskPhiValue } from '../utils/hipaaCrypto';

export const HipaaPrivacyView: React.FC = () => {
  const {
    patient,
    phiMasked,
    togglePhiMask,
    inactivityMinutes,
    setInactivityMinutes,
    secondsRemaining,
    lockSession,
    consents,
    updateConsent,
    auditLog,
    recordAuditEvent,
  } = useMedPortal();

  const [auditFilter, setAuditFilter] = useState<'all' | HipaaAuditEntry['category']>('all');

  const filteredAudit = useMemo(() => {
    if (auditFilter === 'all') return auditLog;
    return auditLog.filter((entry) => entry.category === auditFilter);
  }, [auditFilter, auditLog]);

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const secs = (totalSeconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  const handleExportAuditCsv = async () => {
    const header = 'ID,Timestamp,Actor,Action,Resource,MaskedIP,IntegrityHash,Category';
    const rows = auditLog.map(
      (e) =>
        `"${e.id}","${e.timestamp}","${e.actor}","${e.action}","${e.resource}","${e.ipMasked}","${e.integrityHash}","${e.category}"`
    );
    downloadTextFile(
      `medportal-hipaa-audit-${new Date().toISOString().slice(0, 10)}.csv`,
      [header, ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
    await recordAuditEvent('Exported HIPAA Audit Trail CSV', 'Full Access & Disclosure Ledger', 'disclosure');
  };

  const consentItems: Array<{
    key: keyof HipaaConsents;
    title: string;
    description: string;
  }> = [
    {
      key: 'telehealthInformedConsent',
      title: 'Telehealth Video Consultation Consent',
      description: 'Authorizes encrypted audio/video visits with credentialed hospital physicians.',
    },
    {
      key: 'autoReleaseLabResults',
      title: 'Immediate Laboratory Result Release (21st Century Cures Act)',
      description: 'Publishes verified diagnostic results to your portal immediately upon lab sign-off.',
    },
    {
      key: 'caregiverProxyAccess',
      title: 'Authorized Caregiver Proxy Access',
      description: 'Allows designated emergency contact Claire Mercer to view appointment schedules.',
    },
    {
      key: 'smsAppointmentReminders',
      title: 'Minimal-PHI Appointment Alerts',
      description: 'Sends appointment date/time reminders without clinical diagnoses or test details.',
    },
    {
      key: 'encryptedResearchDeidentified',
      title: 'De-Identified Clinical Outcomes Contribution',
      description: 'Permits strictly de-identified aggregate metrics (HIPAA Safe Harbor §164.514) for hospital quality studies.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            HIPAA Privacy & Security Center
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage Protected Health Information (PHI) visibility, automatic logoff controls, authorizations, and immutable access logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => lockSession('Patient Initiated Immediate Lock')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span>Lock Session Now</span>
        </button>
      </div>

      {/* Patient PHI Vault + Session Safeguards */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* PHI Vault */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Protected Health Information (PHI) Vault
              </h2>
              <p className="text-xs text-slate-500">
                Use Privacy Shield (Alt+P) when accessing your chart in public spaces
              </p>
            </div>
            <button
              type="button"
              onClick={togglePhiMask}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                phiMasked
                  ? 'bg-teal-700 text-white border-teal-700'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {phiMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{phiMasked ? 'Unmask PHI' : 'Mask All PHI'}</span>
            </button>
          </div>

          <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 text-sm">
            <div>
              <span className="text-xs text-slate-500 block">Patient Legal Name</span>
              <span className="font-medium text-slate-900">{patient.fullName}</span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Medical Record Number (MRN)</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {maskPhiValue(patient.mrn, phiMasked, 'MRN-••••')}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Date of Birth</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {phiMasked ? '••••-••-••' : patient.dob}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">SSN (Last 4)</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {phiMasked ? '•••-••-••••' : `•••-••-${patient.ssnLast4}`}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Insurance Member ID</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {patient.insuranceProvider} · {maskPhiValue(patient.memberId, phiMasked, 'BCX-••••')}
              </span>
            </div>
            <div>
              <span className="text-xs text-slate-500 block">Primary Phone</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {phiMasked ? '(•••) •••-••••' : patient.phone}
              </span>
            </div>
            <div className="sm:col-span-2">
              <span className="text-xs text-slate-500 block">Recorded Allergies</span>
              <span className="font-medium text-slate-900">
                {phiMasked ? 'Protected allergy profile masked' : patient.allergies.join(' · ')}
              </span>
            </div>
          </div>
        </div>

        {/* Technical Safeguards Card */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-teal-700">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
              <span className="text-xs font-semibold">HIPAA §164.312 Technical Safeguards</span>
            </div>
            <h2 className="mt-2 text-base font-semibold text-slate-900">
              Automatic Session Logoff
            </h2>
            <p className="mt-1 text-xs text-slate-600 leading-relaxed">
              Idle portal sessions automatically lock and require PIN verification (demo PIN: <span className="font-mono font-semibold text-slate-900">2468</span>) to prevent unauthorized viewing.
            </p>

            <div className="mt-5 p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
              <span className="text-xs text-slate-600">Time Until Auto-Lock</span>
              <span className="text-lg font-mono tabular-nums font-semibold text-slate-900">
                {formatCountdown(secondsRemaining)}
              </span>
            </div>

            <div className="mt-4">
              <span className="text-xs font-medium text-slate-700 block mb-2">
                Inactivity Timeout Window
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[5, 15, 30].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setInactivityMinutes(mins)}
                    className={`py-2 text-xs font-mono tabular-nums font-medium rounded-lg border transition-colors ${
                      inactivityMinutes === mins
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              Transport: TLS 1.3 + AES-256
            </span>
            <span className="font-mono">45 CFR §164.312</span>
          </div>
        </div>
      </div>

      {/* Patient Consents & Authorizations */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Patient Authorizations & Disclosure Preferences
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Every preference change is cryptographically signed and recorded in your HIPAA ledger
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {consentItems.map((item) => {
            const enabled = consents[item.key];
            return (
              <div
                key={item.key}
                className="px-6 py-4 flex items-center justify-between gap-6"
              >
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{item.description}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  onClick={() => void updateConsent(item.key, !enabled)}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 ${
                    enabled ? 'bg-teal-700' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Immutable HIPAA Access & Disclosure Audit Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-teal-700" aria-hidden="true" />
              <h2 className="text-base font-semibold text-slate-900">
                HIPAA Access & Disclosure Audit Log
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Accounting of disclosures and chart access per 45 CFR §164.528
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'access', 'disclosure', 'telehealth', 'security'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAuditFilter(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                    auditFilter === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void handleExportAuditCsv()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-2.5 px-6">Timestamp (UTC)</th>
                <th className="py-2.5 px-4">Actor</th>
                <th className="py-2.5 px-4">Event / Resource</th>
                <th className="py-2.5 px-4">Source IP</th>
                <th className="py-2.5 px-6 text-right">SHA-256 Digest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredAudit.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/60">
                  <td className="py-3 px-6 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {entry.timestamp}
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                    {entry.actor}
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-medium text-slate-900">{entry.action}</span>
                    <span className="text-slate-500 block">{entry.resource}</span>
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                    {entry.ipMasked}
                  </td>
                  <td className="py-3 px-6 text-right font-mono text-slate-500 whitespace-nowrap">
                    {entry.integrityHash}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
