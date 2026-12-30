import type { UserRole } from './schemas.js';

export type AppSection =
  | 'dashboard'
  | 'appointments'
  | 'patients'
  | 'consultation'
  | 'orders'
  | 'pharmacy'
  | 'messages'
  | 'billing'
  | 'staff'
  | 'sync'
  | 'audit';

export type AssistantTab = 'brief' | 'soap' | 'pharmacology' | 'followup';

export interface RoleCapabilities {
  role: UserRole;
  roleLabel: string;
  defaultSection: AppSection;
  allowedSections: AppSection[];
  canViewClinicalChart: boolean;
  canViewSoapNotes: boolean;
  canSignEncounter: boolean;
  canDraftEncounter: boolean;
  canConsult: boolean;
  canPrescribe: boolean;
  canRecordVitals: boolean;
  canAddAllergy: boolean;
  canVerifyPharmacy: boolean;
  canViewAudit: boolean;
  canUseAssistant: boolean;
  canDraftSoapWithAssistant: boolean;
  assistantTabs: AssistantTab[];
  canOrderDiagnostics: boolean;
  canManageOrders: boolean;
  canCreateReferral: boolean;
  canManageReferrals: boolean;
  canViewBilling: boolean;
  canManageBilling: boolean;
  canViewStaff: boolean;
  canManageStaff: boolean;
  canUseMessages: boolean;
  canRecordImmunization: boolean;
}

const CAPABILITIES_BY_ROLE: Record<UserRole, RoleCapabilities> = {
  PHYSICIAN: {
    role: 'PHYSICIAN',
    roleLabel: 'Physician',
    defaultSection: 'dashboard',
    allowedSections: ['dashboard', 'appointments', 'patients', 'consultation', 'orders', 'messages', 'pharmacy', 'sync'],
    canViewClinicalChart: true,
    canViewSoapNotes: true,
    canSignEncounter: true,
    canDraftEncounter: true,
    canConsult: true,
    canPrescribe: true,
    canRecordVitals: true,
    canAddAllergy: true,
    canVerifyPharmacy: false,
    canViewAudit: false,
    canUseAssistant: true,
    canDraftSoapWithAssistant: true,
    assistantTabs: ['brief', 'soap', 'pharmacology', 'followup'],
    canOrderDiagnostics: true,
    canManageOrders: true,
    canCreateReferral: true,
    canManageReferrals: true,
    canViewBilling: false,
    canManageBilling: false,
    canViewStaff: true,
    canManageStaff: false,
    canUseMessages: true,
    canRecordImmunization: true,
  },
  PHARMACIST: {
    role: 'PHARMACIST',
    roleLabel: 'Pharmacist',
    defaultSection: 'pharmacy',
    allowedSections: ['pharmacy', 'patients', 'messages', 'sync'],
    canViewClinicalChart: true,
    canViewSoapNotes: false,
    canSignEncounter: false,
    canDraftEncounter: false,
    canConsult: false,
    canPrescribe: false,
    canRecordVitals: false,
    canAddAllergy: true,
    canVerifyPharmacy: true,
    canViewAudit: false,
    canUseAssistant: true,
    canDraftSoapWithAssistant: false,
    assistantTabs: ['brief', 'pharmacology', 'followup'],
    canOrderDiagnostics: false,
    canManageOrders: false,
    canCreateReferral: false,
    canManageReferrals: false,
    canViewBilling: false,
    canManageBilling: false,
    canViewStaff: false,
    canManageStaff: false,
    canUseMessages: true,
    canRecordImmunization: false,
  },
  NURSE: {
    role: 'NURSE',
    roleLabel: 'Nurse',
    defaultSection: 'appointments',
    allowedSections: ['dashboard', 'appointments', 'patients', 'orders', 'messages', 'staff', 'sync'],
    canViewClinicalChart: true,
    canViewSoapNotes: true,
    canSignEncounter: false,
    canDraftEncounter: true,
    canConsult: false,
    canPrescribe: false,
    canRecordVitals: true,
    canAddAllergy: true,
    canVerifyPharmacy: false,
    canViewAudit: false,
    canUseAssistant: true,
    canDraftSoapWithAssistant: false,
    assistantTabs: ['brief', 'pharmacology', 'followup'],
    canOrderDiagnostics: false,
    canManageOrders: true,
    canCreateReferral: false,
    canManageReferrals: true,
    canViewBilling: false,
    canManageBilling: false,
    canViewStaff: true,
    canManageStaff: false,
    canUseMessages: true,
    canRecordImmunization: true,
  },
  MEDICAL_VA: {
    role: 'MEDICAL_VA',
    roleLabel: 'Medical VA',
    defaultSection: 'appointments',
    allowedSections: ['dashboard', 'appointments', 'patients', 'messages', 'billing', 'orders', 'staff', 'sync'],
    canViewClinicalChart: false,
    canViewSoapNotes: false,
    canSignEncounter: false,
    canDraftEncounter: false,
    canConsult: false,
    canPrescribe: false,
    canRecordVitals: false,
    canAddAllergy: false,
    canVerifyPharmacy: false,
    canViewAudit: false,
    canUseAssistant: true,
    canDraftSoapWithAssistant: false,
    assistantTabs: ['followup'],
    canOrderDiagnostics: false,
    canManageOrders: false,
    canCreateReferral: false,
    canManageReferrals: true,
    canViewBilling: true,
    canManageBilling: true,
    canViewStaff: true,
    canManageStaff: false,
    canUseMessages: true,
    canRecordImmunization: false,
  },
  ADMIN: {
    role: 'ADMIN',
    roleLabel: 'Administrator',
    defaultSection: 'sync',
    allowedSections: ['dashboard', 'billing', 'staff', 'patients', 'sync', 'audit'],
    canViewClinicalChart: false,
    canViewSoapNotes: false,
    canSignEncounter: false,
    canDraftEncounter: false,
    canConsult: false,
    canPrescribe: false,
    canRecordVitals: false,
    canAddAllergy: false,
    canVerifyPharmacy: false,
    canViewAudit: true,
    canUseAssistant: false,
    canDraftSoapWithAssistant: false,
    assistantTabs: [],
    canOrderDiagnostics: false,
    canManageOrders: false,
    canCreateReferral: false,
    canManageReferrals: false,
    canViewBilling: true,
    canManageBilling: true,
    canViewStaff: true,
    canManageStaff: true,
    canUseMessages: false,
    canRecordImmunization: false,
  },
};

export function getRoleCapabilities(role: UserRole): RoleCapabilities {
  return CAPABILITIES_BY_ROLE[role];
}
