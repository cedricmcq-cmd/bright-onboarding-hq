// Shapes for everything the app stores. These mirror the tables in
// supabase/migrations/0001_init.sql so the local store can be swapped for Supabase.

export type UserId = 'cedric' | 'ryan';

export interface Client {
  id: string;
  name: string;
  initials: string;
  contact: string;
  source: string;
  notes: string;
  sharedWithRyan: boolean;
  own?: boolean; // Bright Onboarding itself
}

export type Stage = 'Idea' | 'Contacted' | 'Discovery' | 'Proposal sent' | 'Won' | 'Lost';
export const STAGES: Stage[] = ['Idea', 'Contacted', 'Discovery', 'Proposal sent', 'Won'];

export interface ActivityEntry { date: string; text: string }

export interface Deal {
  id: string;
  clientId: string;
  title: string;
  stage: Stage;
  value: number | null; // pitched or estimated value
  owner: UserId;
  nextStep: string;
  nextDue: string | null; // ISO date
  log: ActivityEntry[];
}

export type ProposalStatus = 'Draft' | 'Sent' | 'Accepted' | 'Declined';
export interface Proposal {
  id: string;
  clientId: string;
  title: string;
  status: ProposalStatus;
  version: number;
  sentOn: string | null;
  lines: { label: string; amount: number }[];
  monthly: string;
  timeline: string;
  milestones: { label: string; date: string }[];
  fileName: string;
  link: string;
}

export type PriceCategory = 'Website' | 'App' | 'Add-on' | 'Monthly' | 'Hourly';
export interface PriceItem {
  id: string;
  category: PriceCategory;
  name: string;
  unit: string;
  price: number | null;
  quotedLow: number | null;
  quotedHigh: number | null;
  lastUsed: string;
}

export type ToolOwner = 'Bright Onboarding' | 'Client' | 'Shared';
export interface ToolLogin { id: string; name: string; purpose: string; signIn: string; owner: ToolOwner; url: string }
export interface Project {
  id: string;
  clientId: string;
  name: string;
  status: 'Planning' | 'Building' | 'Live' | 'Handed over';
  step: number; // 1 Discovery · 2 Design · 3 Build · 4 Launch
  note: string;
  tools: ToolLogin[];
}

export type PromiseType = 'Included' | 'Billable' | 'Pre-sale';
export interface SupportPromise {
  id: string;
  clientId: string;
  what: string;
  source: string;
  due: string;
  type: PromiseType;
  fee: number | null;
  done: boolean;
}

export interface TimeEntry { id: string; clientId: string; task: string; date: string; hours: number; billing: 'In quote' | 'Billable' | 'Pre-sale' }

export type InvoiceStatus = 'Draft' | 'Sent' | 'Paid';
export interface Invoice { id: string; number: number; clientId: string; description: string; amount: number; issued: string; due: string | null; status: InvoiceStatus; paidOn: string | null }
export interface Expense { id: string; date: string; vendor: string; category: string; amount: number; hst: number }

export interface PartnerDeal {
  id: string;
  owner: UserId; // who closed it
  clientName: string;
  detail: string;
  pitched: number;
  collected: number;
  costs: number;
  settlementId: string | null; // set once covered by a partner invoice
}
export interface PartnerSettlement { id: string; date: string; from: UserId; to: UserId; amount: number; method: string; dealCount: number }

export type LockerSection = 'doc' | 'image' | 'install' | 'brand' | 'link';
export interface LockerFile {
  id: string;
  clientId: string;
  name: string;
  kind: string; // PDF, PPTX, JPG, ZIP, LINK…
  section: LockerSection;
  source: string;
  size: string;
  date: string;
  url?: string; // object URL for files added this session, or a link
  storagePath?: string; // object in the Supabase 'lockers' bucket
}

export interface Template { id: string; name: string; description: string; updated: string }
export interface SignedDoc { id: string; clientId: string; name: string; date: string }
export interface Post { id: string; date: string; title: string; where: string; status: 'Idea' | 'Drafted' | 'Scheduled' | 'Posted' }
export interface Enquiry { id: string; date: string; who: string; message: string; converted: boolean }

export interface Capacity { day: string; available: number; committed: number }

export interface BusinessSettings {
  name: string;
  website: string;
  email: string;
  hst: string;
  terms: string;
  targetRate: number;
  notify: Record<string, boolean>;
}

export interface DB {
  version: number;
  clients: Client[];
  deals: Deal[];
  proposals: Proposal[];
  prices: PriceItem[];
  projects: Project[];
  promises: SupportPromise[];
  time: TimeEntry[];
  capacity: Capacity[];
  invoices: Invoice[];
  expenses: Expense[];
  partnerDeals: PartnerDeal[];
  settlements: PartnerSettlement[];
  files: LockerFile[];
  templates: Template[];
  signed: SignedDoc[];
  posts: Post[];
  enquiries: Enquiry[];
  settings: BusinessSettings;
}
