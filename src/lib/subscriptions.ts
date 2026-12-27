export type SubscriptionCategory =
  | "streaming"
  | "gym"
  | "saas"
  | "news"
  | "other";

export type BillingCycle = "monthly" | "yearly";

export type SubscriptionStatus =
  | "active"
  | "cancel-requested"
  | "cancelled";

export type Subscription = {
  id: string;
  serviceName: string;
  category: SubscriptionCategory;
  amount: number;
  billingCycle: BillingCycle;
  nextRenewalDate: string; // YYYY-MM-DD
  cancelByDaysBefore: number;
  status: SubscriptionStatus;
  accountEmail?: string;
  cancelUrl?: string;
  notes?: string;
  cancelledAt?: string;
};

export type UrgencyState = "cancelled" | "cancel-now" | "action-soon" | "active";

export type Playbook = {
  badgeClass: string;
  label: string;
  trap: string;
  steps: string[];
  emailSubject: string;
  emailBody: string;
};

export const CATEGORY_LABELS: Record<SubscriptionCategory, string> = {
  streaming: "Streaming",
  gym: "Gym / Fitness",
  saas: "SaaS / Design Tools",
  news: "News / Magazines",
  other: "Other",
};

export const CATEGORY_BADGES: Record<SubscriptionCategory, string> = {
  streaming: "bg-rose-50 text-rose-800 border-rose-200",
  gym: "bg-orange-50 text-orange-800 border-orange-200",
  saas: "bg-amber-50 text-amber-900 border-amber-200",
  news: "bg-slate-100 text-slate-700 border-slate-200",
  other: "bg-indigo-50 text-indigo-800 border-indigo-200",
};

export function todayStr(): string {
  return new Date().toISOString().slice(0, 10);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function getDaysDifference(targetDate: string, fromDate?: string): number {
  const from = new Date((fromDate || todayStr()) + "T00:00:00");
  const target = new Date(targetDate + "T00:00:00");
  from.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);
  return Math.round(
    (target.getTime() - from.getTime()) / (1000 * 60 * 60 * 24)
  );
}

export function getMonthlyEquivalent(sub: Subscription): number {
  if (sub.billingCycle === "yearly") {
    return Math.round((sub.amount / 12) * 100) / 100;
  }
  return sub.amount;
}

export function getAnnualEquivalent(sub: Subscription): number {
  if (sub.billingCycle === "monthly") {
    return Math.round(sub.amount * 12 * 100) / 100;
  }
  return sub.amount;
}

export function getCancelByDate(sub: Subscription): string {
  return addDays(sub.nextRenewalDate, -sub.cancelByDaysBefore);
}

export function getUrgencyState(sub: Subscription): UrgencyState {
  if (sub.status === "cancelled") return "cancelled";

  const cancelBy = getCancelByDate(sub);
  const daysUntilCancelBy = getDaysDifference(cancelBy, todayStr());

  if (daysUntilCancelBy < 0) return "cancel-now";
  if (daysUntilCancelBy <= 7) return "action-soon";
  return "active";
}

export function getUrgencyLabel(sub: Subscription): string {
  if (sub.status === "cancelled") {
    return sub.cancelledAt ? `Cancelled on ${sub.cancelledAt}` : "Cancelled";
  }
  if (sub.status === "cancel-requested") {
    return "Cancel requested";
  }

  const cancelBy = getCancelByDate(sub);
  const daysUntilCancelBy = getDaysDifference(cancelBy, todayStr());
  const daysUntilRenewal = getDaysDifference(sub.nextRenewalDate, todayStr());

  if (daysUntilCancelBy < 0) {
    return `Cancel-by passed (${Math.abs(daysUntilCancelBy)}d ago)`;
  }
  if (daysUntilCancelBy === 0) {
    return "Cancel today (renews in " + daysUntilRenewal + "d)";
  }
  if (daysUntilCancelBy <= 7) {
    return `Cancel within ${daysUntilCancelBy} ${daysUntilCancelBy === 1 ? "day" : "days"}`;
  }
  return `Renews in ${daysUntilRenewal} ${daysUntilRenewal === 1 ? "day" : "days"}`;
}

