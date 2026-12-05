import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  INITIAL_APPOINTMENTS,
  INITIAL_AUDIT_LOG,
  INITIAL_CONSENTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_RECORDS,
  INITIAL_VITALS,
  PATIENT_PROFILE,
  PHYSICIANS,
} from '../data/clinicalData';
import {
  Appointment,
  HipaaAuditEntry,
  HipaaConsents,
  MedicalRecord,
  NotificationCategory,
  PatientProfile,
  Physician,
  PortalNotification,
  PortalSection,
  VisitMode,
  VitalSnapshot,
} from '../types/portal';
import { computeSha256Short } from '../utils/hipaaCrypto';

interface BookAppointmentInput {
  physicianId: string;
  date: string;
  time: string;
  mode: VisitMode;
  reason: string;
}

interface MedPortalContextValue {
  activeSection: PortalSection;
  setActiveSection: (section: PortalSection) => void;
  patient: PatientProfile;
  physicians: Physician[];
  appointments: Appointment[];
  records: MedicalRecord[];
  vitals: VitalSnapshot[];
  notifications: PortalNotification[];
  toasts: PortalNotification[];
  auditLog: HipaaAuditEntry[];
  consents: HipaaConsents;
  phiMasked: boolean;
  togglePhiMask: () => void;
  isLocked: boolean;
  lockSession: (reason?: string) => void;
  unlockSession: (pin: string) => boolean;
  inactivityMinutes: number;
  setInactivityMinutes: (minutes: number) => void;
  secondsRemaining: number;
  activeTelehealthAppointmentId: string;
  openTelehealthVisit: (appointmentId: string) => void;
  selectedRecordId: string | null;
  setSelectedRecordId: (id: string | null) => void;
  bookAppointment: (input: BookAppointmentInput) => Promise<Appointment>;
  rescheduleAppointment: (id: string, date: string, time: string) => Promise<void>;
  cancelAppointment: (id: string) => Promise<void>;
  completePreVisitCheckIn: (id: string) => Promise<void>;
  completeTelehealthVisit: (id: string) => Promise<void>;
  requestMedicationRefill: (recordId: string) => Promise<void>;
  updateConsent: (key: keyof HipaaConsents, value: boolean) => Promise<void>;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  dismissToast: (id: string) => void;
  triggerLiveNotification: (preset?: NotificationCategory) => void;
  recordAuditEvent: (
    action: string,
    resource: string,
    category: HipaaAuditEntry['category']
  ) => Promise<void>;
}

const MedPortalContext = createContext<MedPortalContextValue | undefined>(undefined);

const PATIENT_PIN = '2468';

