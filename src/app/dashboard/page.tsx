"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  SAMPLE_SUBSCRIPTIONS,
  CATEGORY_LABELS,
  CATEGORY_BADGES,
  loadSubscriptions,
  saveSubscriptions,
  getMonthlyEquivalent,
  getAnnualEquivalent,
  getCancelByDate,
  getUrgencyState,
  getUrgencyLabel,
  getUrgencyBadgeClasses,
  getStatusBadgeClasses,
  getStatusLabel,
  buildPlaybook,
  todayStr,
  type Subscription,
  type SubscriptionCategory,
  type BillingCycle,
  type SubscriptionStatus,
} from "@/lib/subscriptions";
import {
  getCancelLogs,
  addCancelLog,
  formatCancelLogTimestamp,
  type CancelEmailLog,
} from "@/lib/cancelHistory";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { useSessionUser } from "@/lib/useSessionUser";
import AuthPanel from "@/components/AuthPanel";
import {
  fetchCloudSubscriptions,
  fetchCloudCancelLogs,
  upsertCloudSubscription,
  upsertManyCloudSubscriptions,
  deleteCloudSubscription,
  insertCloudCancelLog,
  upsertManyCloudCancelLogs,
  rowToSubscription,
  rowToCancelLog,
  subscribeCcRealtime,
  type CloudSubscriptionRow,
  type CloudCancelLogRow,
} from "@/lib/ccCloud";

type FilterTab =
  | "all"
  | "action-needed"
  | "active"
  | "cancel-requested"
  | "cancelled";

