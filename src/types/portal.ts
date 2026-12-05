export type PortalSection =
  | 'dashboard'
  | 'appointments'
  | 'records'
  | 'telehealth'
  | 'privacy';

export type VisitMode = 'telehealth' | 'in-person';

export type AppointmentStatus =
  | 'scheduled'
  | 'checked-in'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface Physician {
  id: string;
  name: string;
  credentials: string;
  specialty: string;
  department: string;
  location: string;
  avatarUrl: string;
  telehealthVideoUrl?: string;
  npi: string;
  nextAvailable: string;
}

export interface Appointment {
  id: string;
  physicianId: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g., "09:30 AM"
  durationMinutes: number;
  mode: VisitMode;
  status: AppointmentStatus;
  reason: string;
  locationOrRoom: string;
  preVisitCheckedIn: boolean;
  copayAmount: number;
  notes?: string;
}

export type RecordCategory = 'labs' | 'notes' | 'medications' | 'imaging';

export type ClinicalFlag = 'normal' | 'borderline' | 'attention';

export interface LabMetric {
  analyte: string;
  value: string;
  unit: string;
  referenceRange: string;
  flag: ClinicalFlag;
}

export interface MedicalRecord {
  id: string;
  category: RecordCategory;
  title: string;
  date: string;
  orderingPhysician: string;
  department: string;
  summary: string;
  flag: ClinicalFlag;
  encryptedHash: string;
  metrics?: LabMetric[];
  soapNote?: {
    subjective: string;
    objective: string;
    assessment: string;
    plan: string;
  };
  medicationDetails?: {
    dosage: string;
    frequency: string;
    pharmacy: string;
    refillsRemaining: number;
    prescribedDate: string;
    refillStatus: 'active' | 'refill-requested' | 'completed';
  };
  imagingDetails?: {
    modality: string;
    bodySite: string;
    findings: string;
    impression: string;
  };
}

export interface VitalSnapshot {
  id: string;
  label: string;
  value: string;
  unit: string;
  measuredAt: string;
  status: ClinicalFlag;
}

export type NotificationCategory =
  | 'telehealth'
  | 'labs'
  | 'appointments'
  | 'security';

export interface PortalNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  actionSection?: PortalSection;
  actionLabel?: string;
  appointmentId?: string;
  recordId?: string;
}

export interface HipaaAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  resource: string;
  ipMasked: string;
  integrityHash: string;
  category: 'access' | 'disclosure' | 'telehealth' | 'security';
}

export interface HipaaConsents {
  telehealthInformedConsent: boolean;
  autoReleaseLabResults: boolean;
  caregiverProxyAccess: boolean;
  smsAppointmentReminders: boolean;
  encryptedResearchDeidentified: boolean;
}

export interface PatientProfile {
  id: string;
  fullName: string;
  dob: string;
  mrn: string;
  ssnLast4: string;
  bloodType: string;
  email: string;
  phone: string;
  address: string;
  insuranceProvider: string;
  memberId: string;
  emergencyContact: string;
  allergies: string[];
  avatarUrl: string;
}
