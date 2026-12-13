import type { DB } from './types';

// Sample data so every screen works before Supabase is connected.
// Client names are real; amounts, dates and file sizes are placeholders.
// Dates are relative to today so "overdue" and "this week" stay meaningful.

const iso = (offsetDays: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
};

const BO = 'cedric@brightonboarding.ca';
const CLIENT_ACCT = 'Client’s account · [client email]';

export function makeSeed(): DB {
  return {
    version: 1,
    clients: [
      { id: 'sa', name: 'Snow’s Academy', initials: 'SA', contact: 'Owner · [phone]', source: 'Personal network', notes: 'Website redesign. Launch in about four weeks.', sharedWithRyan: false },
      { id: 'jm', name: 'Jennifer McQuade Photography', initials: 'JM', contact: 'Jennifer · [email]', source: 'Personal network', notes: 'Moving off Squarespace to a self-hosted site.', sharedWithRyan: false },
      { id: 'mw', name: 'MindWave', initials: 'MW', contact: 'Via Ryan', source: 'Ryan', notes: 'Streaming platform build with Ryan.', sharedWithRyan: true },
      { id: 'yc', name: 'Yacht club', initials: 'YC', contact: 'Via Ryan', source: 'Ryan', notes: 'Replacing MemberStack with family memberships.', sharedWithRyan: true },
      { id: 'mc', name: 'Mining client', initials: 'MC', contact: '[contact]', source: 'Ryan', notes: 'Joint pitch for the company app.', sharedWithRyan: true },
      { id: 'we', name: 'Water Elite', initials: 'WE', contact: 'Owner · [email]', source: 'Local outreach', notes: 'Wants service-area pages and a quote request form.', sharedWithRyan: false },
      { id: 'cp', name: 'Craves Poutinerie', initials: 'CP', contact: 'Owner · [phone]', source: 'Personal network', notes: 'Menu changes often, so they want to edit it themselves.', sharedWithRyan: false },
      { id: 'cc', name: 'Crow City Barbers', initials: 'CC', contact: 'Owner · [phone]', source: 'Personal network · my barber', notes: 'Currently on Squire for bookings. Wants their own branded app.', sharedWithRyan: false },
      { id: 'ub', name: 'Union Block Bakery', initials: 'UB', contact: 'Owner · [phone]', source: 'Cold pitch', notes: 'Featured items posted live and seasonal order-ahead.', sharedWithRyan: false },
      { id: 'sf', name: 'Sarah’s Farm Markets', initials: 'SF', contact: '[contact]', source: 'Cold pitch', notes: 'Produce stand app. No in-app payment in version one.', sharedWithRyan: false },
      { id: 'bo', name: 'Bright Onboarding', initials: 'BO', contact: BO, source: '—', notes: 'Your own site and tools.', sharedWithRyan: false, own: true },
    ],
    deals: [
      { id: 'd1', clientId: 'ub', title: 'Order-ahead app', stage: 'Idea', value: null, owner: 'cedric', nextStep: 'Book a time to show the concept', nextDue: iso(5), log: [{ date: iso(-2), text: 'Built the concept deck' }] },
      { id: 'd2', clientId: 'sf', title: 'Farm market app', stage: 'Idea', value: null, owner: 'cedric', nextStep: 'Send the pitch PDF', nextDue: iso(3), log: [{ date: iso(-2), text: 'Drafted the pitch' }] },
      { id: 'd3', clientId: 'yc', title: 'Family memberships', stage: 'Contacted', value: 3500, owner: 'ryan', nextStep: 'Ryan to share Webflow access', nextDue: iso(1), log: [{ date: iso(-11), text: 'Ryan made the intro' }] },
      { id: 'd4', clientId: 'cc', title: 'Booking site & app', stage: 'Discovery', value: 6500, owner: 'cedric', nextStep: 'Send discovery recap', nextDue: iso(2), log: [{ date: iso(-5), text: 'Drafted discovery questions' }, { date: iso(-6), text: 'Pitched the idea in person' }] },
      { id: 'd5', clientId: 'mc', title: 'Company app', stage: 'Discovery', value: null, owner: 'ryan', nextStep: 'Scope workshop', nextDue: iso(4), log: [{ date: iso(-9), text: 'Intro meeting' }] },
      { id: 'd6', clientId: 'we', title: 'Website redesign', stage: 'Proposal sent', value: 4800, owner: 'cedric', nextStep: 'Follow up on proposal', nextDue: iso(0), log: [{ date: iso(-10), text: 'Sent proposal v2' }, { date: iso(-13), text: 'Discovery call' }] },
      { id: 'd7', clientId: 'cp', title: 'Website + online menu', stage: 'Proposal sent', value: 3900, owner: 'cedric', nextStep: 'Follow up on proposal', nextDue: iso(2), log: [{ date: iso(-13), text: 'Sent proposal v1' }] },
      { id: 'd8', clientId: 'sa', title: 'Website redesign', stage: 'Won', value: 4200, owner: 'cedric', nextStep: 'Design review', nextDue: iso(1), log: [{ date: iso(-15), text: 'Accepted proposal v3' }] },
      { id: 'd9', clientId: 'mw', title: 'Streaming platform', stage: 'Won', value: 9000, owner: 'ryan', nextStep: 'Test video upload', nextDue: iso(2), log: [{ date: iso(-17), text: 'Kickoff' }] },
    ],
    proposals: [
      { id: 'p1', clientId: 'we', title: 'Website redesign', status: 'Sent', version: 2, sentOn: iso(-10), lines: [{ label: 'Discovery & sitemap', amount: 600 }, { label: 'Design, 5 pages', amount: 1600 }, { label: 'Build & content load', amount: 2000 }, { label: 'Quote request form', amount: 600 }], monthly: '+ $40/mo care plan after launch', timeline: '5 weeks', milestones: [{ label: 'Kickoff', date: iso(22) }, { label: 'Design review', date: iso(33) }, { label: 'Launch', date: iso(57) }], fileName: 'Water-Elite-Proposal-v2.pdf', link: '' },
      { id: 'p2', clientId: 'cp', title: 'Website + online menu', status: 'Sent', version: 1, sentOn: iso(-13), lines: [{ label: 'Discovery', amount: 500 }, { label: 'Design, 4 pages', amount: 1200 }, { label: 'Build', amount: 1600 }, { label: 'Editable online menu', amount: 600 }], monthly: '+ $35/mo care plan after launch', timeline: '4 weeks', milestones: [{ label: 'Kickoff', date: iso(29) }, { label: 'Launch', date: iso(57) }], fileName: 'Craves-Proposal-v1.pdf', link: '' },
      { id: 'p3', clientId: 'sa', title: 'Website redesign', status: 'Accepted', version: 3, sentOn: iso(-16), lines: [{ label: 'Discovery', amount: 500 }, { label: 'Design', amount: 1400 }, { label: 'Build', amount: 1800 }, { label: 'Class schedule page', amount: 500 }], monthly: 'No monthly plan', timeline: '5 weeks', milestones: [{ label: 'Kickoff', date: iso(-12) }, { label: 'Design review', date: iso(1) }, { label: 'Launch', date: iso(26) }], fileName: 'Snows-Academy-Proposal-v3.pdf', link: '' },
      { id: 'p4', clientId: 'cc', title: 'Booking site & app', status: 'Draft', version: 1, sentOn: null, lines: [{ label: 'Discovery', amount: 800 }, { label: 'Design', amount: 1700 }, { label: 'Booking app build', amount: 3400 }, { label: 'Launch & training', amount: 600 }], monthly: 'Monthly hosting to be decided', timeline: '8 weeks', milestones: [{ label: 'Discovery', date: 'Week 1' }, { label: 'Build', date: 'Weeks 4–7' }, { label: 'Launch', date: 'Week 8' }], fileName: 'Crow-City-Proposal-draft.pdf', link: '' },
    ],
    prices: [
      { id: 'r1', category: 'Website', name: 'Discovery & sitemap', unit: 'per project', price: 600, quotedLow: 500, quotedHigh: 800, lastUsed: 'Crow City · draft' },
      { id: 'r2', category: 'Website', name: 'Design', unit: 'per page', price: 320, quotedLow: 280, quotedHigh: 350, lastUsed: 'Water Elite' },
      { id: 'r3', category: 'Website', name: 'Build & content load', unit: 'per site, up to 5 pages', price: 1800, quotedLow: 1600, quotedHigh: 2000, lastUsed: 'Water Elite' },
      { id: 'r4', category: 'Add-on', name: 'Quote request form', unit: 'each', price: 600, quotedLow: 600, quotedHigh: 600, lastUsed: 'Water Elite' },
      { id: 'r5', category: 'Add-on', name: 'Editable online menu', unit: 'each', price: 600, quotedLow: 600, quotedHigh: 600, lastUsed: 'Craves' },
      { id: 'r6', category: 'Add-on', name: 'Class or event schedule page', unit: 'each', price: 500, quotedLow: 500, quotedHigh: 500, lastUsed: 'Snow’s Academy' },
      { id: 'r7', category: 'App', name: 'Booking app build', unit: 'per app', price: 3400, quotedLow: 3400, quotedHigh: 3400, lastUsed: 'Crow City · draft' },
      { id: 'r8', category: 'App', name: 'Launch & training', unit: 'per project', price: 600, quotedLow: 600, quotedHigh: 600, lastUsed: 'Crow City · draft' },
      { id: 'r9', category: 'Monthly', name: 'Care plan: hosting, updates, backups', unit: 'per month', price: 40, quotedLow: 35, quotedHigh: 40, lastUsed: 'Water Elite' },
      { id: 'r10', category: 'Hourly', name: 'Minor edit', unit: 'per edit', price: 75, quotedLow: 75, quotedHigh: 75, lastUsed: 'Jennifer McQuade' },
      { id: 'r11', category: 'Hourly', name: 'Custom work', unit: 'per hour', price: null, quotedLow: null, quotedHigh: null, lastUsed: '—' },
    ],
    projects: [
      { id: 'pr1', clientId: 'sa', name: 'Snow’s Academy website', status: 'Building', step: 2, note: 'Design review this week', tools: [
        { id: 't1', name: 'Netlify', purpose: 'Hosting & contact form', signIn: BO, owner: 'Bright Onboarding', url: 'https://app.netlify.com' },
        { id: 't2', name: 'GitHub', purpose: 'Site code', signIn: BO, owner: 'Bright Onboarding', url: 'https://github.com' },
        { id: 't3', name: 'Domain registrar', purpose: 'Domain & DNS', signIn: CLIENT_ACCT, owner: 'Client', url: '' },
        { id: 't4', name: 'Google Business Profile', purpose: 'Listing & reviews', signIn: 'Manager access via invite to ' + BO, owner: 'Client', url: 'https://business.google.com' } ] },
      { id: 'pr2', clientId: 'jm', name: 'Jennifer McQuade Photography', status: 'Live', step: 4, note: 'Moving off Squarespace', tools: [
        { id: 't5', name: 'Netlify', purpose: 'New hosting', signIn: BO, owner: 'Bright Onboarding', url: 'https://app.netlify.com' },
        { id: 't6', name: 'Squarespace', purpose: 'Old site · cancel after move', signIn: CLIENT_ACCT, owner: 'Client', url: 'https://squarespace.com' },
        { id: 't7', name: 'Domain registrar', purpose: 'Domain', signIn: CLIENT_ACCT, owner: 'Client', url: '' } ] },
      { id: 'pr3', clientId: 'mw', name: 'MindWave platform', status: 'Building', step: 3, note: 'With Ryan · on your Gmail until moved to the business account', tools: [
        { id: 't8', name: 'Supabase', purpose: 'Database & sign-in', signIn: 'Gmail (moving to ' + BO + ')', owner: 'Bright Onboarding', url: 'https://supabase.com/dashboard' },
        { id: 't9', name: 'Netlify', purpose: 'Web app hosting', signIn: 'Gmail (moving to ' + BO + ')', owner: 'Bright Onboarding', url: 'https://app.netlify.com' },
        { id: 't10', name: 'GitHub', purpose: 'Shared repo with Ryan', signIn: BO, owner: 'Shared', url: 'https://github.com' } ] },
      { id: 'pr4', clientId: 'bo', name: 'brightonboarding.ca', status: 'Live', step: 4, note: 'Your own site', tools: [
        { id: 't11', name: 'Netlify', purpose: 'Hosting', signIn: BO, owner: 'Bright Onboarding', url: 'https://app.netlify.com' },
        { id: 't12', name: 'Zoho Mail', purpose: 'Business email', signIn: BO, owner: 'Bright Onboarding', url: 'https://mail.zoho.com' } ] },
    ],
    promises: [
      { id: 's1', clientId: 'jm', what: 'Swap the 12 homepage gallery images', source: 'a text', due: iso(-1), type: 'Billable', fee: 75, done: false },
      { id: 's2', clientId: 'sa', what: 'Add the class schedule page', source: 'proposal v3', due: iso(1), type: 'Included', fee: null, done: false },
      { id: 's3', clientId: 'we', what: 'Send a homepage mockup with answers to their questions', source: 'a call', due: iso(3), type: 'Pre-sale', fee: null, done: false },
      { id: 's4', clientId: 'cp', what: 'Send a short walkthrough of the menu editor', source: 'an email', due: iso(3), type: 'Pre-sale', fee: null, done: false },
      { id: 's5', clientId: 'mw', what: 'Upload the test video set with Ryan', source: 'kickoff notes', due: iso(3), type: 'Included', fee: null, done: false },
      { id: 's6', clientId: 'sa', what: 'Train staff to update the schedule', source: 'proposal v3', due: iso(26), type: 'Included', fee: null, done: false },
      { id: 's7', clientId: 'sa', what: '30-day check-in after launch', source: 'proposal v3', due: iso(57), type: 'Included', fee: null, done: false },
      { id: 's8', clientId: 'cp', what: 'Share the draft sitemap', source: 'an email', due: iso(-12), type: 'Pre-sale', fee: null, done: true },
    ],
    time: [
      { id: 'h1', clientId: 'sa', task: 'Homepage build', date: iso(-1), hours: 1, billing: 'In quote' },
      { id: 'h2', clientId: 'mw', task: 'Video upload flow with Ryan', date: iso(-1), hours: 0.5, billing: 'In quote' },
      { id: 'h3', clientId: 'cc', task: 'Discovery questions', date: iso(0), hours: 1, billing: 'Pre-sale' },
      { id: 'h4', clientId: 'jm', task: 'Gallery prep', date: iso(-3), hours: 0.5, billing: 'Billable' },
      { id: 'h5', clientId: 'sa', task: 'Design and build to date', date: iso(-6), hours: 29, billing: 'In quote' },
    ],
    capacity: [
      { day: 'Mon', available: 2, committed: 1 }, { day: 'Tue', available: 2, committed: 1 }, { day: 'Wed', available: 2, committed: 0 },
      { day: 'Thu', available: 2, committed: 2 }, { day: 'Fri', available: 0, committed: 0 }, { day: 'Sat', available: 4, committed: 2 }, { day: 'Sun', available: 0, committed: 0 },
    ],
    invoices: [
      { id: 'i1', number: 1039, clientId: 'mw', description: 'Milestone 1', amount: 700, issued: iso(-25), due: iso(-13), status: 'Sent', paidOn: null },
      { id: 'i2', number: 1041, clientId: 'sa', description: '50% deposit', amount: 2100, issued: iso(-14), due: iso(-12), status: 'Paid', paidOn: iso(-12) },
      { id: 'i3', number: 1042, clientId: 'jm', description: 'Site move · final payment', amount: 1400, issued: iso(-4), due: iso(4), status: 'Sent', paidOn: null },
      { id: 'i4', number: 1043, clientId: 'jm', description: 'Minor edit · gallery swap', amount: 75, issued: iso(0), due: null, status: 'Draft', paidOn: null },
    ],
    expenses: [
      { id: 'e1', date: iso(-12), vendor: 'Claude', category: 'Software', amount: 140, hst: 0 },
      { id: 'e2', date: iso(-12), vendor: 'Zoho Mail', category: 'Email', amount: 26, hst: 3.38 },
      { id: 'e3', date: iso(-10), vendor: 'Netlify', category: 'Hosting', amount: 27, hst: 0 },
      { id: 'e4', date: iso(-7), vendor: 'Domain renewal', category: 'Domains', amount: 19, hst: 2.47 },
    ],
    partnerDeals: [
      { id: 'pd1', owner: 'cedric', clientName: 'Snow’s Academy', detail: 'Website redesign · deposit', pitched: 4200, collected: 2100, costs: 45, settlementId: null },
      { id: 'pd2', owner: 'ryan', clientName: 'Yacht club', detail: 'Family memberships · deposit', pitched: 3500, collected: 1500, costs: 0, settlementId: null },
      { id: 'pd3', owner: 'ryan', clientName: 'MindWave', detail: 'Streaming platform · kickoff', pitched: 9000, collected: 3000, costs: 60, settlementId: null },
      { id: 'pd0', owner: 'ryan', clientName: 'Jennifer McQuade', detail: 'Deposit (shared build)', pitched: 2000, collected: 700, costs: 0, settlementId: 'st0' },
    ],
    settlements: [
      { id: 'st0', date: iso(-28), from: 'ryan', to: 'cedric', amount: 350, method: 'E-transfer', dealCount: 1 },
    ],
    files: [
      { id: 'f1', clientId: 'sa', name: 'Snows-Academy-Proposal-v3.pdf', kind: 'PDF', section: 'doc', source: 'Built in Claude', size: '1.2 MB', date: iso(-16) },
      { id: 'f2', clientId: 'sa', name: 'Service agreement + SOW, signed.pdf', kind: 'PDF', section: 'doc', source: 'Signed', size: '340 KB', date: iso(-16) },
      { id: 'f3', clientId: 'sa', name: 'Kickoff deck.pptx', kind: 'PPTX', section: 'doc', source: 'Built in Claude', size: '4.8 MB', date: iso(-12) },
      { id: 'f4', clientId: 'sa', name: 'dojo-front.jpg', kind: 'JPG', section: 'image', source: 'From client', size: '3.4 MB', date: iso(-11) },
      { id: 'f5', clientId: 'sa', name: 'kids-class.jpg', kind: 'JPG', section: 'image', source: 'From client', size: '2.9 MB', date: iso(-11) },
      { id: 'f6', clientId: 'sa', name: 'belt-ceremony.jpg', kind: 'JPG', section: 'image', source: 'From client', size: '3.1 MB', date: iso(-11) },
      { id: 'f7', clientId: 'sa', name: 'Site backup.zip', kind: 'ZIP', section: 'install', source: 'Export', size: '148 MB', date: iso(-3) },
      { id: 'f8', clientId: 'sa', name: 'snows-logo.svg', kind: 'SVG', section: 'brand', source: 'From client', size: '22 KB', date: iso(-12) },
      { id: 'f9', clientId: 'sa', name: 'Brand kit.pdf', kind: 'PDF', section: 'brand', source: 'Built in Claude', size: '1.6 MB', date: iso(-10) },
      { id: 'f10', clientId: 'jm', name: 'Proposal-final.pdf', kind: 'PDF', section: 'doc', source: 'Built in Claude', size: '900 KB', date: iso(-64) },
      { id: 'f11', clientId: 'jm', name: 'wedding-01.jpg', kind: 'JPG', section: 'image', source: 'From client', size: '8.2 MB', date: iso(-41) },
      { id: 'f12', clientId: 'jm', name: 'family-session.jpg', kind: 'JPG', section: 'image', source: 'From client', size: '6.4 MB', date: iso(-41) },
      { id: 'f13', clientId: 'jm', name: 'Site files, single HTML.zip', kind: 'ZIP', section: 'install', source: 'Made by you', size: '212 MB', date: iso(-7) },
      { id: 'f14', clientId: 'mw', name: 'Pitch deck.pptx', kind: 'PPTX', section: 'doc', source: 'Built in Claude', size: '12 MB', date: iso(-23) },
      { id: 'f15', clientId: 'mw', name: 'Handoff notes from Ryan.docx', kind: 'DOCX', section: 'doc', source: 'From Ryan', size: '96 KB', date: iso(-4) },
      { id: 'f16', clientId: 'mw', name: 'MindWave TV app (test build).apk', kind: 'APK', section: 'install', source: 'Made by you', size: '38 MB', date: iso(-3) },
      { id: 'f17', clientId: 'mw', name: 'Test video set, 12 files.zip', kind: 'ZIP', section: 'install', source: 'From client', size: '4.9 GB', date: iso(-4) },
      { id: 'f18', clientId: 'mw', name: 'mindwave-logo.svg', kind: 'SVG', section: 'brand', source: 'From client', size: '18 KB', date: iso(-17) },
      { id: 'f19', clientId: 'yc', name: 'Membership plan.pdf', kind: 'PDF', section: 'doc', source: 'From Ryan', size: '820 KB', date: iso(-9) },
      { id: 'f20', clientId: 'yc', name: 'Webflow site export.zip', kind: 'ZIP', section: 'install', source: 'From client', size: '64 MB', date: iso(-7) },
      { id: 'f21', clientId: 'we', name: 'Water-Elite-Proposal-v2.pdf', kind: 'PDF', section: 'doc', source: 'Built in Claude', size: '1.1 MB', date: iso(-10) },
      { id: 'f22', clientId: 'we', name: 'service-truck.jpg', kind: 'JPG', section: 'image', source: 'From client', size: '4.4 MB', date: iso(-13) },
      { id: 'f23', clientId: 'cp', name: 'Craves-Proposal-v1.pdf', kind: 'PDF', section: 'doc', source: 'Built in Claude', size: '1.0 MB', date: iso(-13) },
      { id: 'f24', clientId: 'cp', name: 'Current menu.pdf', kind: 'PDF', section: 'doc', source: 'From client', size: '2.2 MB', date: iso(-17) },
      { id: 'f25', clientId: 'cc', name: 'Booking app pitch.pptx', kind: 'PPTX', section: 'doc', source: 'Built in Claude', size: '6.5 MB', date: iso(-6) },
      { id: 'f26', clientId: 'cc', name: 'Squire client export.csv', kind: 'CSV', section: 'install', source: 'From client', size: '240 KB', date: iso(-5) },
      { id: 'f27', clientId: 'ub', name: 'Order-ahead app concept.pptx', kind: 'PPTX', section: 'doc', source: 'Built in Claude', size: '5.9 MB', date: iso(-2) },
      { id: 'f28', clientId: 'sf', name: 'Farm market app pitch.pdf', kind: 'PDF', section: 'doc', source: 'Built in Claude', size: '3.8 MB', date: iso(-2) },
      { id: 'f29', clientId: 'sa', name: 'Preview site', kind: 'LINK', section: 'link', source: 'Netlify', size: '—', date: iso(-3), url: 'https://app.netlify.com' },
    ],
    templates: [
      { id: 'tp1', name: 'Service agreement', description: 'Website and app builds', updated: iso(-11) },
      { id: 'tp2', name: 'Statement of work', description: 'Scope, timeline and payment schedule', updated: iso(-15) },
      { id: 'tp3', name: 'Care plan terms', description: 'Monthly hosting and updates', updated: iso(-13) },
      { id: 'tp4', name: 'Change request form', description: 'For anything outside the quote', updated: iso(-28) },
      { id: 'tp5', name: 'NDA', description: 'Mutual, for partners and clients', updated: iso(-54) },
      { id: 'tp6', name: 'Handoff checklist', description: 'What the client owns at launch', updated: iso(-14) },
    ],
    signed: [
      { id: 'sg1', clientId: 'sa', name: 'Service agreement + SOW', date: iso(-16) },
      { id: 'sg2', clientId: 'jm', name: 'Service agreement', date: iso(-60) },
      { id: 'sg3', clientId: 'mw', name: 'Partner agreement with Ryan', date: iso(-17) },
    ],
    posts: [
      { id: 'po1', date: iso(2), title: 'Before and after: Snow’s Academy homepage', where: 'Facebook · LinkedIn', status: 'Drafted' },
      { id: 'po2', date: iso(9), title: '3 AI tools worth it for a small shop', where: 'LinkedIn', status: 'Idea' },
      { id: 'po3', date: iso(26), title: 'Launch: Snow’s Academy site', where: 'Facebook · Instagram', status: 'Scheduled' },
    ],
    enquiries: [
      { id: 'q1', date: iso(0), who: '[Name] · local café', message: 'Wants online pre-orders before the holidays.', converted: false },
      { id: 'q2', date: iso(-3), who: '[Name] · physio clinic', message: 'Asked if we can replace their booking system.', converted: false },
    ],
    settings: {
      name: 'Bright Onboarding',
      website: 'brightonboarding.ca',
      email: BO,
      hst: '',
      terms: 'Net 15 · 50% deposit',
      targetRate: 85,
      notify: { 'Follow-ups due today': true, 'Support promise overdue': true, 'Invoice paid': true, 'New website enquiry': false },
    },
  };
}

/** A blank database for the cloud version: real data only, no samples. */
export function makeEmpty(): DB {
  const s = makeSeed();
  return {
    version: 1, clients: [], deals: [], proposals: [], prices: [], projects: [], promises: [], time: [],
    capacity: s.capacity.map((c) => ({ ...c, committed: 0 })), invoices: [], expenses: [], partnerDeals: [], settlements: [],
    files: [], templates: [], signed: [], posts: [], enquiries: [], settings: s.settings,
  };
}
