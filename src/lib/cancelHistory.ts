export type CancelEmailLog = {
  id: string;
  subscriptionId: string;
  serviceName: string;
  accountEmail: string;
  subject: string;
  sentAt: string; // ISO date-time
  status: "sent" | "failed";
  error?: string;
  resendId?: string | null;
};

const STORAGE_KEY = "cancel-concierge-history";

export function getCancelLogs(): CancelEmailLog[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CancelEmailLog[]) : [];
  } catch {
    return [];
  }
}

function persistLogs(list: CancelEmailLog[]) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function addCancelLog(
  input: Omit<CancelEmailLog, "id" | "sentAt">
): CancelEmailLog {
  const log: CancelEmailLog = {
    ...input,
    id: crypto.randomUUID(),
    sentAt: new Date().toISOString(),
  };
  const next = [log, ...getCancelLogs()];
  persistLogs(next);
  return log;
}

export function getLogsForSubscription(subscriptionId: string): CancelEmailLog[] {
  return getCancelLogs().filter((l) => l.subscriptionId === subscriptionId);
}

export function formatCancelLogTimestamp(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}