export default function DashboardPage() {
  const { user, checked } = useSessionUser();
  const [subs, setSubs] = useState<Subscription[]>(SAMPLE_SUBSCRIPTIONS);
  const [cancelLogs, setCancelLogs] = useState<CancelEmailLog[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [syncLive, setSyncLive] = useState(false);

  const [filter, setFilter] = useState<FilterTab>("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);

  // Add form fields
  const [serviceName, setServiceName] = useState("");
  const [category, setCategory] = useState<SubscriptionCategory>("streaming");
  const [amount, setAmount] = useState("");
  const [billingCycle, setBillingCycle] = useState<BillingCycle>("monthly");
  const [nextRenewalDate, setNextRenewalDate] = useState("");
  const [cancelByDaysBefore, setCancelByDaysBefore] = useState("3");
  const [accountEmail, setAccountEmail] = useState("");
  const [cancelUrl, setCancelUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState("");

  // Playbook modal
  const [playbookSubId, setPlaybookSubId] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<
    { kind: "success" | "error"; message: string } | null
  >(null);

  // Edit modal
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editServiceName, setEditServiceName] = useState("");
  const [editCategory, setEditCategory] =
    useState<SubscriptionCategory>("streaming");
  const [editAmount, setEditAmount] = useState("");
  const [editBillingCycle, setEditBillingCycle] =
    useState<BillingCycle>("monthly");
  const [editNextRenewalDate, setEditNextRenewalDate] = useState("");
  const [editCancelByDaysBefore, setEditCancelByDaysBefore] = useState("3");
  const [editAccountEmail, setEditAccountEmail] = useState("");
  const [editNotes, setEditNotes] = useState("");

  // Load data when auth state resolves or user changes
  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    async function load() {
      if (isSupabaseConfigured && !user) {
        setLoaded(false);
        setSyncLive(false);
        return;
      }

      const localSubs = loadSubscriptions();
      const localLogs = getCancelLogs();

      if (!isSupabaseConfigured || !user) {
        if (!cancelled) {
          setSubs(localSubs);
          setCancelLogs(localLogs);
          setSyncLive(false);
          setLoaded(true);
        }
        return;
      }

      try {
        const [cloudSubs, cloudLogs] = await Promise.all([
          fetchCloudSubscriptions(user.id),
          fetchCloudCancelLogs(user.id),
        ]);
        if (cancelled) return;

        if (cloudSubs.length > 0) {
          setSubs(cloudSubs);
        } else if (localSubs.length > 0) {
          await upsertManyCloudSubscriptions(localSubs, user.id);
          if (!cancelled) setSubs(localSubs);
        } else {
          setSubs([]);
        }

        if (cloudLogs.length > 0) {
          setCancelLogs(cloudLogs);
        } else if (localLogs.length > 0) {
          await upsertManyCloudCancelLogs(localLogs, user.id);
          if (!cancelled) setCancelLogs(localLogs);
        } else {
          setCancelLogs([]);
        }

        if (!cancelled) {
          setSyncLive(true);
          setLoaded(true);
        }

        unsubscribe = subscribeCcRealtime(
          user.id,
          (payload) => {
            if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
              if (!payload.new) return;
              const incoming = rowToSubscription(payload.new as CloudSubscriptionRow);
              setSubs((prev) => {
                const exists = prev.some((s) => s.id === incoming.id);
                return exists
                  ? prev.map((s) => (s.id === incoming.id ? incoming : s))
                  : [incoming, ...prev];
              });
            } else if (payload.eventType === "DELETE") {
              const id = payload.old?.id;
              if (!id) return;
              setSubs((prev) => prev.filter((s) => s.id !== id));
            }
          },
          (payload) => {
            if (payload.eventType === "INSERT" || payload.eventType === "UPDATE") {
              if (!payload.new) return;
              const incoming = rowToCancelLog(payload.new as CloudCancelLogRow);
              setCancelLogs((prev) => {
                const exists = prev.some((l) => l.id === incoming.id);
                return exists
                  ? prev.map((l) => (l.id === incoming.id ? incoming : l))
                  : [incoming, ...prev];
              });
            } else if (payload.eventType === "DELETE") {
              const id = payload.old?.id;
              if (!id) return;
              setCancelLogs((prev) => prev.filter((l) => l.id !== id));
            }
          }
        );
      } catch {
        if (!cancelled) {
          setSubs(localSubs);
          setCancelLogs(localLogs);
          setSyncLive(false);
          setLoaded(true);
        }
      }
    }

    load();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [user]);

  // Persist local cache
  useEffect(() => {
    if (!loaded) return;
    saveSubscriptions(subs);
  }, [subs, loaded]);

  // ALL useMemo hooks BEFORE any early return (Rules of Hooks)
  const activeSubs = useMemo(
    () => subs.filter((s) => s.status !== "cancelled"),
    [subs]
  );
  const cancelledSubs = useMemo(
    () => subs.filter((s) => s.status === "cancelled"),
    [subs]
  );

  const monthlyBurn = useMemo(
    () =>
      Math.round(
        activeSubs.reduce((sum, s) => sum + getMonthlyEquivalent(s), 0) * 100
      ) / 100,
    [activeSubs]
  );

  const annualBurn = useMemo(
    () =>
      Math.round(
        activeSubs.reduce((sum, s) => sum + getAnnualEquivalent(s), 0) * 100
      ) / 100,
    [activeSubs]
  );

  const annualSaved = useMemo(
    () =>
      Math.round(
        cancelledSubs.reduce((sum, s) => sum + getAnnualEquivalent(s), 0) * 100
      ) / 100,
    [cancelledSubs]
  );

  const actionNeededCount = useMemo(
    () =>
      subs.filter((s) => {
        const urgency = getUrgencyState(s);
        return urgency === "cancel-now" || urgency === "action-soon";
      }).length,
    [subs]
  );

  const filteredSubs = useMemo(() => {
    const query = search.trim().toLowerCase();

    return subs
      .filter((s) => {
        const urgency = getUrgencyState(s);

        if (filter === "action-needed") {
          if (urgency !== "cancel-now" && urgency !== "action-soon") {
            return false;
          }
        } else if (filter === "active") {
          if (s.status !== "active") return false;
        } else if (filter === "cancel-requested") {
          if (s.status !== "cancel-requested") return false;
        } else if (filter === "cancelled") {
          if (s.status !== "cancelled") return false;
        }

        if (!query) return true;
        const haystack = `${s.serviceName} ${CATEGORY_LABELS[s.category]} ${
          s.notes || ""
        } ${s.accountEmail || ""}`.toLowerCase();
        return haystack.includes(query);
      })
      .sort((a, b) => a.nextRenewalDate.localeCompare(b.nextRenewalDate));
  }, [subs, filter, search]);

  // Sync helpers
  async function syncUpsertSubscription(sub: Subscription) {
    if (!isSupabaseConfigured || !user) return;
    try {
      await upsertCloudSubscription(sub, user.id);
      setSyncLive(true);
    } catch {
      setSyncLive(false);
    }
  }

  async function syncDeleteSubscription(id: string) {
    if (!isSupabaseConfigured || !user) return;
    try {
      await deleteCloudSubscription(id);
      setSyncLive(true);
    } catch {
      setSyncLive(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
  }

  function handleAddSubscription(e: React.FormEvent) {
    e.preventDefault();
    setFormError("");

    if (!serviceName.trim() || !nextRenewalDate) {
      setFormError("Service name and next renewal date are required.");
      return;
    }
    const parsedAmount = parseFloat(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError("Enter a valid subscription amount greater than 0.");
      return;
    }

    const daysBefore = Math.max(0, parseInt(cancelByDaysBefore, 10) || 3);

    const newSub: Subscription = {
      id: crypto.randomUUID(),
      serviceName: serviceName.trim(),
      category,
      amount: Math.round(parsedAmount * 100) / 100,
      billingCycle,
      nextRenewalDate,
      cancelByDaysBefore: daysBefore,
      status: "active",
      accountEmail: accountEmail.trim(),
      cancelUrl: cancelUrl.trim(),
      notes: notes.trim(),
    };

    setSubs((prev) => [newSub, ...prev]);
    syncUpsertSubscription(newSub);

    setServiceName("");
    setCategory("streaming");
    setAmount("");
    setBillingCycle("monthly");
    setNextRenewalDate("");
    setCancelByDaysBefore("3");
    setAccountEmail("");
    setCancelUrl("");
    setNotes("");
    setShowForm(false);
  }

  function updateStatus(subId: string, nextStatus: SubscriptionStatus) {
    const existing = subs.find((s) => s.id === subId);
    if (!existing) return;

    const updated: Subscription = {
      ...existing,
      status: nextStatus,
      cancelledAt:
        nextStatus === "cancelled"
          ? existing.cancelledAt || todayStr()
          : undefined,
    };

    setSubs((prev) =>
      prev.map((s) => (s.id === subId ? updated : s))
    );
    syncUpsertSubscription(updated);
  }

  function deleteSubscription(id: string) {
    setSubs((prev) => prev.filter((s) => s.id !== id));
    syncDeleteSubscription(id);
  }

  function resetSampleData() {
    setSubs(SAMPLE_SUBSCRIPTIONS);
    if (isSupabaseConfigured && user) {
      upsertManyCloudSubscriptions(SAMPLE_SUBSCRIPTIONS, user.id).catch(() =>
        setSyncLive(false)
      );
    }
  }

  function openPlaybook(sub: Subscription) {
    setPlaybookSubId(sub.id);
    setCopiedEmail(false);
    setSendFeedback(null);
  }

  function openEditModal(sub: Subscription) {
    setEditingId(sub.id);
    setEditServiceName(sub.serviceName);
    setEditCategory(sub.category);
    setEditAmount(String(sub.amount));
    setEditBillingCycle(sub.billingCycle);
    setEditNextRenewalDate(sub.nextRenewalDate);
    setEditCancelByDaysBefore(String(sub.cancelByDaysBefore));
    setEditAccountEmail(sub.accountEmail || "");
    setEditNotes(sub.notes || "");
  }

  function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingId) return;

    const parsedAmount = parseFloat(editAmount);
    if (
      !editServiceName.trim() ||
      !editNextRenewalDate ||
      !Number.isFinite(parsedAmount) ||
      parsedAmount <= 0
    ) {
      return;
    }

    const existing = subs.find((s) => s.id === editingId);
    if (!existing) return;

    const daysBefore = Math.max(0, parseInt(editCancelByDaysBefore, 10) || 3);

    const updated: Subscription = {
      ...existing,
      serviceName: editServiceName.trim(),
      category: editCategory,
      amount: Math.round(parsedAmount * 100) / 100,
      billingCycle: editBillingCycle,
      nextRenewalDate: editNextRenewalDate,
      cancelByDaysBefore: daysBefore,
      accountEmail: editAccountEmail.trim(),
      notes: editNotes.trim(),
    };

    setSubs((prev) =>
      prev.map((s) => (s.id === editingId ? updated : s))
    );
    syncUpsertSubscription(updated);
    setEditingId(null);
  }

  async function copyCancelEmail(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } catch {
      // ignore
    }
  }

  const playbookSub = playbookSubId
    ? subs.find((s) => s.id === playbookSubId) || null
    : null;
  const playbook = playbookSub ? buildPlaybook(playbookSub) : null;
  const logsForThisSub = playbookSub
    ? cancelLogs.filter((l) => l.subscriptionId === playbookSub.id)
    : [];

  async function sendCancelEmail() {
    if (!playbookSub || !playbook) return;
    if (!playbookSub.accountEmail) {
      setSendFeedback({
        kind: "error",
        message:
          "This subscription has no account/service email saved. Add one via Edit first.",
      });
      return;
    }

    setSending(true);
    setSendFeedback(null);

    try {
      const res = await fetch("/api/send-cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: playbookSub.accountEmail,
          subject: playbook.emailSubject,
          message: playbook.emailBody,
        }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (!contentType.includes("application/json")) {
        const text = await res.text().catch(() => "");
        throw new Error(
          `Server returned ${res.status} ${
            res.statusText || ""
          } (not JSON). Check that src/app/api/send-cancel/route.ts exists and restart npm run dev. ${
            text ? `Response starts with: ${text.slice(0, 80)}` : ""
          }`
        );
      }

      const data = await res.json();

      if (!res.ok || data.error) {
        const message = data.error || `Email failed (${res.status}).`;
        const log = addCancelLog({
          subscriptionId: playbookSub.id,
          serviceName: playbookSub.serviceName,
          accountEmail: playbookSub.accountEmail,
          subject: playbook.emailSubject,
          status: "failed",
          error: message,
        });
        setCancelLogs((prev) => [log, ...prev]);
        if (isSupabaseConfigured && user) {
          insertCloudCancelLog(log, user.id).catch(() => setSyncLive(false));
        }
        setSendFeedback({ kind: "error", message });
      } else {
        const log = addCancelLog({
          subscriptionId: playbookSub.id,
          serviceName: playbookSub.serviceName,
          accountEmail: playbookSub.accountEmail,
          subject: playbook.emailSubject,
          status: "sent",
          resendId: data.id,
        });
        setCancelLogs((prev) => [log, ...prev]);
        if (isSupabaseConfigured && user) {
          insertCloudCancelLog(log, user.id).catch(() => setSyncLive(false));
        }
        setSendFeedback({
          kind: "success",
          message: `Cancellation email sent to ${playbookSub.accountEmail}.`,
        });

        // Auto-advance active → cancel-requested on first successful email
        if (playbookSub.status === "active") {
          updateStatus(playbookSub.id, "cancel-requested");
        }
      }
    } catch (err: any) {
      const message =
        err?.message || "Could not reach the cancellation email endpoint.";
      const log = addCancelLog({
        subscriptionId: playbookSub.id,
        serviceName: playbookSub.serviceName,
        accountEmail: playbookSub.accountEmail,
        subject: playbook.emailSubject,
        status: "failed",
        error: message,
      });
      setCancelLogs((prev) => [log, ...prev]);
      if (isSupabaseConfigured && user) {
        insertCloudCancelLog(log, user.id).catch(() => setSyncLive(false));
      }
      setSendFeedback({ kind: "error", message });
    } finally {
      setSending(false);
    }
  }

  // Early returns AFTER all hooks
  if (isSupabaseConfigured && !checked) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  if (isSupabaseConfigured && !user) {
    return <AuthPanel />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white font-bold text-sm">
              CC
            </span>
            <span className="font-semibold text-lg tracking-tight text-slate-900">
              CancelConcierge
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={resetSampleData}
              className="text-xs text-slate-500 hover:text-slate-800 underline"
            >
              Reset sample data
            </button>
            {isSupabaseConfigured && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <span
                  className={`h-2 w-2 rounded-full ${
                    syncLive ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                {syncLive ? "Cloud Sync • Live" : "Cloud Sync • connecting"}
              </span>
            )}
            {user ? (
              <>
                <span className="hidden sm:inline text-xs text-slate-500">
                  {user.email || "Signed in"}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <span className="text-sm text-slate-500">
                Local Subscription Ledger
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-10">
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs text-slate-500">Monthly burn</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              ${monthlyBurn.toFixed(2)}
            </div>
            <div className="mt-1 text-[11px] text-slate-500">
              Across {activeSubs.length} active subscription
              {activeSubs.length === 1 ? "" : "s"}
            </div>
          </div>
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-5">
            <div className="text-xs text-rose-700">Annual burn</div>
            <div className="mt-1 text-2xl font-bold text-rose-900">
              ${annualBurn.toFixed(2)}
            </div>
            <div className="mt-1 text-[11px] text-rose-700">
              What you are on track to spend per year
            </div>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5">
            <div className="text-xs text-amber-800">Action needed</div>
            <div className="mt-1 text-2xl font-bold text-amber-900">
              {actionNeededCount}
            </div>
            <div className="mt-1 text-[11px] text-amber-800">
              Cancel-by date passed or within 7 days
            </div>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <div className="text-xs text-emerald-700">Annualised saved</div>
            <div className="mt-1 text-2xl font-bold text-emerald-900">
              ${annualSaved.toFixed(2)}
            </div>
            <div className="mt-1 text-[11px] text-emerald-700">
              From {cancelledSubs.length} cancelled subscription
              {cancelledSubs.length === 1 ? "" : "s"}
            </div>
          </div>
        </div>

        <div className="mt-8">
          {!showForm ? (
            <button
              type="button"
              onClick={() => {
                setShowForm(true);
                setFormError("");
              }}
              className="rounded-lg bg-rose-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-rose-700 transition"
            >
              + Log a subscription
            </button>
          ) : (
            <form
              onSubmit={handleAddSubscription}
              className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-900">
                  Log a subscription
                </h2>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Cancel
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Service name *
                  </label>
                  <input
                    type="text"
                    required
                    value={serviceName}
                    onChange={(e) => setServiceName(e.target.value)}
                    placeholder="e.g. Netflix Standard"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(e.target.value as SubscriptionCategory)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    {(
                      Object.keys(CATEGORY_LABELS) as SubscriptionCategory[]
                    ).map((key) => (
                      <option key={key} value={key}>
                        {CATEGORY_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Billing cycle *
                  </label>
                  <select
                    value={billingCycle}
                    onChange={(e) =>
                      setBillingCycle(e.target.value as BillingCycle)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Next renewal date *
                  </label>
                  <input
                    type="date"
                    required
                    value={nextRenewalDate}
                    onChange={(e) => setNextRenewalDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cancel-by days before renewal
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={cancelByDaysBefore}
                    onChange={(e) => setCancelByDaysBefore(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Account / service email
                  </label>
                  <input
                    type="email"
                    value={accountEmail}
                    onChange={(e) => setAccountEmail(e.target.value)}
                    placeholder="support@service.com or your account email"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cancel URL (optional)
                  </label>
                  <input
                    type="url"
                    value={cancelUrl}
                    onChange={(e) => setCancelUrl(e.target.value)}
                    placeholder="https://service.com/cancel"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Notes / why you want to cancel
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Only used once last month."
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              {formError && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  {formError}
                </p>
              )}

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                >
                  Save subscription
                </button>
                <span className="text-xs text-slate-500">
                  Cancel-by date and renewal alerts are calculated automatically.
                </span>
              </div>
            </form>
          )}
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search service, category, notes..."
            className="w-full sm:max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              { key: "all", label: `All (${subs.length})` },
              {
                key: "action-needed",
                label: `Action Needed (${actionNeededCount})`,
              },
              { key: "active", label: "Active" },
              { key: "cancel-requested", label: "Cancel Requested" },
              { key: "cancelled", label: `Cancelled (${cancelledSubs.length})` },
            ] as { key: FilterTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition ${
                filter === tab.key
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <section className="mt-4 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
            <h1 className="font-semibold text-slate-900">
              Your Subscriptions
            </h1>
            <span className="text-xs text-slate-500">
              Showing {filteredSubs.length} of {subs.length}
            </span>
          </div>

          {filteredSubs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No subscriptions match your current search or filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {filteredSubs.map((sub) => {
                const urgency = getUrgencyState(sub);
                const urgencyLabel = getUrgencyLabel(sub);
                const urgencyBadge = getUrgencyBadgeClasses(urgency);
                const statusBadge = getStatusBadgeClasses(sub.status);
                const cancelBy = getCancelByDate(sub);

                return (
                  <div
                    key={sub.id}
                    className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-semibold text-slate-900">
                          {sub.serviceName}
                        </h2>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full border ${CATEGORY_BADGES[sub.category]}`}
                        >
                          {CATEGORY_LABELS[sub.category]}
                        </span>
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full border ${urgencyBadge}`}
                        >
                          {urgencyLabel}
                        </span>
                        {sub.status !== "active" && (
                          <span
                            className={`text-[11px] px-2 py-0.5 rounded-full border ${statusBadge}`}
                          >
                            {getStatusLabel(sub.status)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-sm text-slate-600">
                        ${sub.amount.toFixed(2)} /{" "}
                        {sub.billingCycle === "monthly" ? "month" : "year"} •{" "}
                        <span className="font-medium text-slate-800">
                          ${getMonthlyEquivalent(sub).toFixed(2)}/mo equivalent
                        </span>{" "}
                        • Renews {sub.nextRenewalDate} • Cancel by {cancelBy}
                      </p>
                      {sub.accountEmail && (
                        <p className="mt-0.5 text-xs text-slate-500">
                          {sub.accountEmail}
                        </p>
                      )}
                      {sub.notes && (
                        <p className="mt-1 text-xs text-slate-500">
                          {sub.notes}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openPlaybook(sub)}
                        className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 hover:bg-rose-100"
                      >
                        Cancel Playbook
                      </button>

                      {sub.status === "active" && (
                        <button
                          type="button"
                          onClick={() =>
                            updateStatus(sub.id, "cancel-requested")
                          }
                          className="rounded-lg border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-medium text-sky-800 hover:bg-sky-100"
                        >
                          Mark Requested
                        </button>
                      )}

                      {sub.status !== "cancelled" ? (
                        <button
                          type="button"
                          onClick={() => updateStatus(sub.id, "cancelled")}
                          className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-700"
                        >
                          Mark Cancelled
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updateStatus(sub.id, "active")}
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          Reactivate
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => openEditModal(sub)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteSubscription(sub.id)}
                        className="rounded-lg border border-red-200 bg-white px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Playbook modal */}
      {playbookSub && playbook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-semibold text-slate-900">
                  {playbookSub.serviceName} — Cancellation Playbook
                </h2>
                <p className="text-xs text-slate-500">
                  Renews {playbookSub.nextRenewalDate} • Cancel by{" "}
                  {getCancelByDate(playbookSub)} • $
                  {playbookSub.amount.toFixed(2)} / {playbookSub.billingCycle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPlaybookSubId(null)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span
                className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${playbook.badgeClass}`}
              >
                {playbook.label}
              </span>
              <span className="text-xs font-medium text-amber-800">
                ⚠ {playbook.trap}
              </span>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-800">
                Step-by-step cancellation checklist
              </div>
              <ol className="list-decimal pl-5 space-y-1.5 text-sm text-slate-700">
                {playbook.steps.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="mt-4 rounded-lg border border-slate-200 bg-white p-4 space-y-3">
              <div className="text-xs font-semibold text-slate-800">
                Pre-filled cancellation email
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Subject</div>
                <div className="text-sm font-semibold text-slate-900">
                  {playbook.emailSubject}
                </div>
              </div>
              <pre className="whitespace-pre-wrap rounded-md bg-slate-50 border border-slate-200 p-3 text-xs text-slate-800 font-mono">
                {playbook.emailBody}
              </pre>
            </div>

            {sendFeedback && (
              <div
                className={`mt-4 rounded-md border px-3 py-2 text-xs ${
                  sendFeedback.kind === "success"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {sendFeedback.message}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  copyCancelEmail(
                    `Subject: ${playbook.emailSubject}\n\n${playbook.emailBody}`
                  )
                }
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                {copiedEmail ? "Copied!" : "Copy subject + email"}
              </button>

              <div className="flex flex-wrap gap-2">
                {playbookSub.cancelUrl && (
                  <a
                    href={playbookSub.cancelUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Open Cancel Page
                  </a>
                )}

                {playbookSub.accountEmail && (
                  <a
                    href={`mailto:${encodeURIComponent(
                      playbookSub.accountEmail
                    )}?subject=${encodeURIComponent(
                      playbook.emailSubject
                    )}&body=${encodeURIComponent(playbook.emailBody)}`}
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Open in Email App
                  </a>
                )}

                <button
                  type="button"
                  onClick={sendCancelEmail}
                  disabled={sending}
                  className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-medium text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {sending ? "Sending..." : "Send Cancel Email Now"}
                </button>
              </div>
            </div>

            {/* Cancellation email history */}
            <div className="mt-6 pt-4 border-t border-slate-200">
              <div className="text-xs font-semibold text-slate-800 mb-2">
                Cancellation email history
              </div>
              {logsForThisSub.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No cancellation emails sent yet for this subscription.
                </p>
              ) : (
                <div className="space-y-2">
                  {logsForThisSub.map((log) => (
                    <div
                      key={log.id}
                      className={`rounded-md border px-3 py-2 text-xs ${
                        log.status === "sent"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                          : "bg-red-50 border-red-200 text-red-700"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{log.subject}</span>
                        <span className="text-[11px]">
                          {formatCancelLogTimestamp(log.sentAt)}
                        </span>
                      </div>
                      <div className="text-[11px] mt-0.5">
                        {log.status === "sent"
                          ? `Sent to ${log.accountEmail}`
                          : `Failed — ${log.error || "Unknown error"}`}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit modal */}
      {editingId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl my-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-slate-900">
                Edit subscription
              </h2>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Service name *
                  </label>
                  <input
                    type="text"
                    required
                    value={editServiceName}
                    onChange={(e) => setEditServiceName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(e.target.value as SubscriptionCategory)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                  >
                    {(
                      Object.keys(CATEGORY_LABELS) as SubscriptionCategory[]
                    ).map((key) => (
                      <option key={key} value={key}>
                        {CATEGORY_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount ($) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Billing cycle
                  </label>
                  <select
                    value={editBillingCycle}
                    onChange={(e) =>
                      setEditBillingCycle(e.target.value as BillingCycle)
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 bg-white"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Next renewal date *
                  </label>
                  <input
                    type="date"
                    required
                    value={editNextRenewalDate}
                    onChange={(e) => setEditNextRenewalDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Cancel-by days before renewal
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={editCancelByDaysBefore}
                    onChange={(e) => setEditCancelByDaysBefore(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Account / service email
                  </label>
                  <input
                    type="email"
                    value={editAccountEmail}
                    onChange={(e) => setEditAccountEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    rows={2}
                    value={editNotes}
                    onChange={(e) => setEditNotes(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-medium text-white hover:bg-rose-700"
                >
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}