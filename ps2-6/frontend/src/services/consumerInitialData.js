// Clearly separated DEMO / SAMPLE DATA for initial state before user edits

export const INITIAL_PROFILE = {
  fullName: 'Arjun Kumar Mohanty',
  consumerId: 'PM-2026-48109',
  connectionNumber: 'CON-7741-9082',
  provider: 'Sample Regional Power Utility (Demo)',
  email: 'arjun.mohanty@example.com',
  mobile: '+91 98765 43210',
  address: 'Plot 42, Saheed Nagar, Bhubaneswar, Odisha 751007',
  status: 'Active',
  memberSince: '2021-04-12',
  tariffPlan: 'Domestic LT (Single Phase)',
  passwordUpdatedAt: '2026-09-18',
};

export const INITIAL_METER = {
  previousReading: 14820,
  currentReading: 15112,
  lastReadingDate: '2026-11-18',
  currentReadingDate: '2026-12-18',
  history: [
    { date: '2026-09-18', reading: 14245, units: 268 },
    { date: '2026-10-18', reading: 14536, units: 291 },
    { date: '2026-11-18', reading: 14820, units: 284 },
    { date: '2026-12-18', reading: 15112, units: 292 },
  ],
};

// Realistic sample electricity consumption datasets (clearly tagged as sample data in UI)
export const SAMPLE_CONSUMPTION = {
  daily: [
    { label: 'Dec 12', units: 8.4 },
    { label: 'Dec 13', units: 9.1 },
    { label: 'Dec 14', units: 11.6 },
    { label: 'Dec 15', units: 10.2 },
    { label: 'Dec 16', units: 9.5 },
    { label: 'Dec 17', units: 12.1 },
    { label: 'Dec 18', units: 10.4 },
    { label: 'Dec 19', units: 8.9 },
    { label: 'Dec 20', units: 9.8 },
  ],
  weekly: [
    { label: 'Week 1 (Nov)', units: 64.2 },
    { label: 'Week 2 (Nov)', units: 68.5 },
    { label: 'Week 3 (Nov)', units: 61.9 },
    { label: 'Week 4 (Nov)', units: 72.4 },
    { label: 'Week 1 (Dec)', units: 69.1 },
    { label: 'Week 2 (Dec)', units: 74.8 },
    { label: 'This Week', units: 70.3 },
  ],
  monthly: [
    { label: 'Jul', units: 312 },
    { label: 'Aug', units: 338 },
    { label: 'Sep', units: 268 },
    { label: 'Oct', units: 291 },
    { label: 'Nov', units: 284 },
    { label: 'Dec', units: 292 },
  ],
  comparisons: {
    currentWeek: 70.3,
    previousWeek: 74.8,
    currentMonth: 292,
    previousMonth: 284,
  },
};

export const INITIAL_NOTIFICATIONS = [
  {
    id: 'NTF-101',
    category: 'bills',
    severity: 'urgent',
    title: 'Your electricity bill has been generated',
    message:
      'Sample statement for billing cycle Nov 18 – Dec 18, 2026 (292 kWh) is ready for review. Due date: Dec 30, 2026.',
    timestamp: '2026-12-19T09:15:00',
    read: false,
  },
  {
    id: 'NTF-102',
    category: 'important',
    severity: 'warning',
    title: 'Your monthly consumption is higher than last month',
    message:
      'Usage increased by 8 kWh (+2.8%) compared with November (284 kWh). Consider reviewing high-load appliances during peak hours.',
    timestamp: '2026-12-18T16:40:00',
    read: false,
  },
  {
    id: 'NTF-103',
    category: 'maintenance',
    severity: 'urgent',
    title: 'Scheduled electricity maintenance notification',
    message:
      'Planned feeder inspection on Dec 23, 2026 between 10:00 AM and 12:30 PM in Sector 4 (demo schedule).',
    timestamp: '2026-12-17T11:20:00',
    read: false,
  },
  {
    id: 'NTF-104',
    category: 'meter',
    severity: 'normal',
    title: 'Your meter reading has been successfully updated',
    message:
      'Sample reading 15,112 kWh recorded on Dec 18, 2026. Calculated consumption: 292 kWh.',
    timestamp: '2026-12-16T08:05:00',
    read: true,
  },
  {
    id: 'NTF-105',
    category: 'announcements',
    severity: 'normal',
    title: 'Rooftop solar subsidy awareness campaign',
    message:
      'Demo announcement: Residential consumers can explore net-metering guidelines during the upcoming utility awareness week.',
    timestamp: '2026-12-12T14:00:00',
    read: true,
  },
  {
    id: 'NTF-106',
    category: 'bills',
    severity: 'normal',
    title: 'November bill payment confirmation (Sample)',
    message:
      'Demo receipt recorded for November cycle (284 kWh). No outstanding balance on your previous statement.',
    timestamp: '2026-11-28T10:30:00',
    read: true,
  },
];

