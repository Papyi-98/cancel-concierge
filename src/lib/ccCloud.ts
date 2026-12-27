import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  Subscription,
  SubscriptionCategory,
  BillingCycle,
  SubscriptionStatus,
} from "@/lib/subscriptions";
import type { CancelEmailLog } from "@/lib/cancelHistory";

// --- Subscriptions ---
export type CloudSubscriptionRow = {
  id: string;
  user_id: string;
  service_name: string;
  category: string;
  amount: number;
  billing_cycle: string;
  next_renewal_date: string;
  cancel_by_days_before: number;
  status: string;
  account_email: string | null;
  cancel_url: string | null;
  notes: string | null;
  cancelled_at: string | null;
};

export function rowToSubscription(row: CloudSubscriptionRow): Subscription {
  return {
    id: row.id,
    serviceName: row.service_name,
    category: row.category as SubscriptionCategory,
    amount: Number(row.amount) || 0,
    billingCycle: row.billing_cycle as BillingCycle,
    nextRenewalDate: row.next_renewal_date,
    cancelByDaysBefore: Number(row.cancel_by_days_before) || 3,
    status: row.status as SubscriptionStatus,
    accountEmail: row.account_email || "",
    cancelUrl: row.cancel_url || "",
    notes: row.notes || "",
    cancelledAt: row.cancelled_at || undefined,
  };
}

export function subscriptionToRow(
  sub: Subscription,
  userId: string
): CloudSubscriptionRow {
  return {
    id: sub.id,
    user_id: userId,
    service_name: sub.serviceName,
    category: sub.category,
    amount: sub.amount,
    billing_cycle: sub.billingCycle,
    next_renewal_date: sub.nextRenewalDate,
    cancel_by_days_before: sub.cancelByDaysBefore,
    status: sub.status,
    account_email: sub.accountEmail || "",
    cancel_url: sub.cancelUrl || "",
    notes: sub.notes || "",
    cancelled_at: sub.cancelledAt || null,
  };
}

export async function fetchCloudSubscriptions(
  userId: string
): Promise<Subscription[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from("cc_subscriptions")
    .select("*")
    .eq("user_id", userId)
    .order("next_renewal_date", { ascending: true });
  if (error) throw new Error(error.message);
  return ((data || []) as CloudSubscriptionRow[]).map(rowToSubscription);
}

export async function upsertCloudSubscription(
  sub: Subscription,
  userId: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const row = subscriptionToRow(sub, userId);
  const { error } = await supabase
    .from("cc_subscriptions")
    .upsert(row, { onConflict: "id" });
  if (error) throw new Error(error.message);
}

export async function upsertManyCloudSubscriptions(
  subs: Subscription[],
  userId: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || subs.length === 0) return;
  const rows = subs.map((s) => subscriptionToRow(s, userId));
  const { error } = await supabase
    .from("cc_subscriptions")
    .upsert(rows, { onConflict: "id" });
  if (error) throw new Error(error.message);
}

export async function deleteCloudSubscription(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase
    .from("cc_subscriptions")
    .delete()
    .eq("id", id);
  if (error) throw new Error(error.message);
}

// --- Cancellation email logs ---
export type CloudCancelLogRow = {
  id: string;
  user_id: string;
  subscription_id: string;
  service_name: string;
  account_email: string;
  subject: string;
  sent_at: string;
  status: "sent" | "failed";
  error: string | null;
  resend_id: string | null;
};

export function rowToCancelLog(row: CloudCancelLogRow): CancelEmailLog {
  return {
    id: row.id,
    subscriptionId: row.subscription_id,
    serviceName: row.service_name,
    accountEmail: row.account_email,
    subject: row.subject,
    sentAt: row.sent_at,
    status: row.status,
    error: row.error || undefined,
    resendId: row.resend_id || undefined,
  };
}

export async function fetchCloudCancelLogs(
  userId: string
): Promise<CancelEmailLog[]> {
  if (!isSupabaseConfigured || !supabase) return [];
  const { data, error } = await supabase
    .from("cc_cancel_logs")
    .select("*")
    .eq("user_id", userId)
    .order("sent_at", { ascending: false });
  if (error) throw new Error(error.message);
  return ((data || []) as CloudCancelLogRow[]).map(rowToCancelLog);
}

export async function insertCloudCancelLog(
  log: CancelEmailLog,
  userId: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase) return;
  const row = {
    id: log.id,
    user_id: userId,
    subscription_id: log.subscriptionId,
    service_name: log.serviceName,
    account_email: log.accountEmail,
    subject: log.subject,
    sent_at: log.sentAt,
    status: log.status,
    error: log.error || null,
    resend_id: log.resendId || null,
  };
  const { error } = await supabase
    .from("cc_cancel_logs")
    .upsert(row, { onConflict: "id" });
  if (error) throw new Error(error.message);
}

export async function upsertManyCloudCancelLogs(
  logs: CancelEmailLog[],
  userId: string
): Promise<void> {
  if (!isSupabaseConfigured || !supabase || logs.length === 0) return;
  const rows = logs.map((log) => ({
    id: log.id,
    user_id: userId,
    subscription_id: log.subscriptionId,
    service_name: log.serviceName,
    account_email: log.accountEmail,
    subject: log.subject,
    sent_at: log.sentAt,
    status: log.status,
    error: log.error || null,
    resend_id: log.resendId || null,
  }));
  const { error } = await supabase
    .from("cc_cancel_logs")
    .upsert(rows, { onConflict: "id" });
  if (error) throw new Error(error.message);
}

// --- Realtime ---
export function subscribeCcRealtime(
  userId: string,
  onSubscription: (payload: any) => void,
  onCancelLog: (payload: any) => void
): () => void {
  if (!isSupabaseConfigured || !supabase || !userId) return () => {};

  const client = supabase;

  const channel = client
    .channel(`cc_realtime_${userId}`)
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "cc_subscriptions",
        filter: `user_id=eq.${userId}`,
      },
      onSubscription
    )
    .on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "cc_cancel_logs",
        filter: `user_id=eq.${userId}`,
      },
      onCancelLog
    )
    .subscribe();

  return () => {
    client.removeChannel(channel);
  };
}