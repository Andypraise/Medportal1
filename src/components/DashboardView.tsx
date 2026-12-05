import React from 'react';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  EyeOff,
  FileText,
  Pill,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { useMedPortal } from '../context/MedPortalContext';
import { AvatarWithFallback } from './AvatarWithFallback';
import { AppointmentStatusText, ClinicalFlagText } from './StatusIndicator';

interface DashboardViewProps {
  onOpenBooking: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onOpenBooking }) => {
  const {
    patient,
    physicians,
    appointments,
    records,
    vitals,
    notifications,
    phiMasked,
    setActiveSection,
    openTelehealthVisit,
    setSelectedRecordId,
    requestMedicationRefill,
    completePreVisitCheckIn,
    markNotificationRead,
  } = useMedPortal();

  const readyTelehealth = appointments.find(
    (a) => a.mode === 'telehealth' && (a.status === 'ready' || a.status === 'scheduled')
  );
  const readyPhysician = readyTelehealth
    ? physicians.find((p) => p.id === readyTelehealth.physicianId)
    : undefined;

  const upcomingAppointments = appointments
    .filter((a) => a.status !== 'cancelled' && a.status !== 'completed')
    .slice(0, 3);

  const recentLabs = records.filter((r) => r.category === 'labs').slice(0, 3);
  const activeMeds = records.filter((r) => r.category === 'medications');
  const recentAlerts = notifications.slice(0, 4);

  const maskText = (val: string, fallback = '•••') => (phiMasked ? fallback : val);

  return (
    <div className="space-y-8">
      {/* Greeting & Primary Focal Telehealth Action */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>Patient Care Overview</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {phiMasked ? 'MRN-••••-••••' : patient.mrn}
              </span>
              <span aria-hidden="true">·</span>
              <span>HIPAA Encrypted Session</span>
            </div>

            <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance">
              Good morning, {patient.fullName.split(' ')[0]}
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 max-w-2xl leading-relaxed">
              Review upcoming hospital appointments, inspect verified laboratory panels, and connect directly to your scheduled telehealth physician from one encrypted workspace.
            </p>
          </div>

          <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 text-xs text-slate-600">
              <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <span>
                {phiMasked
                  ? 'Privacy Shield active: clinical values & identifiers hidden'
                  : 'All clinical records verified and protected under HIPAA §164.312'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onOpenBooking}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>Book Visit</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('records')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors whitespace-nowrap shrink-0"
              >
                <FileText className="w-4 h-4" aria-hidden="true" />
                <span>Medical Records</span>
              </button>
            </div>
          </div>
        </div>

        {/* Dominant Telehealth Ready Card */}
        <div className="lg:col-span-5 bg-slate-900 text-white border border-slate-800 rounded-xl p-6 flex flex-col justify-between">
          {readyTelehealth && readyPhysician ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-teal-300">
                    {readyTelehealth.status === 'ready'
                      ? 'Telehealth Suite Ready'
                      : 'Next Video Consultation'}
                  </p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight text-white">
                    {readyPhysician.name}
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {readyPhysician.specialty} · {readyPhysician.department}
                  </p>
                </div>
                <AvatarWithFallback
                  src={readyPhysician.avatarUrl}
                  alt={readyPhysician.name}
                  initials="SJ"
                  className="w-12 h-12 rounded-lg border-slate-700"
                />
              </div>

              <div className="mt-5 space-y-2 text-xs text-slate-300">
                <div className="flex items-center justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Scheduled Time</span>
                  <span className="font-mono tabular-nums text-white">
                    {readyTelehealth.date} · {readyTelehealth.time}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5 border-b border-slate-800">
                  <span className="text-slate-400">Encryption Room</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {readyTelehealth.locationOrRoom}
                  </span>
                </div>
                <div className="flex items-center justify-between py-1.5">
                  <span className="text-slate-400">Reason</span>
                  <span className="text-slate-200 truncate max-w-[210px]">
                    {phiMasked ? 'Clinical follow-up (Masked)' : readyTelehealth.reason}
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => openTelehealthVisit(readyTelehealth.id)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-teal-400 rounded-lg hover:bg-teal-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-300 transition-colors whitespace-nowrap"
                >
                  <Video className="w-4 h-4" aria-hidden="true" />
                  <span>Join Video Consultation</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col justify-between h-full">
              <div>
                <p className="text-xs font-medium text-teal-300">Telehealth Consultations</p>
                <h2 className="mt-1 text-lg font-semibold text-white">
                  No Active Video Visits
                </h2>
                <p className="mt-2 text-sm text-slate-300">
                  Schedule an encrypted video visit with your care team or run a hardware check in the Telehealth suite.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenBooking}
                className="mt-6 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-900 bg-teal-400 rounded-lg hover:bg-teal-300 transition-colors whitespace-nowrap"
              >
                <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                <span>Schedule Telehealth Visit</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* 4-Column Clinical Vitals Strip */}
      <section aria-label="Latest Vital Measurements">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
          {vitals.map((vital) => (
            <div key={vital.id} className="p-5 flex flex-col justify-between">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{vital.label}</span>
                <ClinicalFlagText flag={vital.status} />
              </div>
              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                  {phiMasked ? '•••' : vital.value}
                </span>
                <span className="text-xs text-slate-500">{vital.unit}</span>
              </div>
              <p className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                {vital.measuredAt}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Split Workspace: Appointments & Labs (Left) + Medications & Live Alerts (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-6">
          {/* Upcoming Appointments Table */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Upcoming Appointments
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Confirmed hospital and telehealth visits
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('appointments')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                <span>All visits</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            {upcomingAppointments.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-sm font-medium text-slate-900">No upcoming appointments</p>
                <p className="text-xs text-slate-500 mt-1">
                  Schedule an in-person or telehealth consultation when ready.
                </p>
                <button
                  type="button"
                  onClick={onOpenBooking}
                  className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
                >
                  Book Appointment
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {upcomingAppointments.map((apt) => {
                  const doc = physicians.find((p) => p.id === apt.physicianId);
                  return (
                    <div
                      key={apt.id}
                      className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                    >
                      <div className="flex items-start gap-3.5 min-w-0">
                        <AvatarWithFallback
                          src={doc?.avatarUrl}
                          alt={doc?.name ?? 'Physician'}
                          initials="MD"
                          className="w-10 h-10 rounded-lg"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900 truncate">
                              {doc?.name}
                            </span>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <AppointmentStatusText status={apt.status} />
                          </div>
                          <p className="text-xs text-slate-600 mt-0.5 truncate">
                            {doc?.specialty} · {phiMasked ? 'Visit reason hidden' : apt.reason}
                          </p>
                          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                            {apt.date} · {apt.time} · {apt.mode === 'telehealth' ? 'Telehealth Video' : 'In-Person'}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!apt.preVisitCheckedIn && (
                          <button
                            type="button"
                            onClick={() => void completePreVisitCheckIn(apt.id)}
                            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                          >
                            Check In
                          </button>
                        )}
                        {apt.mode === 'telehealth' && (
                          <button
                            type="button"
                            onClick={() => openTelehealthVisit(apt.id)}
                            className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap"
                          >
                            Join Room
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Laboratory Results */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Recent Laboratory Panels
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Signed pathology & diagnostic reports
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('records')}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap shrink-0"
              >
                <span>Open chart</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-6">Report Name</th>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-6 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {recentLabs.map((rec) => (
                    <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6">
                        <div className="font-medium text-slate-900">{rec.title}</div>
                        <div className="text-xs text-slate-500">{rec.orderingPhysician}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                        {rec.date}
                      </td>
                      <td className="py-3 px-4">
                        <ClinicalFlagText flag={rec.flag} />
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedRecordId(rec.id);
                            setActiveSection('records');
                          }}
                          className="text-xs font-medium text-teal-700 hover:text-teal-800 whitespace-nowrap"
                        >
                          View Report
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-6">
          {/* Active Prescriptions */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Active Prescriptions
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  e-Prescribe pharmacy refills
                </p>
              </div>
              <Pill className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </div>

            <div className="divide-y divide-slate-200">
              {activeMeds.map((med) => (
                <div key={med.id} className="px-6 py-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {phiMasked ? 'Prescription Masked (PHI)' : med.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {phiMasked
                        ? 'Dosage hidden while Privacy Shield is active'
                        : `${med.medicationDetails?.frequency} · ${med.medicationDetails?.refillsRemaining} refills left`}
                    </p>
                  </div>
                  <div className="shrink-0">
                    {med.medicationDetails?.refillStatus === 'refill-requested' ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Requested</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void requestMedicationRefill(med.id)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                      >
                        Request Refill
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Real-Time Clinical Alerts Feed */}
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Live Clinical Notifications
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Real-time updates from your care team
                </p>
              </div>
              {phiMasked && (
                <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Masked</span>
                </span>
              )}
            </div>

            <div className="divide-y divide-slate-200">
              {recentAlerts.map((notif) => (
                <div
                  key={notif.id}
                  className={`px-6 py-3.5 flex flex-col gap-1.5 ${
                    !notif.read ? 'bg-teal-50/40' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-slate-900">
                      {notif.title}
                    </p>
                    <span className="text-xs text-slate-400 font-mono tabular-nums whitespace-nowrap shrink-0">
                      {notif.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {phiMasked ? 'Clinical notification summary protected by Privacy Shield.' : notif.message}
                  </p>
                  {notif.actionSection && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          markNotificationRead(notif.id);
                          if (notif.appointmentId) {
                            openTelehealthVisit(notif.appointmentId);
                          } else {
                            if (notif.recordId) setSelectedRecordId(notif.recordId);
                            setActiveSection(notif.actionSection!);
                          }
                        }}
                        className="text-xs font-medium text-teal-700 hover:text-teal-800"
                      >
                        {notif.actionLabel ?? 'Open'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
