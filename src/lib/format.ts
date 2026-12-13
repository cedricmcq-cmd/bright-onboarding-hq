export const todayISO = () => new Date().toISOString().slice(0, 10);

export function money(n: number | null | undefined, cents = false): string {
  if (n == null) return '—';
  const sign = n < 0 ? '−' : '';
  return sign + '$' + Math.abs(n).toLocaleString('en-CA', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
}

export function daysFromToday(iso: string): number {
  const a = new Date(todayISO() + 'T00:00:00');
  const b = new Date(iso + 'T00:00:00');
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}

export function shortDate(iso: string | null): string {
  if (!iso) return '—';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso; // free text like "Week 1"
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
}

/** "Today", "Tomorrow", "Wed", "Dec 21" — friendly due labels. */
export function dueLabel(iso: string | null): string {
  if (!iso) return '—';
  const d = daysFromToday(iso);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d > 1 && d < 7) return new Date(iso + 'T00:00:00').toLocaleDateString('en-CA', { weekday: 'short' });
  return shortDate(iso);
}

export function bucket(iso: string, done = false): 'Done' | 'Overdue' | 'This week' | 'Later' {
  if (done) return 'Done';
  const d = daysFromToday(iso);
  if (d < 0) return 'Overdue';
  if (d <= 7) return 'This week';
  return 'Later';
}

export function longToday(): string {
  return new Date().toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
}

export function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export function fileKind(name: string): string {
  const ext = name.split('.').pop()?.toUpperCase() ?? 'FILE';
  return ext.length > 5 ? 'FILE' : ext;
}

export function fileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 ** 2) return Math.round(bytes / 1024) + ' KB';
  if (bytes < 1024 ** 3) return (bytes / 1024 ** 2).toFixed(1) + ' MB';
  return (bytes / 1024 ** 3).toFixed(1) + ' GB';
}

export function sectionFor(kind: string): 'doc' | 'image' | 'install' | 'brand' | 'link' {
  if (['JPG', 'JPEG', 'PNG', 'GIF', 'WEBP', 'HEIC'].includes(kind)) return 'image';
  if (['PDF', 'PPTX', 'PPT', 'DOCX', 'DOC', 'KEY', 'TXT', 'MD'].includes(kind)) return 'doc';
  if (['SVG', 'AI', 'EPS'].includes(kind)) return 'brand';
  return 'install';
}
