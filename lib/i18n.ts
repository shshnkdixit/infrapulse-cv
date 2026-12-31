import type { Category, Priority, ReportStatus, Role, Severity } from '@/lib/domain'
import { appMessages } from '@/lib/i18n-app'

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
    menu: 'Menu',
    openNavigation: 'Open navigation',
    closeNavigation: 'Close navigation',
    navigation: 'Navigation',
    primaryNavigation: 'Primary',
    skipToContent: 'Skip to main content',
  },
  roles: {
    citizen: 'Citizen',
    department_officer: 'Department Officer',
    contractor: 'Contractor',
    admin: 'Admin',
    super_admin: 'Super Admin',
  } satisfies Record<Role, string>,
  footer: {
    about:
      'InfraPulse is a civic infrastructure monitoring platform for Kanpur, Uttar Pradesh. Citizens report road damage, AI checks the evidence, and every step from verification to repair stays on the record.',
    citizens: 'Citizens',
    createAccount: 'Create an account',
    reportDamage: 'Report road damage',
    liveMap: 'Live complaint map',
    authorities: 'Authorities',
    officerSignIn: 'Officer sign in',
    reviewTools: 'Review & assignment tools',
    verification: 'AI verification pipeline',
    platform: 'Platform',
    helpGuide: 'Help & user guide',
    privacy: 'Privacy policy',
    terms: 'Terms of use',
    contact: 'Contact & support',
    builtFor: 'Built for municipal, PWD, NHAI and development authority road networks.',
  },
  landing: {
    hero: {
      badge: 'AI-powered smart infrastructure monitoring · Kanpur',
      titleLead: 'Every road matters.',
      titleAccent: 'Every report counts.',
      lead: 'Report potholes, cracks and broken roads in under a minute. InfraPulse checks the evidence with AI, routes each complaint to the authority that actually owns the road, and keeps the whole repair history in the open.',
      ctaReport: 'Report road damage',
      ctaMap: 'See the live complaint map',
      statTypes: 'Damage types',
      statStages: 'Lifecycle stages',
      statResolution: 'Avg. resolution',
      imageAlt:
        'A water-filled pothole on a damaged asphalt street in Kanpur at golden hour, with a cyclist and an auto-rickshaw in the background.',
      cardKicker: 'COMPLAINT LIFECYCLE',
      cardBadge: 'Citizen confirmed',
      cardTitle: 'From a photo on the street to a confirmed repair',
      cardSteps: ['Submitted', 'AI check', 'Reviewed', 'Assigned', 'Repair', 'Resolved'],
      cardProgressLabel: 'Complaint progress',
      screenTitle: 'Automated screening',
      screenDetail: 'road scene · duplicates · metadata',
    },
    problem: {
      eyebrow: 'The gap',
      title: 'A road can stay broken long after everyone has noticed.',
      lead: 'Most complaints disappear into a phone line or a WhatsApp forward. Nobody can tell which department owns the stretch, whether the photo was recent, or whether the repair ever happened. InfraPulse turns that informal process into a verified, traceable record.',
      imageAlt:
        'A municipal road crew in reflective vests patching a pothole with hot asphalt beside a small road roller.',
      items: [
        {
          title: 'Which authority owns this road?',
          body: 'Municipal corporation, PWD, NHAI or a development authority — InfraPulse keeps an ownership registry per road segment, so complaints land with the right owner.',
        },
        {
          title: 'Is the evidence trustworthy?',
          body: 'Every photo is fingerprinted and cross-checked for duplicates, metadata continuity and road-scene plausibility before a human reviews it.',
        },
        {
          title: 'Did anything actually change?',
          body: 'Status updates are appended, not overwritten. Citizens see the same timeline the department does — including repair evidence.',
        },
      ],
    },
    how: {
      eyebrow: 'How it works',
      title: 'From a photo on the street to a confirmed repair.',
      steps: [
        {
          title: 'Report it in under a minute',
          body: 'Capture a photo with the camera or pick one from the gallery. InfraPulse stamps the location from GPS, records the capture time and attaches the image as evidence.',
        },
        {
          title: 'AI verifies the evidence',
          body: 'Damage type, severity and confidence are detected from the photo. Perceptual hashes flag duplicates, and metadata is checked for continuity.',
        },
        {
          title: 'Routed to the real road owner',
          body: 'The report is matched to its road segment and ownership record, then assigned to a department, officer and contractor by the reviewing authority.',
        },
        {
          title: 'Repair, confirm, resolve',
          body: 'Work starts, the crew uploads completion evidence, and the citizen or an officer confirms the fix before the complaint is closed.',
        },
      ],
    },
    capabilities: {
      eyebrow: 'Platform',
      title: 'Everything a complaint needs to be believed.',
      lead: 'Each capability is part of the same record: evidence, verification, ownership, assignment and outcome.',
      items: [
        {
          title: 'AI damage detection',
          body: 'Category, severity, confidence and bounding boxes are produced from every evidence image and stored against the report.',
        },
        {
          title: 'Duplicate & fraud protection',
          body: 'SHA-256 exact matches, perceptual hashes, metadata continuity and road-scene checks raise a suspicion score for reviewers.',
        },
        {
          title: 'Public accountability map',
          body: 'An anonymised map of complaints across Kanpur, filterable by status, severity and damage type, with clustered markers at city scale.',
        },
        {
          title: 'Append-only timeline',
          body: 'Each status change writes a complaint update with public and internal notes, so the record cannot quietly change.',
        },
        {
          title: 'Sensor channel',
          body: 'A signed ingestion endpoint accepts impact events from mobile sensors. High-confidence candidates can be promoted into reports.',
        },
        {
          title: 'Ownership registry',
          body: 'Road segments, authorities, departments and verified ownership links decide who is accountable for each stretch of road.',
        },
      ],
    },
    authorities: {
      eyebrow: 'For authorities',
      title: 'A shared desk for municipal, PWD and NHAI teams.',
      lead: 'Reviewers see the evidence, the ownership status and the complaint history in one place. Every decision is written to the audit log with the officer, role and timestamp.',
      ctaSignIn: 'Officer sign in',
      ctaSignup: 'Create a citizen account',
      features: [
        'Triage queue with AI confidence, suspicion score and duplicate matches side by side',
        'Approve, reject, mark duplicate, escalate or put a complaint on hold with a recorded reason',
        'Assign complaints to authority, department, officer and contractor in one step',
        'Maintain road segments, ownership links, departments, officers and contractors',
        'Full audit log of every privileged action with actor, role and payload',
      ],
    },
    closing: {
      title: 'Spotted something broken on your route?',
      lead: 'A photo and a location is all it takes. You will get a complaint ID you can track from submission to confirmed repair.',
      ctaStart: 'Start reporting',
      ctaMap: 'Browse the map',
    },
  },
  app: appMessages.en,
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

