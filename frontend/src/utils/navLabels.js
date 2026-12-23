// Navigation label translations for the unified shell (sidebar, rail tooltip and
// phone bottom bar). Keys are the English labels from WORKSPACE_NAV / SHARED_NAV,
// so the menu configuration stays the single source of truth for the items.
const NAV_LABELS = {
  // Group headings
  Administration: { hi: 'प्रशासन', or: 'ପ୍ରଶାସନ' },
  'Authority Operations': { hi: 'अथॉरिटी संचालन', or: 'ଅଥରିଟି କାର୍ଯ୍ୟାବଳୀ' },
  Analytics: { hi: 'विश्लेषण', or: 'ବିଶ୍ଳେଷଣ' },
  'My Energy': { hi: 'मेरी ऊर्जा', or: 'ମୋ ଶକ୍ତି' },
  'Service & Account': { hi: 'सेवा और खाता', or: 'ସେବା ଓ ଖାତା' },
  'Field Operations': { hi: 'फील्ड संचालन', or: 'ଫିଲ୍ଡ କାର୍ଯ୍ୟାବଳୀ' },
  'Account & Support': { hi: 'खाता और सहायता', or: 'ଖାତା ଓ ସହାୟତା' },
  'Grievance Operations': { hi: 'शिकायत संचालन', or: 'ଅଭିଯୋଗ କାର୍ଯ୍ୟାବଳୀ' },
  'Dispatch & Analytics': { hi: 'प्रेषण और विश्लेषण', or: 'ପ୍ରେରଣ ଓ ବିଶ୍ଳେଷଣ' },
  Account: { hi: 'खाता', or: 'ଖାତା' },

  // Authority
  'Authority Dashboard': { hi: 'अथॉरिटी डैशबोर्ड', or: 'ଅଥରିଟି ଡ୍ୟାସବୋର୍ଡ', short: { en: 'Dashboard', hi: 'डैशबोर्ड', or: 'ଡ୍ୟାସବୋର୍ଡ' } },
  'Unified Overview': { hi: 'एकीकृत अवलोकन', or: 'ଏକୀକୃତ ସମୀକ୍ଷା', short: { en: 'Overview', hi: 'अवलोकन', or: 'ସମୀକ୍ଷା' } },
  'User Management': { hi: 'उपयोगकर्ता प्रबंधन', or: 'ବ୍ୟବହାରକାରୀ ପରିଚାଳନା', short: { en: 'Users', hi: 'उपयोगकर्ता', or: 'ବ୍ୟବହାରକାରୀ' } },
  'Role & Permissions': { hi: 'भूमिका और अनुमतियाँ', or: 'ଭୂମିକା ଓ ଅନୁମତି', short: { en: 'Roles', hi: 'भूमिकाएँ', or: 'ଭୂମିକା' } },
  'Dashboard Management': { hi: 'डैशबोर्ड प्रबंधन', or: 'ଡ୍ୟାସବୋର୍ଡ ପରିଚାଳନା', short: { en: 'Dashboards', hi: 'डैशबोर्ड', or: 'ଡ୍ୟାସବୋର୍ଡ' } },
  'System Settings': { hi: 'सिस्टम सेटिंग्स', or: 'ସିଷ୍ଟମ୍ ସେଟିଂସ୍', short: { en: 'System', hi: 'सिस्टम', or: 'ସିଷ୍ଟମ୍' } },
  'Smart Meters': { hi: 'स्मार्ट मीटर', or: 'ସ୍ମାର୍ଟ ମିଟର', short: { en: 'Meters', hi: 'मीटर', or: 'ମିଟର' } },
  'Consumption Analytics': { hi: 'खपत विश्लेषण', or: 'ବ୍ୟବହାର ବିଶ୍ଳେଷଣ', short: { en: 'Usage', hi: 'खपत', or: 'ବ୍ୟବହାର' } },
  'Complaint Management': { hi: 'शिकायत प्रबंधन', or: 'ଅଭିଯୋଗ ପରିଚାଳନା', short: { en: 'Complaints', hi: 'शिकायतें', or: 'ଅଭିଯୋଗ' } },
  'Consumer Form': { hi: 'उपभोक्ता फ़ॉर्म', or: 'ଉପଭୋକ୍ତା ଫର୍ମ', short: { en: 'New', hi: 'नया', or: 'ନୂଆ' } },
  'Geographic Monitoring': { hi: 'भौगोलिक निगरानी', or: 'ଭୌଗୋଳିକ ନିରୀକ୍ଷଣ', short: { en: 'Map', hi: 'मैप', or: 'ମ୍ୟାପ୍' } },
  'Division Management': { hi: 'प्रभाग प्रबंधन', or: 'ବିଭାଗ ପରିଚାଳନା', short: { en: 'Divisions', hi: 'प्रभाग', or: 'ବିଭାଗ' } },
  'Consumer Management': { hi: 'उपभोक्ता प्रबंधन', or: 'ଉପଭୋକ୍ତା ପରିଚାଳନା', short: { en: 'Consumers', hi: 'उपभोक्ता', or: 'ଉପଭୋକ୍ତା' } },
  'Reports & Excel Export': { hi: 'रिपोर्ट और एक्सेल निर्यात', or: 'ରିପୋର୍ଟ ଓ ଏକ୍ସେଲ୍ ନିର୍ଯ୍ୟାତ', short: { en: 'Reports', hi: 'रिपोर्ट', or: 'ରିପୋର୍ଟ' } },
  'Access & Role Matrix': { hi: 'पहुँच और भूमिका मैट्रिक्स', or: 'ପ୍ରବେଶ ଓ ଭୂମିକା ମ୍ୟାଟ୍ରିକ୍ସ', short: { en: 'Access', hi: 'पहुँच', or: 'ପ୍ରବେଶ' } },

  // Analytics
  'Analytics Dashboard': { hi: 'विश्लेषण डैशबोर्ड', or: 'ବିଶ୍ଳେଷଣ ଡ୍ୟାସବୋର୍ଡ', short: { en: 'Dashboard', hi: 'डैशबोर्ड', or: 'ଡ୍ୟାସବୋର୍ଡ' } },
  'Deep Analysis': { hi: 'गहन विश्लेषण', or: 'ଗଭୀର ବିଶ୍ଳେଷଣ', short: { en: 'Deep', hi: 'गहन', or: 'ଗଭୀର' } },
  'Peak Demand Analysis': { hi: 'पीक डिमांड विश्लेषण', or: 'ପିକ୍ ଡିମାଣ୍ଡ ବିଶ୍ଳେଷଣ', short: { en: 'Peak', hi: 'पीक', or: 'ପିକ୍' } },
  'Fraud Analysis': { hi: 'धोखाधड़ी विश्लेषण', or: 'ପ୍ରତାରଣା ବିଶ୍ଳେଷଣ', short: { en: 'Fraud', hi: 'धोखाधड़ी', or: 'ପ୍ରତାରଣା' } },
  'Fault & Transformer Analysis': { hi: 'फॉल्ट और ट्रांसफार्मर विश्लेषण', or: 'ତ୍ରୁଟି ଓ ଟ୍ରାନ୍ସଫର୍ମର ବିଶ୍ଳେଷଣ', short: { en: 'Faults', hi: 'फॉल्ट', or: 'ତ୍ରୁଟି' } },
  'Weather Monitoring': { hi: 'मौसम निगरानी', or: 'ପାଣିପାଗ ନିରୀକ୍ଷଣ', short: { en: 'Weather', hi: 'मौसम', or: 'ପାଣିପାଗ' } },
  'Reports & File Transfer': { hi: 'रिपोर्ट और फ़ाइल ट्रांसफ़र', or: 'ରିପୋର୍ଟ ଓ ଫାଇଲ୍ ସ୍ଥାନାନ୍ତର', short: { en: 'Reports', hi: 'रिपोर्ट', or: 'ରିପୋର୍ଟ' } },
  'Account & Settings': { hi: 'खाता और सेटिंग्स', or: 'ଖାତା ଓ ସେଟିଂସ୍', short: { en: 'Settings', hi: 'सेटिंग्स', or: 'ସେଟିଂସ୍' } },

  // Consumer
  'Consumer Dashboard': { hi: 'उपभोक्ता डैशबोर्ड', or: 'ଉପଭୋକ୍ତା ଡ୍ୟାସବୋର୍ଡ', short: { en: 'Dashboard', hi: 'डैशबोर्ड', or: 'ଡ୍ୟାସବୋର୍ଡ' } },
  'My Consumption': { hi: 'मेरी खपत', or: 'ମୋ ବ୍ୟବହାର', short: { en: 'Usage', hi: 'खपत', or: 'ବ୍ୟବହାର' } },
  'Consumption History': { hi: 'खपत इतिहास', or: 'ବ୍ୟବହାର ଇତିହାସ', short: { en: 'History', hi: 'इतिहास', or: 'ଇତିହାସ' } },
  'My Bills': { hi: 'मेरे बिल', or: 'ମୋ ବିଲ୍', short: { en: 'Bills', hi: 'बिल', or: 'ବିଲ୍' } },
  'My Complaints & Support': { hi: 'मेरी शिकायतें और सहायता', or: 'ମୋ ଅଭିଯୋଗ ଓ ସହାୟତା', short: { en: 'Support', hi: 'सहायता', or: 'ସହାୟତା' } },
  'Area Outage Map': { hi: 'क्षेत्र आउटेज मैप', or: 'ଅଞ୍ଚଳ ଆଉଟେଜ୍ ମ୍ୟାପ୍', short: { en: 'Outages', hi: 'आउटेज', or: 'ଆଉଟେଜ୍' } },
  'Account & Profile': { hi: 'खाता और प्रोफ़ाइल', or: 'ଖାତା ଓ ପ୍ରୋଫାଇଲ୍', short: { en: 'Account', hi: 'खाता', or: 'ଖାତା' } },

  // Field worker
  'Field Worker Dashboard': { hi: 'फील्ड वर्कर डैशबोर्ड', or: 'ଫିଲ୍ଡ ୱାର୍କର ଡ୍ୟାସବୋର୍ଡ', short: { en: 'Dashboard', hi: 'डैशबोर्ड', or: 'ଡ୍ୟାସବୋର୍ଡ' } },
  'Assigned Tasks': { hi: 'सौंपे गए कार्य', or: 'ନ୍ୟସ୍ତ କାର୍ଯ୍ୟ', short: { en: 'Tasks', hi: 'कार्य', or: 'କାର୍ଯ୍ୟ' } },
  'Meter Inspection': { hi: 'मीटर निरीक्षण', or: 'ମିଟର ନିରୀକ୍ଷଣ', short: { en: 'Inspect', hi: 'निरीक्षण', or: 'ନିରୀକ୍ଷଣ' } },
  'Fault Reports': { hi: 'फॉल्ट रिपोर्ट', or: 'ତ୍ରୁଟି ରିପୋର୍ଟ', short: { en: 'Report', hi: 'रिपोर्ट', or: 'ରିପୋର୍ଟ' } },
  'Task History': { hi: 'कार्य इतिहास', or: 'କାର୍ଯ୍ୟ ଇତିହାସ', short: { en: 'History', hi: 'इतिहास', or: 'ଇତିହାସ' } },
  'Work Location': { hi: 'कार्य स्थान', or: 'କାର୍ଯ୍ୟ ସ୍ଥାନ', short: { en: 'Location', hi: 'स्थान', or: 'ସ୍ଥାନ' } },
  Messages: { hi: 'संदेश', or: 'ସନ୍ଦେଶ', short: { en: 'Messages', hi: 'संदेश', or: 'ସନ୍ଦେଶ' } },
  'Help & Support': { hi: 'सहायता एवं समर्थन', or: 'ସହାୟତା ଓ ସମର୍ଥନ', short: { en: 'Help', hi: 'सहायता', or: 'ସହାୟତା' } },
  'Worker Profile': { hi: 'वर्कर प्रोफ़ाइल', or: 'ୱାର୍କର ପ୍ରୋଫାଇଲ୍', short: { en: 'Profile', hi: 'प्रोफ़ाइल', or: 'ପ୍ରୋଫାଇଲ୍' } },

  // Grievance
  'Grievance Dashboard': { hi: 'शिकायत डैशबोर्ड', or: 'ଅଭିଯୋଗ ଡ୍ୟାସବୋର୍ଡ', short: { en: 'Dashboard', hi: 'डैशबोर्ड', or: 'ଡ୍ୟାସବୋର୍ଡ' } },
  'Complaint List & Details': { hi: 'शिकायत सूची और विवरण', or: 'ଅଭିଯୋଗ ତାଲିକା ଓ ବିବରଣୀ', short: { en: 'Complaints', hi: 'शिकायतें', or: 'ଅଭିଯୋଗ' } },
  'Transformer Complaints': { hi: 'ट्रांसफार्मर शिकायतें', or: 'ଟ୍ରାନ୍ସଫର୍ମର ଅଭିଯୋଗ', short: { en: 'Transformer', hi: 'ट्रांसफार्मर', or: 'ଟ୍ରାନ୍ସଫର୍ମର' } },
  'Division-Wise Complaints': { hi: 'प्रभाग-वार शिकायतें', or: 'ବିଭାଗ ଅନୁସାରେ ଅଭିଯୋଗ', short: { en: 'Divisions', hi: 'प्रभाग', or: 'ବିଭାଗ' } },
  'Complaint Location Map': { hi: 'शिकायत स्थान मैप', or: 'ଅଭିଯୋଗ ସ୍ଥାନ ମ୍ୟାପ୍', short: { en: 'Map', hi: 'मैप', or: 'ମ୍ୟାପ୍' } },
  'Complaint Assignment': { hi: 'शिकायत आवंटन', or: 'ଅଭିଯୋଗ ଆବଣ୍ଟନ', short: { en: 'Assign', hi: 'आवंटन', or: 'ଆବଣ୍ଟନ' } },
  'Ground Level Employees': { hi: 'भू-स्तरीय कर्मचारी', or: 'ମାଟି ସ୍ତରୀୟ କର୍ମଚାରୀ', short: { en: 'Employees', hi: 'कर्मचारी', or: 'କର୍ମଚାରୀ' } },
  'Department Transfers': { hi: 'विभाग स्थानांतरण', or: 'ବିଭାଗ ସ୍ଥାନାନ୍ତର', short: { en: 'Transfers', hi: 'स्थानांतरण', or: 'ସ୍ଥାନାନ୍ତର' } },
  'Complaint Analytics & Reports': { hi: 'शिकायत विश्लेषण और रिपोर्ट', or: 'ଅଭିଯୋଗ ବିଶ୍ଳେଷଣ ଓ ରିପୋର୍ଟ', short: { en: 'Reports', hi: 'रिपोर्ट', or: 'ରିପୋର୍ଟ' } },

  // Shared account entries
  'My Profile': { hi: 'मेरी प्रोफ़ाइल', or: 'ମୋ ପ୍ରୋଫାଇଲ୍', short: { en: 'Profile', hi: 'प्रोफ़ाइल', or: 'ପ୍ରୋଫାଇଲ୍' } },
  Communication: { hi: 'संचार', or: 'ସଞ୍ଚାର', short: { en: 'Messages', hi: 'संदेश', or: 'ସନ୍ଦେଶ' } },
  Settings: { hi: 'सेटिंग्स', or: 'ସେଟିଂସ୍', short: { en: 'Settings', hi: 'सेटिंग्स', or: 'ସେଟିଂସ୍' } },
  'Sign out': { hi: 'साइन आउट', or: 'ସାଇନ୍ ଆଉଟ୍' },
};

const normalizeLanguage = (language) => (language === 'hi' || language === 'or' ? language : 'en');

export function translateNavLabel(label, language, { short = false } = {}) {
  const entry = NAV_LABELS[label];
  if (!entry) return label;
  const lang = normalizeLanguage(language);
  if (short) {
    const shortLabel = entry.short?.[lang] || entry.short?.en;
    return shortLabel || label;
  }
  if (lang === 'en') return label;
  return entry[lang] || label;
}