export function getUrgencyBadgeClasses(state: UrgencyState): string {
  if (state === "cancelled") {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (state === "cancel-now") {
    return "bg-red-50 text-red-800 border-red-200";
  }
  if (state === "action-soon") {
    return "bg-amber-50 text-amber-900 border-amber-200";
  }
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export function getStatusBadgeClasses(status: SubscriptionStatus): string {
  if (status === "cancelled") {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (status === "cancel-requested") {
    return "bg-sky-50 text-sky-800 border-sky-200";
  }
  return "bg-slate-100 text-slate-600 border-slate-200";
}

export function getStatusLabel(status: SubscriptionStatus): string {
  if (status === "cancelled") return "Cancelled ✓";
  if (status === "cancel-requested") return "Cancel Requested";
  return "Active";
}

export function buildPlaybook(sub: Subscription): Playbook {
  const service = sub.serviceName || "this service";
  const firstName = (sub.accountEmail || "").split("@")[0] || "there";

  if (sub.category === "streaming") {
    return {
      label: "Streaming playbook",
      badgeClass: CATEGORY_BADGES.streaming,
      trap: "Retention dark pattern: confirmation screen & 'pause instead' offer",
      steps: [
        "Sign in and go to Account → Membership → Cancel membership.",
        "Confirm cancellation twice and decline 'pause instead' / discount offers.",
        "Take a screenshot of the confirmation screen or save the cancellation email.",
        "Remove saved card details if the service keeps them on file.",
      ],
      emailSubject: `Cancellation request — ${service} subscription`,
      emailBody: `Hi ${service} Support,

Please cancel my subscription immediately and confirm the effective cancellation date in writing. Do not renew or charge my payment method again.

Account email: ${sub.accountEmail || "[your account email]"}

Please send me a cancellation confirmation with a reference number.

Thanks,
${firstName}`,
    };
  }

  if (sub.category === "gym") {
    return {
      label: "Gym / Fitness playbook",
      badgeClass: CATEGORY_BADGES.gym,
      trap: "Often requires written notice 14–30 days before renewal",
      steps: [
        "Check your contract for the notice period (often 14 or 30 days).",
        "Send a written cancellation request (email or certified letter) before the cancel-by date.",
        "Request written confirmation of your end date and final charge.",
        "Keep a copy of the confirmation and the date you sent it.",
      ],
      emailSubject: `Written cancellation notice — ${service} membership`,
      emailBody: `Hi ${service} Membership Team,

This is my written notice of cancellation for my membership. Please confirm the effective end date and that no further charges will be made.

Member email: ${sub.accountEmail || "[your account email]"}
Next renewal date: ${sub.nextRenewalDate}

Please reply with written confirmation and a cancellation reference.

Regards,
${firstName}`,
    };
  }

  if (sub.category === "saas") {
    return {
      label: "SaaS / Tools playbook",
      badgeClass: CATEGORY_BADGES.saas,
      trap: "Annual plan auto-renews unless auto-renew is disabled early",
      steps: [
        "Go to Billing → Manage plan → Cancel auto-renew / Cancel subscription.",
        "Decline downgrade offers and confirm the final cancellation step.",
        "Remove saved payment methods if the tool allows it.",
        "Save the cancellation confirmation email as proof.",
      ],
      emailSubject: `Cancellation of ${service} subscription`,
      emailBody: `Hi ${service} Billing,

Please cancel my subscription and disable auto-renewal for the account below. Confirm in writing that no further charges will be made.

Account email: ${sub.accountEmail || "[your account email]"}

Please send a cancellation confirmation reference.

Thanks,
${firstName}`,
    };
  }

  if (sub.category === "news") {
    return {
      label: "News / Magazine playbook",
      badgeClass: CATEGORY_BADGES.news,
      trap: "Phone or chat cancellation only — watch for retention scripts",
      steps: [
        "Find the 'Manage subscription' link in your welcome or renewal email.",
        "If cancellation requires phone/chat, note the agent name and date.",
        "Ask for a cancellation reference number and confirmation email.",
        "Log the confirmation in CancelConcierge so you have proof.",
      ],
      emailSubject: `Cancellation request — ${service} subscription`,
      emailBody: `Hi ${service} Customer Service,

Please cancel my subscription and confirm the final billing date in writing. I do not authorize any further renewals or charges.

Account email: ${sub.accountEmail || "[your account email]"}

Please provide a cancellation reference number.

Thanks,
${firstName}`,
    };
  }

  return {
    label: "General cancellation playbook",
    badgeClass: CATEGORY_BADGES.other,
    trap: "Check for auto-renewal and hidden cancellation fees",
    steps: [
      "Find the billing or subscription page in your account settings.",
      "Turn off auto-renewal or cancel the subscription.",
      "Confirm cancellation and save the confirmation email/screenshot.",
      "Record the cancellation date and reference number here.",
    ],
    emailSubject: `Cancellation request — ${service} subscription`,
    emailBody: `Hi ${service} Support,

Please cancel my subscription and confirm in writing that no further charges will be made.

Account email: ${sub.accountEmail || "[your account email]"}

Please send a cancellation confirmation.

Thanks,
${firstName}`,
  };
}

const STORAGE_KEY = "cancel-concierge-subs";

export const SAMPLE_SUBSCRIPTIONS: Subscription[] = [
  {
    id: "sub-sample-1",
    serviceName: "Netflix Standard",
    category: "streaming",
    amount: 15.49,
    billingCycle: "monthly",
    nextRenewalDate: "2026-12-30",
    cancelByDaysBefore: 3,
    status: "active",
    accountEmail: "papyiloma@gmail.com",
    cancelUrl: "https://www.netflix.com/cancelplan",
    notes: "Forgot this was still active after the price increase.",
  },
  {
    id: "sub-sample-2",
    serviceName: "Planet Fitness Classic",
    category: "gym",
    amount: 24.99,
    billingCycle: "monthly",
    nextRenewalDate: "2027-01-05",
    cancelByDaysBefore: 14,
    status: "active",
    accountEmail: "papyiloma@gmail.com",
    notes: "Requires written notice — 14 days before renewal.",
  },
  {
    id: "sub-sample-3",
    serviceName: "Adobe Creative Cloud",
    category: "saas",
    amount: 59.99,
    billingCycle: "monthly",
    nextRenewalDate: "2027-01-15",
    cancelByDaysBefore: 7,
    status: "active",
    accountEmail: "papyiloma@gmail.com",
    cancelUrl: "https://account.adobe.com/plans",
    notes: "Only used once last month.",
  },
  {
    id: "sub-sample-4",
    serviceName: "Notion Plus",
    category: "saas",
    amount: 120,
    billingCycle: "yearly",
    nextRenewalDate: "2027-03-01",
    cancelByDaysBefore: 14,
    status: "cancel-requested",
    accountEmail: "papyiloma@gmail.com",
    notes: "Requested cancellation in writing.",
  },
  {
    id: "sub-sample-5",
    serviceName: "NYT Digital",
    category: "news",
    amount: 25,
    billingCycle: "monthly",
    nextRenewalDate: "2026-12-20",
    cancelByDaysBefore: 5,
    status: "cancelled",
    accountEmail: "papyiloma@gmail.com",
    cancelledAt: "2026-12-12",
    notes: "Cancelled before renewal — saved annual spend.",
  },
];

export function loadSubscriptions(): Subscription[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SAMPLE_SUBSCRIPTIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return SAMPLE_SUBSCRIPTIONS;
    }
    return parsed as Subscription[];
  } catch {
    return SAMPLE_SUBSCRIPTIONS;
  }
}

export function saveSubscriptions(list: Subscription[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}