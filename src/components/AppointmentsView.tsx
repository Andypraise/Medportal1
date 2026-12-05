import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { useMedPortal } from '../context/MedPortalContext';
import { VisitMode } from '../types/portal';
import { AvatarWithFallback } from './AvatarWithFallback';
import { AppointmentStatusText } from './StatusIndicator';

interface AppointmentsViewProps {
  isBookingOpen: boolean;
  onOpenBooking: () => void;
  onCloseBooking: () => void;
}

const TIME_SLOTS = ['09:00 AM', '10:30 AM', '01:15 PM', '02:30 PM', '04:00 PM'];

export const AppointmentsView: React.FC<AppointmentsViewProps> = ({
  isBookingOpen,
  onOpenBooking,
  onCloseBooking,
}) => {
  const {
    appointments,
    physicians,
    phiMasked,
    bookAppointment,
    rescheduleAppointment,
    cancelAppointment,
    completePreVisitCheckIn,
    openTelehealthVisit,
  } = useMedPortal();

  const [tab, setTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');
  const [modeFilter, setModeFilter] = useState<'all' | VisitMode>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Booking modal state
  const [selectedPhysicianId, setSelectedPhysicianId] = useState(physicians[0].id);
  const [visitMode, setVisitMode] = useState<VisitMode>('telehealth');
  const [visitDate, setVisitDate] = useState('2026-12-10');
  const [visitTime, setVisitTime] = useState('10:30 AM');
  const [visitReason, setVisitReason] = useState('');
  const [hipaaConsent, setHipaaConsent] = useState(true);
  const [bookingError, setBookingError] = useState('');

  // Reschedule & Check-in modal state
  const [rescheduleTargetId, setRescheduleTargetId] = useState<string | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('2026-12-14');
  const [rescheduleTime, setRescheduleTime] = useState('01:15 PM');

  const [checkInTargetId, setCheckInTargetId] = useState<string | null>(null);
  const [confirmMeds, setConfirmMeds] = useState(true);
  const [confirmAllergies, setConfirmAllergies] = useState(true);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      if (tab === 'upcoming' && (apt.status === 'completed' || apt.status === 'cancelled')) {
        return false;
      }
      if (tab === 'past' && apt.status !== 'completed') return false;
      if (tab === 'cancelled' && apt.status !== 'cancelled') return false;
      if (modeFilter !== 'all' && apt.mode !== modeFilter) return false;

      if (searchQuery.trim()) {
        const doc = physicians.find((p) => p.id === apt.physicianId);
        const haystack = `${doc?.name ?? ''} ${doc?.specialty ?? ''} ${apt.reason} ${apt.date}`.toLowerCase();
        if (!haystack.includes(searchQuery.trim().toLowerCase())) return false;
      }
      return true;
    });
  }, [appointments, modeFilter, physicians, searchQuery, tab]);

  const handleBookSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!visitReason.trim()) {
      setBookingError('Please provide a brief clinical reason for your appointment.');
      return;
    }
    if (!hipaaConsent) {
      setBookingError('HIPAA Notice of Privacy Practices acknowledgement is required.');
      return;
    }
    setBookingError('');
    await bookAppointment({
      physicianId: selectedPhysicianId,
      date: visitDate,
      time: visitTime,
      mode: visitMode,
      reason: visitReason,
    });
    setVisitReason('');
    setTab('upcoming');
    onCloseBooking();
  };

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rescheduleTargetId) return;
    await rescheduleAppointment(rescheduleTargetId, rescheduleDate, rescheduleTime);
    setRescheduleTargetId(null);
  };

  const handleCheckInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInTargetId) return;
    await completePreVisitCheckIn(checkInTargetId);
    setCheckInTargetId(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Appointments & Visits
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Schedule hospital or encrypted telehealth visits, complete pre-visit check-in, and manage timings.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBooking}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors whitespace-nowrap shrink-0"
        >
          <CalendarPlus className="w-4 h-4" aria-hidden="true" />
          <span>Book Appointment</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Segmented Tabs */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
            {(['upcoming', 'past', 'cancelled'] as const).map((item) => (
              <button
                key={item}
                type="button"
                role="tab"
                aria-selected={tab === item}
                onClick={() => setTab(item)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item === 'upcoming' ? 'Upcoming' : item === 'past' ? 'Past Visits' : 'Cancelled'}
              </button>
            ))}
          </div>

          {/* Visit Mode Filter */}
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(['all', 'telehealth', 'in-person'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setModeFilter(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  modeFilter === mode
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {mode === 'all' ? 'All Modes' : mode === 'telehealth' ? 'Telehealth' : 'In-Person'}
              </button>
            ))}
          </div>
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-72">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search physician, specialty..."
            aria-label="Search appointments"
            className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:border-teal-600"
          />
        </div>
      </div>

      {/* Appointments List */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filteredAppointments.length === 0 ? (
          <div className="p-10 text-center">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-900">
              No matching appointments found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Adjust your filters or schedule a new hospital or telehealth visit.
            </p>
            <button
              type="button"
              onClick={onOpenBooking}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors"
            >
              Book New Visit
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {filteredAppointments.map((apt) => {
              const doc = physicians.find((p) => p.id === apt.physicianId);
              const isActionable = apt.status !== 'cancelled' && apt.status !== 'completed';
              return (
                <div
                  key={apt.id}
                  className="p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5 hover:bg-slate-50/50 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <AvatarWithFallback
                      src={doc?.avatarUrl}
                      alt={doc?.name ?? 'Physician'}
                      initials="MD"
                      className="w-12 h-12 rounded-lg"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-semibold text-slate-900">
                          {doc?.name}
                        </h3>
                        <span className="text-xs text-slate-500">{doc?.credentials}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <AppointmentStatusText status={apt.status} />
                      </div>

                      <p className="text-sm text-slate-700">
                        {doc?.specialty} · {phiMasked ? 'Clinical reason masked (Privacy Shield)' : apt.reason}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                        <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                          <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {apt.date} at {apt.time} ({apt.durationMinutes} min)
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          {apt.mode === 'telehealth' ? (
                            <Video className="w-3.5 h-3.5 text-teal-600" aria-hidden="true" />
                          ) : (
                            <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          )}
                          {apt.locationOrRoom}
                        </span>
                        <span className="font-mono tabular-nums">
                          Copay: ${apt.copayAmount}
                        </span>
                      </div>
                    </div>
                  </div>

                  {isActionable && (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {!apt.preVisitCheckedIn ? (
                        <button
                          type="button"
                          onClick={() => setCheckInTargetId(apt.id)}
                          className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                        >
                          Pre-Visit Check-In
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Checked In</span>
                        </span>
                      )}

                      {apt.mode === 'telehealth' && (
                        <button
                          type="button"
                          onClick={() => openTelehealthVisit(apt.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 whitespace-nowrap"
                        >
                          <Video className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Join Video Call</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setRescheduleTargetId(apt.id);
                          setRescheduleDate(apt.date);
                          setRescheduleTime(apt.time);
                        }}
                        className="px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                      >
                        Reschedule
                      </button>

                      <button
                        type="button"
                        onClick={() => void cancelAppointment(apt.id)}
                        className="px-3 py-2 text-xs font-medium text-rose-700 hover:text-rose-800 whitespace-nowrap"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Book Appointment Modal */}
      {isBookingOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-visit-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 id="book-visit-title" className="text-lg font-semibold text-slate-900">
                  Schedule New Consultation
                </h2>
                <p className="text-xs text-slate-500">
                  Select a specialist, visit format, and preferred time slot
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseBooking}
                aria-label="Close booking dialog"
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={(e) => void handleBookSubmit(e)} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-2">
                  Select Attending Physician
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {physicians.map((doc) => {
                    const selected = selectedPhysicianId === doc.id;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setSelectedPhysicianId(doc.id)}
                        className={`p-3 rounded-lg border text-left flex items-center gap-3 transition-colors ${
                          selected
                            ? 'border-teal-700 bg-teal-50/50'
                            : 'border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        <AvatarWithFallback
                          src={doc.avatarUrl}
                          alt={doc.name}
                          initials="MD"
                          className="w-10 h-10 rounded-lg"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 truncate">{doc.name}</p>
                          <p className="text-xs text-slate-500 truncate">{doc.specialty}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Visit Format
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setVisitMode('telehealth')}
                      className={`py-2 text-xs font-medium rounded-md transition-colors ${
                        visitMode === 'telehealth'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Telehealth Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisitMode('in-person')}
                      className={`py-2 text-xs font-medium rounded-md transition-colors ${
                        visitMode === 'in-person'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      In-Person Clinic
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="visit-date" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Preferred Date
                  </label>
                  <input
                    id="visit-date"
                    type="date"
                    min="2026-12-05"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:border-teal-600"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Available Time Slots
                </label>
                <div className="flex flex-wrap gap-2">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setVisitTime(slot)}
                      className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg border transition-colors ${
                        visitTime === slot
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="visit-reason" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reason for Visit / Clinical Symptoms
                </label>
                <textarea
                  id="visit-reason"
                  rows={3}
                  value={visitReason}
                  onChange={(e) => setVisitReason(e.target.value)}
                  placeholder="Describe symptoms, prescription questions, or follow-up details..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                  required
                />
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hipaaConsent}
                  onChange={(e) => setHipaaConsent(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>
                  I consent to encrypted clinical scheduling and telehealth communications under the MedPortal HIPAA Notice of Privacy Practices.
                </span>
              </label>

              {bookingError && (
                <p className="text-xs font-medium text-rose-700">{bookingError}</p>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={onCloseBooking}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  Confirm Appointment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reschedule Modal */}
      {rescheduleTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900">Reschedule Visit</h2>
              <button
                type="button"
                onClick={() => setRescheduleTargetId(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleRescheduleSubmit(e)} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  New Date
                </label>
                <input
                  type="date"
                  min="2026-12-05"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  New Time Slot
                </label>
                <div className="flex flex-wrap gap-2">
                  {TIME_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setRescheduleTime(slot)}
                      className={`px-3 py-1.5 text-xs font-mono tabular-nums rounded-lg border ${
                        rescheduleTime === slot
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 text-slate-700'
                      }`}
                    >
                      {slot}
                    </button>
                  ))}
                </div>
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setRescheduleTargetId(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800"
                >
                  Save New Time
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Pre-Visit HIPAA Check-In Modal */}
      {checkInTargetId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md shadow-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-teal-700" aria-hidden="true" />
                <h2 className="text-base font-semibold text-slate-900">Pre-Visit Verification</h2>
              </div>
              <button
                type="button"
                onClick={() => setCheckInTargetId(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => void handleCheckInSubmit(e)} className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Confirm your clinical intake details prior to opening your appointment room.
              </p>
              <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmMeds}
                  onChange={(e) => setConfirmMeds(e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-teal-700"
                />
                <span>My active medications (Rosuvastatin 5 mg, Vitamin D3) remain unchanged.</span>
              </label>
              <label className="flex items-start gap-2.5 text-sm text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmAllergies}
                  onChange={(e) => setConfirmAllergies(e.target.checked)}
                  className="mt-1 rounded border-slate-300 text-teal-700"
                />
                <span>My recorded allergies (Penicillin, Latex) are accurate.</span>
              </label>
              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCheckInTargetId(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!confirmMeds || !confirmAllergies}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50"
                >
                  Complete Check-In
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
