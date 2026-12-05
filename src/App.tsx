import React, { useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  Eye,
  EyeOff,
  FileText,
  LayoutDashboard,
  Lock,
  Menu,
  ShieldCheck,
  Video,
  X,
} from 'lucide-react';
import { AppointmentsView } from './components/AppointmentsView';
import { AvatarWithFallback } from './components/AvatarWithFallback';
import { DashboardView } from './components/DashboardView';
import { HipaaLockScreen } from './components/HipaaLockScreen';
import { HipaaPrivacyView } from './components/HipaaPrivacyView';
import { MedicalRecordsView } from './components/MedicalRecordsView';
import { LiveNotificationToasts, NotificationBellPopover } from './components/NotificationCenter';
import { TelehealthView } from './components/TelehealthView';
import { MedPortalProvider, useMedPortal } from './context/MedPortalContext';
import { PortalSection } from './types/portal';

const NAV_ITEMS: Array<{ id: PortalSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'appointments', label: 'Appointments', icon: Calendar },
  { id: 'records', label: 'Medical Records', icon: FileText },
  { id: 'telehealth', label: 'Telehealth Video', icon: Video },
  { id: 'privacy', label: 'Privacy & HIPAA', icon: ShieldCheck },
];

const SECTION_TITLES: Record<PortalSection, string> = {
  dashboard: 'Patient Overview',
  appointments: 'Appointments',
  records: 'Medical Records',
  telehealth: 'Telehealth Suite',
  privacy: 'HIPAA Privacy & Audit',
};

const PortalShell: React.FC = () => {
  const {
    activeSection,
    setActiveSection,
    patient,
    phiMasked,
    togglePhiMask,
    isLocked,
    lockSession,
    secondsRemaining,
  } = useMedPortal();

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  if (isLocked) {
    return <HipaaLockScreen />;
  }

  const handleOpenBooking = () => {
    setActiveSection('appointments');
    setBookingModalOpen(true);
  };

  const minsLeft = Math.ceil(secondsRemaining / 60);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveSection('dashboard')}
            className="text-xl font-bold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0"
          >
            MedPortal
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Primary portal navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-50 text-teal-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-400'}`}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Patient Session Footer Card */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            <AvatarWithFallback
              src={patient.avatarUrl}
              alt={patient.fullName}
              initials="JM"
              className="w-10 h-10 rounded-lg"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 truncate">{patient.fullName}</p>
              <p className="text-xs text-slate-500 font-mono tabular-nums truncate">
                {phiMasked ? 'MRN-••••-••••' : patient.mrn}
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
            <span>Auto-lock in {minsLeft}m</span>
            <button
              type="button"
              onClick={() => lockSession('Sidebar Lock Button')}
              className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900"
            >
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full border-r border-slate-200 flex flex-col justify-between z-10">
            <div>
              <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
                <span className="text-lg font-bold tracking-tight text-slate-900 font-display">
                  MedPortal
                </span>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-2 text-slate-500 hover:text-slate-900 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="px-3 py-4 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveSection(item.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-3 text-sm font-medium rounded-lg ${
                        active
                          ? 'bg-teal-50 text-teal-800'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="p-4 border-t border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <AvatarWithFallback
                  src={patient.avatarUrl}
                  alt={patient.fullName}
                  initials="JM"
                  className="w-9 h-9 rounded-lg"
                />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-slate-900 truncate">{patient.fullName}</p>
                  <p className="text-[11px] text-slate-500 font-mono truncate">
                    {phiMasked ? 'MRN-••••' : patient.mrn}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  lockSession('Mobile Drawer Lock');
                }}
                className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Lock
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar (Single Row, <= 64px height) */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          {/* Left: Mobile menu + Breadcrumb */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-1 text-slate-600 hover:text-slate-900 rounded-lg"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-slate-900 lg:hidden whitespace-nowrap">
                MedPortal
              </span>
              <span className="hidden lg:inline text-slate-400 whitespace-nowrap">MedPortal</span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="font-medium text-slate-800 truncate">
                {SECTION_TITLES[activeSection]}
              </span>
            </div>
          </div>

          {/* Right: Privacy Shield Toggle + Notification Bell + Primary Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={togglePhiMask}
              title="Toggle PHI Privacy Shield (Alt+P)"
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                phiMasked
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {phiMasked ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">
                {phiMasked ? 'Shield On' : 'Privacy Shield'}
              </span>
            </button>

            <NotificationBellPopover />

            <button
              type="button"
              onClick={handleOpenBooking}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 transition-colors whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Book Visit</span>
            </button>
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {activeSection === 'dashboard' && (
            <DashboardView onOpenBooking={handleOpenBooking} />
          )}
          {activeSection === 'appointments' && (
            <AppointmentsView
              isBookingOpen={bookingModalOpen}
              onOpenBooking={() => setBookingModalOpen(true)}
              onCloseBooking={() => setBookingModalOpen(false)}
            />
          )}
          {activeSection === 'records' && <MedicalRecordsView />}
          {activeSection === 'telehealth' && <TelehealthView />}
          {activeSection === 'privacy' && <HipaaPrivacyView />}
        </main>

        {/* Quiet Compliance Footer */}
        <footer className="border-t border-slate-200 bg-white px-4 sm:px-6 lg:px-8 py-4 text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>MedPortal Patient Health System · HIPAA Protected Workspace</span>
          <button
            type="button"
            onClick={() => setActiveSection('privacy')}
            className="text-teal-700 hover:text-teal-800 font-medium"
          >
            Notice of Privacy Practices & Audit Trail
          </button>
        </footer>
      </div>

      <LiveNotificationToasts />
    </div>
  );
};

export default function App() {
  return (
    <MedPortalProvider>
      <PortalShell />
    </MedPortalProvider>
  );
}