export const MedPortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSection, setActiveSection] = useState<PortalSection>('dashboard');
  const [appointments, setAppointments] = useState<Appointment[]>(INITIAL_APPOINTMENTS);
  const [records, setRecords] = useState<MedicalRecord[]>(INITIAL_RECORDS);
  const [notifications, setNotifications] = useState<PortalNotification[]>(INITIAL_NOTIFICATIONS);
  const [toasts, setToasts] = useState<PortalNotification[]>([]);
  const [auditLog, setAuditLog] = useState<HipaaAuditEntry[]>(INITIAL_AUDIT_LOG);
  const [consents, setConsents] = useState<HipaaConsents>(INITIAL_CONSENTS);
  const [phiMasked, setPhiMasked] = useState<boolean>(false);
  const [isLocked, setIsLocked] = useState<boolean>(false);
  const [inactivityMinutes, setInactivityMinutes] = useState<number>(15);
  const [secondsRemaining, setSecondsRemaining] = useState<number>(15 * 60);
  const [activeTelehealthAppointmentId, setActiveTelehealthAppointmentId] = useState<string>('apt-101');
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);

  const channelRef = useRef<BroadcastChannel | null>(null);

  const formatUtcNow = () => {
    const now = new Date();
    return now.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  };

  const recordAuditEvent = useCallback(
    async (
      action: string,
      resource: string,
      category: HipaaAuditEntry['category']
    ) => {
      const timestamp = formatUtcNow();
      const digest = await computeSha256Short(`${timestamp}|${action}|${resource}|${PATIENT_PROFILE.mrn}`);
      const entry: HipaaAuditEntry = {
        id: `aud-${Date.now().toString().slice(-5)}`,
        timestamp,
        actor: `${PATIENT_PROFILE.fullName} (Patient)`,
        action,
        resource,
        ipMasked: '172.16.4.•••',
        integrityHash: digest,
        category,
      };
      setAuditLog((prev) => [entry, ...prev]);
    },
    []
  );

  const pushNotification = useCallback(
    (notif: Omit<PortalNotification, 'id' | 'timestamp' | 'read'>, broadcast = true) => {
      const item: PortalNotification = {
        ...notif,
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: 'Just now',
        read: false,
      };
      setNotifications((prev) => [item, ...prev]);
      setToasts((prev) => [item, ...prev].slice(0, 3));
      if (broadcast && channelRef.current) {
        channelRef.current.postMessage({ type: 'PORTAL_NOTIFICATION', payload: item });
      }
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== item.id));
      }, 6500);
    },
    []
  );

  // Cross-tab real-time BroadcastChannel synchronization
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel('medportal_realtime_v1');
      channelRef.current = channel;
      channel.onmessage = (event) => {
        if (event.data?.type === 'PORTAL_NOTIFICATION' && event.data.payload) {
          const item = event.data.payload as PortalNotification;
          setNotifications((prev) => [item, ...prev]);
          setToasts((prev) => [item, ...prev].slice(0, 3));
        }
      };
      return () => {
        channel.close();
        channelRef.current = null;
      };
    }
    return undefined;
  }, []);

  // Scheduled background clinical pulse notification after user explores the portal (18s dwell)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      pushNotification({
        category: 'telehealth',
        title: 'Dr. Sarah Jenkins joined Telehealth Room',
        message: 'Your cardiologist is online and ready in Encrypted Room E2EE-904.',
        actionSection: 'telehealth',
        actionLabel: 'Join Video Call',
        appointmentId: 'apt-101',
      });
    }, 18000);
    return () => window.clearTimeout(timer);
  }, [pushNotification]);

  // HIPAA Automatic Logoff Countdown (§164.312(a)(2)(iii))
  useEffect(() => {
    setSecondsRemaining(inactivityMinutes * 60);
  }, [inactivityMinutes]);

  useEffect(() => {
    if (isLocked) return undefined;

    const resetTimer = () => {
      setSecondsRemaining(inactivityMinutes * 60);
    };

    const events = ['mousedown', 'keydown', 'touchstart', 'scroll'];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));

    const interval = window.setInterval(() => {
      setSecondsRemaining((prev) => {
        if (prev <= 1) {
          setIsLocked(true);
          void recordAuditEvent(
            'Automatic HIPAA Inactivity Lockout',
            `Session locked after ${inactivityMinutes}m idle`,
            'security'
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
      window.clearInterval(interval);
    };
  }, [inactivityMinutes, isLocked, recordAuditEvent]);

  const togglePhiMask = useCallback(() => {
    setPhiMasked((prev) => {
      const next = !prev;
      void recordAuditEvent(
        next ? 'Enabled PHI Privacy Shield' : 'Disabled PHI Privacy Shield',
        'Global UI Patient Identifiers & Clinical Metrics',
        'security'
      );
      return next;
    });
  }, [recordAuditEvent]);

  // Keyboard shortcut Alt+P for instant Privacy Shield toggle
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        togglePhiMask();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [togglePhiMask]);

  const lockSession = useCallback(
    (reason = 'Manual Patient Lock') => {
      setIsLocked(true);
      void recordAuditEvent('Locked Portal Session', reason, 'security');
    },
    [recordAuditEvent]
  );

  const unlockSession = useCallback(
    (pin: string) => {
      if (pin === PATIENT_PIN) {
        setIsLocked(false);
        setSecondsRemaining(inactivityMinutes * 60);
        void recordAuditEvent('Authenticated & Unlocked Session', 'MedPortal Patient Session', 'security');
        return true;
      }
      return false;
    },
    [inactivityMinutes, recordAuditEvent]
  );

  const openTelehealthVisit = useCallback(
    (appointmentId: string) => {
      setActiveTelehealthAppointmentId(appointmentId);
      setActiveSection('telehealth');
      void recordAuditEvent(
        'Opened Telehealth Waiting Room',
        `Appointment ${appointmentId}`,
        'telehealth'
      );
    },
    [recordAuditEvent]
  );

  const bookAppointment = useCallback(
    async (input: BookAppointmentInput) => {
      const doc = PHYSICIANS.find((p) => p.id === input.physicianId) ?? PHYSICIANS[0];
      const newApt: Appointment = {
        id: `apt-${Math.floor(200 + Math.random() * 799)}`,
        physicianId: input.physicianId,
        date: input.date,
        time: input.time,
        durationMinutes: input.mode === 'telehealth' ? 30 : 40,
        mode: input.mode,
        status: 'scheduled',
        reason: input.reason.trim(),
        locationOrRoom:
          input.mode === 'telehealth'
            ? `Encrypted Video Room · E2EE-${Math.floor(100 + Math.random() * 899)}`
            : doc.location,
        preVisitCheckedIn: false,
        copayAmount: input.mode === 'telehealth' ? 25 : 35,
      };
      setAppointments((prev) => [newApt, ...prev]);
      await recordAuditEvent(
        'Scheduled New Appointment',
        `${doc.name} on ${input.date} at ${input.time} (${input.mode})`,
        'access'
      );
      pushNotification({
        category: 'appointments',
        title: `Appointment confirmed with ${doc.name}`,
        message: `${input.mode === 'telehealth' ? 'Telehealth Video' : 'In-Person'} visit scheduled for ${input.date} at ${input.time}.`,
        actionSection: 'appointments',
        actionLabel: 'View Schedule',
        appointmentId: newApt.id,
      });
      return newApt;
    },
    [pushNotification, recordAuditEvent]
  );

  const rescheduleAppointment = useCallback(
    async (id: string, date: string, time: string) => {
      setAppointments((prev) =>
        prev.map((apt) => (apt.id === id ? { ...apt, date, time, status: 'scheduled' } : apt))
      );
      await recordAuditEvent('Rescheduled Appointment', `Appointment ${id} -> ${date} ${time}`, 'access');
      pushNotification({
        category: 'appointments',
        title: 'Appointment time updated',
        message: `Visit ${id.toUpperCase()} moved to ${date} at ${time}.`,
        actionSection: 'appointments',
        actionLabel: 'View Schedule',
      });
    },
    [pushNotification, recordAuditEvent]
  );

  const cancelAppointment = useCallback(
    async (id: string) => {
      setAppointments((prev) =>
        prev.map((apt) => (apt.id === id ? { ...apt, status: 'cancelled' } : apt))
      );
      await recordAuditEvent('Cancelled Appointment', `Appointment ${id}`, 'access');
      pushNotification({
        category: 'appointments',
        title: 'Appointment cancelled',
        message: `Visit ${id.toUpperCase()} has been cancelled and removed from your active queue.`,
        actionSection: 'appointments',
        actionLabel: 'Rebook Visit',
      });
    },
    [pushNotification, recordAuditEvent]
  );

  const completePreVisitCheckIn = useCallback(
    async (id: string) => {
      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === id
            ? {
                ...apt,
                preVisitCheckedIn: true,
                status: apt.mode === 'telehealth' ? 'ready' : 'checked-in',
              }
            : apt
        )
      );
      await recordAuditEvent('Completed Pre-Visit HIPAA Check-In', `Appointment ${id}`, 'access');
      pushNotification({
        category: 'appointments',
        title: 'Pre-visit check-in verified',
        message: 'Medications, allergies, and HIPAA telehealth consent confirmed.',
        actionSection: 'appointments',
        actionLabel: 'View Details',
      });
    },
    [pushNotification, recordAuditEvent]
  );

  const completeTelehealthVisit = useCallback(
    async (id: string) => {
      setAppointments((prev) =>
        prev.map((apt) =>
          apt.id === id ? { ...apt, status: 'completed', notes: 'Telehealth consultation completed.' } : apt
        )
      );
      await recordAuditEvent('Completed Encrypted Telehealth Visit', `Appointment ${id}`, 'telehealth');
      pushNotification({
        category: 'telehealth',
        title: 'Telehealth visit summary archived',
        message: 'Encrypted clinical encounter notes have been added to your medical record.',
        actionSection: 'records',
        actionLabel: 'View Records',
      });
    },
    [pushNotification, recordAuditEvent]
  );

  const requestMedicationRefill = useCallback(
    async (recordId: string) => {
      let medTitle = '';
      setRecords((prev) =>
        prev.map((rec) => {
          if (rec.id === recordId && rec.medicationDetails) {
            medTitle = rec.title;
            return {
              ...rec,
              medicationDetails: {
                ...rec.medicationDetails,
                refillStatus: 'refill-requested',
              },
            };
          }
          return rec;
        })
      );
      await recordAuditEvent(
        'Requested Prescription Refill',
        medTitle || recordId,
        'disclosure'
      );
      pushNotification({
        category: 'labs',
        title: 'Pharmacy refill request transmitted',
        message: `${medTitle || 'Prescription'} sent via e-Prescribe to MedPortal Central Pharmacy.`,
        actionSection: 'records',
        actionLabel: 'Track Refill',
        recordId,
      });
    },
    [pushNotification, recordAuditEvent]
  );

  const updateConsent = useCallback(
    async (key: keyof HipaaConsents, value: boolean) => {
      setConsents((prev) => ({ ...prev, [key]: value }));
      await recordAuditEvent(
        value ? 'Granted HIPAA Authorization' : 'Revoked HIPAA Authorization',
        `Preference: ${key}`,
        'disclosure'
      );
    },
    [recordAuditEvent]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const triggerLiveNotification = useCallback(
    (preset?: NotificationCategory) => {
      const choice = preset ?? (['labs', 'telehealth', 'appointments', 'security'][
        Math.floor(Math.random() * 4)
      ] as NotificationCategory);

      if (choice === 'labs') {
        pushNotification({
          category: 'labs',
          title: 'Updated Hemoglobin A1c result available',
          message: 'Result 5.3% (Normal range) signed by Dr. Kenji Tanaka and encrypted to your chart.',
          actionSection: 'records',
          actionLabel: 'Inspect Result',
          recordId: 'rec-202',
        });
      } else if (choice === 'telehealth') {
        pushNotification({
          category: 'telehealth',
          title: 'Telehealth audio/video check passed',
          message: 'Dr. Sarah Jenkins is waiting in Encrypted Video Room E2EE-904.',
          actionSection: 'telehealth',
          actionLabel: 'Join Video Call',
          appointmentId: 'apt-101',
        });
      } else if (choice === 'appointments') {
        pushNotification({
          category: 'appointments',
          title: 'Reminder: Fasting required Dec 12',
          message: 'Please fast 8 hours before your 10:15 AM preventive physical with Dr. Kenji Tanaka.',
          actionSection: 'appointments',
          actionLabel: 'Open Visit',
        });
      } else {
        pushNotification({
          category: 'security',
          title: 'HIPAA integrity check verified',
          message: 'Audit chain SHA-256 verification passed with zero anomalies.',
          actionSection: 'privacy',
          actionLabel: 'View Audit Trail',
        });
      }
    },
    [pushNotification]
  );

  const value = useMemo<MedPortalContextValue>(
    () => ({
      activeSection,
      setActiveSection,
      patient: PATIENT_PROFILE,
      physicians: PHYSICIANS,
      appointments,
      records,
      vitals: INITIAL_VITALS,
      notifications,
      toasts,
      auditLog,
      consents,
      phiMasked,
      togglePhiMask,
      isLocked,
      lockSession,
      unlockSession,
      inactivityMinutes,
      setInactivityMinutes,
      secondsRemaining,
      activeTelehealthAppointmentId,
      openTelehealthVisit,
      selectedRecordId,
      setSelectedRecordId,
      bookAppointment,
      rescheduleAppointment,
      cancelAppointment,
      completePreVisitCheckIn,
      completeTelehealthVisit,
      requestMedicationRefill,
      updateConsent,
      markNotificationRead,
      markAllNotificationsRead,
      dismissToast,
      triggerLiveNotification,
      recordAuditEvent,
    }),
    [
      activeSection,
      appointments,
      records,
      notifications,
      toasts,
      auditLog,
      consents,
      phiMasked,
      togglePhiMask,
      isLocked,
      lockSession,
      unlockSession,
      inactivityMinutes,
      secondsRemaining,
      activeTelehealthAppointmentId,
      openTelehealthVisit,
      selectedRecordId,
      bookAppointment,
      rescheduleAppointment,
      cancelAppointment,
      completePreVisitCheckIn,
      completeTelehealthVisit,
      requestMedicationRefill,
      updateConsent,
      markNotificationRead,
      markAllNotificationsRead,
      dismissToast,
      triggerLiveNotification,
      recordAuditEvent,
    ]
  );

  return <MedPortalContext.Provider value={value}>{children}</MedPortalContext.Provider>;
};

export function useMedPortal(): MedPortalContextValue {
  const ctx = useContext(MedPortalContext);
  if (!ctx) {
    throw new Error('useMedPortal must be used within MedPortalProvider');
  }
  return ctx;
}