export const IMPORTANT_ANNOUNCEMENTS = [
  {
    id: 'ANN-1',
    type: 'maintenance',
    severity: 'warning',
    title: 'Electricity Maintenance Schedule',
    date: 'Dec 23, 2026 · 10:00 AM – 12:30 PM',
    description:
      'Routine transformer preventive maintenance planned for nearby residential feeders. Please save electronic work beforehand.',
  },
  {
    id: 'ANN-2',
    type: 'outage',
    severity: 'critical',
    title: 'Temporary Power Outage Advisory',
    date: 'Dec 24, 2026 · 02:00 PM – 03:00 PM',
    description:
      'Short switching interruption may occur while balancing peak winter load. Sample advisory notice only.',
  },
  {
    id: 'ANN-3',
    type: 'reminder',
    severity: 'info',
    title: 'Bill Payment Reminder',
    date: 'Due Dec 30, 2026',
    description:
      'Pay on or before the due date to avoid late-payment surcharges. Remember this demo does not process real payments.',
  },
  {
    id: 'ANN-4',
    type: 'scheme',
    severity: 'normal',
    title: 'Residential Energy Efficiency & Solar Scheme',
    date: 'Open Enrollment (Sample Info)',
    description:
      'Learn how LED retrofits and rooftop solar subsidies help reduce monthly kWh consumption.',
  },
];

export const INITIAL_COMPLAINTS = [
  {
    id: 'CMP-2026-3041',
    consumerId: 'PM-2026-48109',
    category: 'voltageFluctuation',
    subject: 'Minor voltage dips during evening hours',
    description:
      'Observed brief voltage fluctuation around 7:30 PM to 8:15 PM for the last two evenings in Plot 42.',
    submittedDate: '2026-12-14',
    status: 'progress',
    attachmentName: null,
    attachmentPreview: null,
    updates: [
      { date: '2026-12-14', note: 'Ticket registered in local demo tracker.' },
      { date: '2026-12-15', note: 'Assigned to sample substation review queue.' },
      { date: '2026-12-17', note: 'Line voltage monitoring scheduled (demo update).' },
    ],
  },
  {
    id: 'CMP-2026-2988',
    consumerId: 'PM-2026-48109',
    category: 'incorrectReading',
    subject: 'Request to verify November reading entry',
    description:
      'Requested confirmation of reading 14,820 kWh from the previous billing cycle.',
    submittedDate: '2026-11-22',
    status: 'resolved',
    attachmentName: null,
    attachmentPreview: null,
    updates: [
      { date: '2026-11-22', note: 'Complaint submitted for verification.' },
      { date: '2026-11-24', note: 'Sample reading confirmed accurate; ticket closed.' },
    ],
  },
];

export const FAQ_ITEMS = [
  {
    id: 'faq-1',
    q: 'How are consumed electricity units calculated on this portal?',
    a: 'Units Consumed are calculated automatically using the standard formula: Units Consumed = Current Meter Reading − Previous Meter Reading (measured in kWh).',
  },
  {
    id: 'faq-2',
    q: 'Is this portal connected to my real electricity meter?',
    a: 'No. This version is a fully functional frontend demonstration that stores all profile updates, meter readings, complaints, notifications, and language choices in your browser localStorage.',
  },
  {
    id: 'faq-3',
    q: 'What should I do if my estimated bill seems unusually high?',
    a: 'Double-check your current meter display against the last recorded reading, inspect high-wattage appliances (water heaters, ACs, heaters), and submit an Incorrect Meter Reading or Bill Issue complaint under Help & Support.',
  },
  {
    id: 'faq-4',
    q: 'How can I update my mobile number or email address?',
    a: 'Open the Account section from the left sidebar, click Edit Information, enter your updated mobile number or email address, and click Save Changes.',
  },
  {
    id: 'faq-5',
    q: 'Will my saved changes disappear when I refresh the page?',
    a: 'No. Everything you update—including meter readings, notification read statuses, complaints, and selected language (English, Hindi, or Odia)—is persisted locally in localStorage.',
  },
];

export const DEMO_CONTACTS = {
  tollFree: '1800-000-0191 (Demo Placeholder)',
  emergency: '1912 / 1800-000-1912 (Demo)',
  email: 'support-demo@powermonitor.example',
  hours: 'Mon – Sat · 8:00 AM – 8:00 PM IST (Sample Hours)',
};
