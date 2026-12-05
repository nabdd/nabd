/** Shapes returned by the Nest API (server/src). */

export type Urgency = 'urgent' | '24h' | 'week'
export type RequestStatus = 'open' | 'fulfilled' | 'expired'

export interface Hospital {
  id: number
  name: string
  email?: string
  city: string
}

export interface RequestItem {
  id: number
  bloodType: string
  component: string
  units: number
  urgency: Urgency
  status: RequestStatus
  notified: number
  canDonate: number
  arrived: number
  createdAt: string
  hospital: string
}
export interface RequestList {
  counts: { open: number; fulfilled: number; expired: number }
  items: RequestItem[]
}

export interface Dashboard {
  openRequests: number
  urgentOpen: number
  notifiedToday: number
  confirmedToday: number
  responseRateToday: number
  avgFirstReplyMin: number | null
}

export interface PreviewDonor {
  id: number
  name: string
  phone: string
  bloodType: string
  distanceKm: number
  lastDonation: string | null
  eligibleInDays: number
  responses: { yes: number; total: number }
  selected: boolean
}
export interface Preview {
  total: number
  defaultSelected: number
  counts: { exact: number; compatible: number; previouslyResponded: number; within5km: number }
  donors: PreviewDonor[]
}

export type ResponseStatus = 'confirmed' | 'enroute' | 'donated' | 'later'
export interface RequestDetail {
  request: {
    id: number
    bloodType: string
    includeCompatible: boolean
    component: string
    units: number
    urgency: Urgency
    status: RequestStatus
    patientRef: string | null
    note: string | null
    radiusKm: number
    createdAt: string
  }
  stats: { sent: number; canDonate: number; declined: number; pending: number; collected: number; responseRate: number }
  responses: { id: number; name: string; fullName: string; phone: string; bloodType: string; status: ResponseStatus; eta: string | null; receptionCode: string | null; repliedAfterMin: number | null }[]
  activity: { kind: string; text: string; flag: string | null; at: string }[]
  expandable: number
}

export interface DirectoryDonor {
  id: number
  name: string
  phone: string
  contactRevealed: boolean
  bloodType: string
  city: string
  lastDonation: string | null
  eligibleInDays: number
  responseRate: { yes: number; total: number } | null
  status: 'active' | 'paused' | 'opted_out'
}
export interface DonorList {
  total: number
  page: number
  pageSize: number
  items: DirectoryDonor[]
}
export interface DonorStats {
  total: number
  available: number
  byType: Record<string, number>
}

/* ---------- Settings ---------- */
export interface HospitalSettings {
  id: number
  name: string
  email: string
  city: string
  phone: string | null
  address: string | null
  defaultRadiusKm: number
  defaultMinDays: number
  createdAt: string
}

/* ---------- Message templates ---------- */
export interface TemplateItem {
  key: string
  label: string
  body: string
  defaultBody: string
  custom: boolean
  variables: string[]
  required: string[]
  updatedAt: string | null
}
export interface TemplateList {
  items: TemplateItem[]
  approved: { request: string; verification: string; drive: string }
}

/* ---------- Reports ---------- */
export interface ReportSummary {
  from: string
  to: string
  requests: { total: number; open: number; fulfilled: number; expired: number }
  units: { requested: number; collected: number }
  donors: { notified: number; replied: number; canDonate: number }
  responseRate: number
  confirmRate: number
  avgFirstReplyMin: number | null
  byBloodType: { bloodType: string; requests: number; unitsRequested: number; unitsCollected: number }[]
  daily: { date: string; requests: number; unitsCollected: number }[]
}

/* ---------- Blood drives ---------- */
export type DriveStatus = 'scheduled' | 'cancelled' | 'ended'
export interface Drive {
  id: number
  title: string
  city: string
  location: string
  startsAt: string
  endsAt: string
  capacity: number | null
  notes: string | null
  status: DriveStatus
  createdAt: string
  stats: { invited: number; going: number; declined: number; pending: number }
}
export interface DriveDetail extends Drive {
  going: { id: number; name: string; bloodType: string; repliedAt: string | null }[]
}

/* ---------- Donor profile ---------- */
export interface DonorDetail {
  id: number
  name: string
  phone: string
  contactRevealed: boolean
  bloodType: string
  city: string
  details: { age: number; smoker: boolean; donatedBefore: boolean } | null
  lastDonation: string | null
  eligibleInDays: number
  status: 'active' | 'paused' | 'opted_out'
  pausedUntil: string | null
  joinedAt: string
  responses: { total: number; yes: number; donated: number }
  history: { id: number; requestId: number; bloodType: string; component: string; urgency: Urgency; status: string; eta: string | null; sentAt: string; repliedAt: string | null }[]
}
export interface PendingDonors {
  enabled: boolean
  items: { id: number; name: string; phone: string; bloodType: string; city: string; joinedAt: string }[]
}

/* ---------- Admin ---------- */
export interface AdminHospital {
  id: number
  name: string
  email: string
  city: string
  phone: string | null
  createdAt: string
}