const hi: Dictionary = {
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
    menu: 'मेनू',
    openNavigation: 'नेविगेशन खोलें',
    closeNavigation: 'नेविगेशन बंद करें',
    navigation: 'नेविगेशन',
    primaryNavigation: 'मुख्य',
    skipToContent: 'मुख्य सामग्री पर जाएँ',
  },
  roles: {
    citizen: 'नागरिक',
    department_officer: 'विभागीय अधिकारी',
    contractor: 'ठेकेदार',
    admin: 'प्रशासक',
    super_admin: 'मुख्य प्रशासक',
  },
  footer: {
    about:
      'इन्फ्रापल्स कानपुर, उत्तर प्रदेश के लिए एक नागरिक अवसंरचना निगरानी मंच है। नागरिक सड़क क्षति की रिपोर्ट करते हैं, AI साक्ष्य की जाँच करता है और सत्यापन से मरम्मत तक हर चरण दर्ज रहता है।',
    citizens: 'नागरिक',
    createAccount: 'खाता बनाएँ',
    reportDamage: 'सड़क क्षति की रिपोर्ट करें',
    liveMap: 'लाइव शिकायत नक्शा',
    authorities: 'प्राधिकरण',
    officerSignIn: 'अधिकारी साइन इन',
    reviewTools: 'समीक्षा और आवंटन उपकरण',
    verification: 'AI सत्यापन प्रक्रिया',
    platform: 'प्लेटफ़ॉर्म',
    helpGuide: 'सहायता और उपयोगकर्ता गाइड',
    privacy: 'गोपनीयता नीति',
    terms: 'उपयोग की शर्तें',
    contact: 'संपर्क और सहायता',
    builtFor: 'नगर निगम, PWD, NHAI और विकास प्राधिकरण के सड़क नेटवर्क के लिए बनाया गया।',
  },
  landing: {
    hero: {
      badge: 'AI-संचालित स्मार्ट अवसंरचना निगरानी · कानपुर',
      titleLead: 'हर सड़क मायने रखती है।',
      titleAccent: 'हर रिपोर्ट गिनी जाती है।',
      lead: 'एक मिनट से कम समय में गड्ढों, दरारों और टूटी सड़कों की रिपोर्ट करें। इन्फ्रापल्स AI से साक्ष्य जाँचता है, हर शिकायत को उस सड़क के असली मालिक प्राधिकरण तक पहुँचाता है और मरम्मत का पूरा इतिहास सार्वजनिक रखता है।',
      ctaReport: 'सड़क क्षति की रिपोर्ट करें',
      ctaMap: 'लाइव शिकायत नक्शा देखें',
      statTypes: 'क्षति के प्रकार',
      statStages: 'जीवनचक्र चरण',
      statResolution: 'औसत समाधान',
      imageAlt: 'कानपुर की क्षतिग्रस्त सड़क पर सुनहरी धूप में पानी भरा गड्ढा, पीछे साइकिल सवार और ऑटो-रिक्शा।',
      cardKicker: 'शिकायत जीवनचक्र',
      cardBadge: 'नागरिक द्वारा पुष्ट',
      cardTitle: 'सड़क की फ़ोटो से पुष्ट मरम्मत तक',
      cardSteps: ['दर्ज', 'AI जाँच', 'समीक्षा', 'आवंटित', 'मरम्मत', 'समाधान'],
      cardProgressLabel: 'शिकायत की प्रगति',
      screenTitle: 'स्वचालित स्क्रीनिंग',
      screenDetail: 'सड़क दृश्य · डुप्लिकेट · मेटाडेटा',
    },
    problem: {
      eyebrow: 'मौजूदा कमी',
      title: 'सबकी नज़र पड़ने के बाद भी सड़क लंबे समय तक टूटी रह सकती है।',
      lead: 'ज़्यादातर शिकायतें फ़ोन कॉल या व्हाट्सऐप फ़ॉरवर्ड में गुम हो जाती हैं। किसी को नहीं पता कि सड़क का कौन-सा हिस्सा किस विभाग का है, फ़ोटो ताज़ा है या नहीं, और मरम्मत हुई भी या नहीं। इन्फ्रापल्स इस अनौपचारिक प्रक्रिया को सत्यापित और ट्रैक करने योग्य रिकॉर्ड में बदलता है।',
      imageAlt: 'सुरक्षा जैकेट पहने नगर निगम का दल छोटे रोड रोलर के पास गर्म डामर से गड्ढा भरता हुआ।',
      items: [
        {
          title: 'यह सड़क किस प्राधिकरण की है?',
          body: 'नगर निगम, PWD, NHAI या विकास प्राधिकरण — इन्फ्रापल्स हर सड़क खंड के लिए स्वामित्व रजिस्ट्री रखता है, ताकि शिकायत सही मालिक तक पहुँचे।',
        },
        {
          title: 'क्या साक्ष्य भरोसेमंद है?',
          body: 'हर फ़ोटो की फ़िंगरप्रिंट बनाई जाती है और मानव समीक्षा से पहले डुप्लिकेट, मेटाडेटा निरंतरता और सड़क दृश्य की संभावना जाँची जाती है।',
        },
        {
          title: 'क्या सच में कुछ बदला?',
          body: 'स्थिति अपडेट जोड़े जाते हैं, मिटाए नहीं जाते। नागरिक वही टाइमलाइन देखते हैं जो विभाग देखता है — मरम्मत साक्ष्य सहित।',
        },
      ],
    },
    how: {
      eyebrow: 'यह कैसे काम करता है',
      title: 'सड़क की फ़ोटो से पुष्ट मरम्मत तक।',
      steps: [
        {
          title: 'एक मिनट में रिपोर्ट करें',
          body: 'कैमरे से फ़ोटो लें या गैलरी से चुनें। इन्फ्रापल्स GPS से स्थान दर्ज करता है, कैप्चर समय रिकॉर्ड करता है और छवि साक्ष्य के रूप में जोड़ता है।',
        },
        {
          title: 'AI साक्ष्य की जाँच करता है',
          body: 'फ़ोटो से क्षति का प्रकार, गंभीरता और विश्वास स्तर पहचाना जाता है। परसेप्चुअल हैश डुप्लिकेट चिह्नित करते हैं और मेटाडेटा की निरंतरता जाँची जाती है।',
        },
        {
          title: 'सड़क के असली मालिक तक पहुँचाया जाता है',
          body: 'रिपोर्ट को उसके सड़क खंड और स्वामित्व रिकॉर्ड से जोड़ा जाता है, फिर समीक्षक प्राधिकरण उसे विभाग, अधिकारी और ठेकेदार को सौंपता है।',
        },
        {
          title: 'मरम्मत, पुष्टि, समाधान',
          body: 'काम शुरू होने पर क्रू पूर्णता साक्ष्य अपलोड करता है, और शिकायत बंद होने से पहले नागरिक या अधिकारी मरम्मत की पुष्टि करता है।',
        },
      ],
    },
    capabilities: {
      eyebrow: 'प्लेटफ़ॉर्म',
      title: 'भरोसे के लिए एक शिकायत को जो चाहिए, वह सब।',
      lead: 'हर क्षमता एक ही रिकॉर्ड का हिस्सा है: साक्ष्य, सत्यापन, स्वामित्व, आवंटन और परिणाम।',
      items: [
        {
          title: 'AI क्षति पहचान',
          body: 'हर साक्ष्य छवि से श्रेणी, गंभीरता, विश्वास और बाउंडिंग बॉक्स निकाले जाते हैं और रिपोर्ट के साथ संग्रहीत होते हैं।',
        },
        {
          title: 'डुप्लिकेट और धोखाधड़ी सुरक्षा',
          body: 'SHA-256 सटीक मिलान, परसेप्चुअल हैश, मेटाडेटा निरंतरता और सड़क दृश्य जाँचें समीक्षकों के लिए संदेह स्कोर बढ़ाती हैं।',
        },
        {
          title: 'सार्वजनिक जवाबदेही नक्शा',
          body: 'कानपुर भर की गुमनाम शिकायतों का नक्शा, स्थिति, गंभीरता और क्षति प्रकार से फ़िल्टर करने योग्य, शहर स्तर पर क्लस्टर मार्कर के साथ।',
        },
        {
          title: 'केवल जोड़ने वाली टाइमलाइन',
          body: 'हर स्थिति परिवर्तन सार्वजनिक और आंतरिक टिप्पणियों के साथ अपडेट दर्ज करता है, इसलिए रिकॉर्ड चुपचाप नहीं बदल सकता।',
        },
        {
          title: 'सेंसर चैनल',
          body: 'हस्ताक्षरित इनजेशन एंडपॉइंट मोबाइल सेंसर से इम्पैक्ट इवेंट स्वीकार करता है। उच्च-विश्वास वाले उम्मीदवार रिपोर्ट में बदले जा सकते हैं।',
        },
        {
          title: 'स्वामित्व रजिस्ट्री',
          body: 'सड़क खंड, प्राधिकरण, विभाग और सत्यापित स्वामित्व लिंक तय करते हैं कि सड़क के किस हिस्से के लिए कौन जवाबदेह है।',
        },
      ],
    },
    authorities: {
      eyebrow: 'प्राधिकरणों के लिए',
      title: 'नगर निगम, PWD और NHAI टीमों के लिए एक साझा डेस्क।',
      lead: 'समीक्षक साक्ष्य, स्वामित्व स्थिति और शिकायत इतिहास एक ही जगह देखते हैं। हर निर्णय अधिकारी, भूमिका और समय के साथ ऑडिट लॉग में दर्ज होता है।',
      ctaSignIn: 'अधिकारी साइन इन',
      ctaSignup: 'नागरिक खाता बनाएँ',
      features: [
        'AI विश्वास, संदेह स्कोर और डुप्लिकेट मिलान के साथ ट्रायाज कतार',
        'कारण दर्ज करके शिकायत को स्वीकृत, अस्वीकृत, डुप्लिकेट, उच्चीकृत या स्थगित करें',
        'एक ही चरण में शिकायत को प्राधिकरण, विभाग, अधिकारी और ठेकेदार को सौंपें',
        'सड़क खंड, स्वामित्व लिंक, विभाग, अधिकारी और ठेकेदार बनाए रखें',
        'हर विशेषाधिकार प्राप्त कार्रवाई का पूरा ऑडिट लॉग — कर्ता, भूमिका और विवरण सहित',
      ],
    },
    closing: {
      title: 'अपने रास्ते में कुछ टूटा दिखा?',
      lead: 'एक फ़ोटो और स्थान ही काफ़ी है। आपको एक शिकायत आईडी मिलेगी जिसे आप दर्ज करने से लेकर पुष्ट मरम्मत तक ट्रैक कर सकते हैं।',
      ctaStart: 'रिपोर्ट करना शुरू करें',
      ctaMap: 'नक्शा देखें',
    },
  },
  app: appMessages.hi,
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
