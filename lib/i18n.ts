import type { Category, Priority, ReportStatus, Severity } from '@/lib/domain'

export type Locale = 'en' | 'hi'
export const LOCALE_COOKIE = 'ip_lang'

function cookieOptions() {
  return { name: LOCALE_COOKIE, maxAge: 60 * 60 * 24 * 365, path: '/' }
}

const en = {
  nav: {
    overview: 'Overview',
    reportDamage: 'Report damage',
    myComplaints: 'My complaints',
    notifications: 'Notifications',
    profile: 'Profile',
    repairTasks: 'Repair tasks',
    adminOverview: 'Admin overview',
    complaintQueue: 'Complaint queue',
    authenticityQueue: 'Authenticity queue',
    ownershipQueue: 'Ownership queue',
    repairs: 'Repairs',
    sensorsAi: 'Sensors & AI',
    analytics: 'Analytics',
    authorities: 'Authorities',
    usersRoles: 'Users & roles',
    auditLog: 'Audit log',
  },
  ui: {
    signIn: 'Sign in',
    signOut: 'Sign out',
    dashboard: 'Dashboard',
    reportIssue: 'Report an issue',
    authorityDesk: 'Authority desk',
    mainNav: 'Main navigation',
    howItWorks: 'How it works',
    capabilities: 'Capabilities',
    forAuthorities: 'For authorities',
    liveMap: 'Live map',
    transparency: 'Transparency',
    language: 'Language',
  },
  status: {
    submitted: 'Submitted',
    ai_verification: 'AI Verification',
    pending_review: 'Pending Review',
    verified: 'Verified',
    authority_assigned: 'Authority Assigned',
    in_progress: 'In Progress',
    repair_completed: 'Repair Completed',
    awaiting_confirmation: 'Awaiting Confirmation',
    resolved: 'Resolved',
    rejected: 'Rejected',
    duplicate: 'Duplicate',
    on_hold: 'On Hold',
    reopened: 'Reopened',
    escalated: 'Escalated',
  } satisfies Record<ReportStatus, string>,
  category: {
    pothole: 'Pothole',
    road_crack: 'Road crack',
    broken_surface: 'Broken road surface',
    waterlogging: 'Waterlogging',
    damaged_manhole: 'Damaged manhole',
    road_subsidence: 'Road subsidence',
    drainage_damage: 'Drainage-related road damage',
    other_hazard: 'Other road hazard',
  } satisfies Record<Category, string>,
  severity: {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    critical: 'Critical',
  } satisfies Record<Severity, string>,
  priority: {
    low: 'Low',
    normal: 'Normal',
    high: 'High',
    urgent: 'Urgent',
  } satisfies Record<Priority, string>,
}

const hi: typeof en = {
  nav: {
    overview: 'अवलोकन',
    reportDamage: 'क्षति रिपोर्ट करें',
    myComplaints: 'मेरी शिकायतें',
    notifications: 'सूचनाएँ',
    profile: 'प्रोफ़ाइल',
    repairTasks: 'मरम्मत कार्य',
    adminOverview: 'प्रशासन अवलोकन',
    complaintQueue: 'शिकायत सूची',
    authenticityQueue: 'प्रामाणिकता समीक्षा',
    ownershipQueue: 'स्वामित्व सत्यापन',
    repairs: 'मरम्मत',
    sensorsAi: 'सेंसर और AI',
    analytics: 'विश्लेषण',
    authorities: 'प्राधिकरण',
    usersRoles: 'उपयोगकर्ता और भूमिकाएँ',
    auditLog: 'ऑडिट लॉग',
  },
  ui: {
    signIn: 'साइन इन',
    signOut: 'साइन आउट',
    dashboard: 'डैशबोर्ड',
    reportIssue: 'समस्या दर्ज करें',
    authorityDesk: 'प्राधिकरण डेस्क',
    mainNav: 'मुख्य नेविगेशन',
    howItWorks: 'यह कैसे काम करता है',
    capabilities: 'क्षमताएँ',
    forAuthorities: 'प्राधिकरणों के लिए',
    liveMap: 'लाइव नक्शा',
    transparency: 'पारदर्शिता',
    language: 'भाषा',
  },
  status: {
    submitted: 'दर्ज किया गया',
    ai_verification: 'AI जाँच',
    pending_review: 'समीक्षा लंबित',
    verified: 'सत्यापित',
    authority_assigned: 'प्राधिकरण को सौंपा',
    in_progress: 'कार्य प्रगति पर',
    repair_completed: 'मरम्मत पूर्ण',
    awaiting_confirmation: 'पुष्टि लंबित',
    resolved: 'समाधान हुआ',
    rejected: 'अस्वीकृत',
    duplicate: 'डुप्लिकेट',
    on_hold: 'स्थगित',
    reopened: 'पुनः खोला गया',
    escalated: 'उच्च स्तर पर भेजा गया',
  },
  category: {
    pothole: 'गड्ढा',
    road_crack: 'सड़क में दरार',
    broken_surface: 'टूटी सड़क सतह',
    waterlogging: 'जलभराव',
    damaged_manhole: 'क्षतिग्रस्त मैनहोल',
    road_subsidence: 'सड़क धँसाव',
    drainage_damage: 'नाली/ड्रेनेज से जुड़ी सड़क क्षति',
    other_hazard: 'अन्य सड़क खतरा',
  },
  severity: {
    low: 'कम',
    medium: 'मध्यम',
    high: 'उच्च',
    critical: 'गंभीर',
  },
  priority: {
    low: 'कम',
    normal: 'सामान्य',
    high: 'उच्च',
    urgent: 'अत्यावश्यक',
  },
}

export type Dictionary = typeof en
export type NavKey = keyof Dictionary['nav']

export const LOCALES: { code: Locale; label: string; short: string }[] = [
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'hi', label: 'हिन्दी', short: 'हिं' },
]

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'hi'
}

export function dictionary(locale: Locale): Dictionary {
  return locale === 'hi' ? hi : en
}

export function statusLabel(locale: Locale, status: ReportStatus): string {
  return dictionary(locale).status[status] ?? status
}

export function categoryLabel(locale: Locale, category: Category): string {
  return dictionary(locale).category[category] ?? category
}

export function severityLabel(locale: Locale, severity: Severity): string {
  return dictionary(locale).severity[severity] ?? severity
}

export function priorityLabel(locale: Locale, priority: Priority): string {
  return dictionary(locale).priority[priority] ?? priority
}

export { cookieOptions }
