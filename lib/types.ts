import type { Category, Priority, ReportStatus, Role, Severity } from '@/lib/domain'

export type UserProfile = {
  id: string
  full_name: string | null
  phone: string | null
  city: string
  role: Role
  avatar_url: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type RoadReport = {
  id: string
  complaint_id: string
  reporter_id: string | null
  category: Category
  description: string
  severity: Severity
  status: ReportStatus
  priority: Priority
  latitude: number
  longitude: number
  location_accuracy_m: number | null
  address: string | null
  landmark: string | null
  city: string
  maintenance_zone_id: string | null
  road_segment_id: string | null
  authority_id: string | null
  department_id: string | null
  ownership_status: 'unverified' | 'verified' | 'ambiguous'
  is_public: boolean
  is_suspicious: boolean
  suspicious_reason: string | null
  ai_status: 'not_configured' | 'pending' | 'completed' | 'failed'
  ai_detected_category: string | null
  ai_confidence: number | null
  ai_severity: Severity | null
  ai_bounding_boxes: unknown
  ai_model_version: string | null
  ai_processed_at: string | null
  rejection_reason: string | null
  reported_at: string
  resolved_at: string | null
  created_at: string
  updated_at: string
}

export type DamageEvidence = {
  id: string
  report_id: string
  uploaded_by: string | null
  storage_path: string
  file_name: string | null
  mime_type: string
  file_size_bytes: number
  sha256: string | null
  captured_at: string | null
  source: 'camera' | 'gallery'
  caption: string | null
  created_at: string
}

export type ComplaintUpdate = {
  id: string
  report_id: string
  status: ReportStatus
  title: string
  description: string | null
  is_public: boolean
  created_by: string | null
  created_at: string
}

export type ComplaintAssignment = {
  id: string
  report_id: string
  authority_id: string | null
  department_id: string | null
  officer_id: string | null
  contractor_id: string | null
  assigned_by: string | null
  note: string | null
  status: 'active' | 'completed' | 'cancelled'
  assigned_at: string
  completed_at: string | null
  created_at: string
  updated_at: string
}

export type RepairTask = {
  id: string
  report_id: string
  assignment_id: string | null
  contractor_id: string | null
  title: string
  description: string | null
  status: 'planned' | 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
  scheduled_for: string | null
  started_at: string | null
  completed_at: string | null
  cost_estimate: number | null
  created_by: string | null
  created_at: string
  updated_at: string
}

export type ImageVerificationResult = {
  id: string
  evidence_id: string | null
  report_id: string | null
  status: 'pending' | 'completed' | 'failed' | 'not_configured'
  provider: string | null
  model_version: string | null
  duplicate_detected: boolean
  duplicate_of_evidence_id: string | null
  exact_duplicate: boolean
  perceptual_hash: string | null
  perceptual_distance: number | null
  metadata_consistent: boolean | null
  road_scene_detected: boolean | null
  suspicion_score: number | null
  suspicion_reasons: unknown
  processed_at: string | null
  created_at: string
  updated_at: string
}

export type Authority = {
  id: string
  name: string
  code: string
  authority_type: string
  city: string
  state: string
  contact_email: string | null
  contact_phone: string | null
  website: string | null
  notes: string | null
  is_active: boolean
}

export type Department = {
  id: string
  authority_id: string
  name: string
  code: string | null
  description: string | null
  is_active: boolean
}

export type RoadSegment = {
  id: string
  name: string
  road_code: string | null
  city: string
  authority_id: string | null
  department_id: string | null
  maintenance_zone_id: string | null
  ownership_verified: boolean
  is_active: boolean
}

export type MaintenanceZone = {
  id: string
  name: string
  code: string | null
  city: string
  authority_id: string | null
}

export type Officer = {
  id: string
  user_id: string | null
  authority_id: string
  department_id: string | null
  designation: string | null
  employee_code: string | null
  phone: string | null
  is_active: boolean
}

export type Contractor = {
  id: string
  user_id: string | null
  authority_id: string | null
  company_name: string
  contact_person: string | null
  phone: string | null
  email: string | null
  registration_no: string | null
  is_active: boolean
}

export type AppNotification = {
  id: string
  user_id: string
  report_id: string | null
  title: string
  body: string | null
  read_at: string | null
  created_at: string
}

export type AuditLog = {
  id: string
  actor_id: string | null
  actor_role: string | null
  action: string
  entity_type: string
  entity_id: string | null
  report_id: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export type PublicMapReport = {
  complaint_id: string
  category: Category
  severity: Severity
  status: ReportStatus
  latitude: number
  longitude: number
  address: string | null
  landmark: string | null
  reported_at: string
  resolved_at: string | null
  ai_status: string
  ownership_status: string
  authority_name: string | null
}

export type PublicStats = {
  city: string
  total_reports: number
  resolved_reports: number
  verified_reports: number
  in_progress_reports: number
  pending_reports: number
  critical_open_reports: number
  avg_resolution_hours: number | null
  refreshed_at: string
}

export type AdminReportRow = RoadReport & {
  reporter_name?: string | null
  evidence_count?: number
  authority_name?: string | null
}
