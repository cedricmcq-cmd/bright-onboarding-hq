import type { PartnerDeal, UserId } from '../data/types';

// Billing with Ryan: on shared Bright Onboarding deals, profit = collected − costs
// covered by whoever closed it. Each partner owes the other half. The two sides
// net into one invoice for services rendered. Not part of either person's books.

export function profit(d: PartnerDeal) { return d.collected - d.costs; }
export function half(d: PartnerDeal) { return profit(d) / 2; }

export function openBalance(deals: PartnerDeal[]) {
  const open = deals.filter((d) => !d.settlementId);
  const cedricOwesRyan = open.filter((d) => d.owner === 'cedric').reduce((a, d) => a + half(d), 0);
  const ryanOwesCedric = open.filter((d) => d.owner === 'ryan').reduce((a, d) => a + half(d), 0);
  const net = ryanOwesCedric - cedricOwesRyan; // > 0: Cedric invoices Ryan
  return { open, cedricOwesRyan, ryanOwesCedric, net };
}

/** Who sends the invoice, from the point of view of `me`. */
export function balanceHeadline(net: number, me: UserId, fmt: (n: number) => string): string {
  if (Math.abs(net) < 0.005) return 'All square';
  const cedricInvoices = net > 0;
  if (me === 'cedric') return cedricInvoices ? `Invoice Ryan ${fmt(net)}` : `Ryan invoices you ${fmt(-net)}`;
  return cedricInvoices ? `Cedric invoices you ${fmt(net)}` : `Invoice Cedric ${fmt(-net)}`;
}
