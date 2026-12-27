const PLAYBOOKS = [
  {
    category: "Streaming",
    badge: "bg-rose-50 text-rose-800 border-rose-200",
    trap: "Retention dark pattern: confirmation screen",
    steps: [
      "Account → Membership → Cancel membership",
      "Confirm cancellation twice; watch for 'pause instead'",
      "Save screenshot of confirmation email",
    ],
  },
  {
    category: "Gym / Fitness",
    badge: "bg-orange-50 text-orange-800 border-orange-200",
    trap: "Often requires email or in-person notice",
    steps: [
      "Check contract for 30-day notice clause",
      "Send written cancellation email",
      "Request written confirmation of end date",
    ],
  },
  {
    category: "SaaS / Design Tools",
    badge: "bg-amber-50 text-amber-900 border-amber-200",
    trap: "Annual plan auto-renews unless cancelled early",
    steps: [
      "Billing → Manage plan → Cancel auto-renew",
      "Decline 'downgrade offer' retention popup",
      "Remove stored payment method if possible",
    ],
  },
  {
    category: "News / Magazines",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    trap: "Phone or chat cancellation only",
    steps: [
      "Find 'Manage subscription' link in welcome email",
      "Request cancellation reference number",
      "Log confirmation and agent name",
    ],
  },
];

const AUDIENCES = [
  {
    role: "Forgotten free-trial users",
    pain: "Card gets charged the moment the trial ends",
    outcome: "Cancel-by reminders before the charge hits",
  },
  {
    role: "Households",
    pain: "Multiple streaming/music subscriptions piling up",
    outcome: "One view of monthly burn and renewal dates",
  },
  {
    role: "Freelancers & solopreneurs",
    pain: "Unused SaaS tools still charging monthly",
    outcome: "Annual burn visibility + cancellation playbooks",
  },
  {
    role: "Budgeters",
    pain: "No idea which subscriptions quietly renew",
    outcome: "Total saved tracker and proof of cancellation",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Navbar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-rose-600 text-white font-bold text-sm">
              CC
            </span>
            <span className="font-semibold text-lg tracking-tight text-slate-900">
              CancelConcierge
            </span>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="#how-it-works"
              className="text-sm text-slate-600 hover:text-slate-900 hidden sm:inline"
            >
              How it works
            </a>
            <a
              href="#playbooks"
              className="text-sm text-slate-600 hover:text-slate-900 hidden sm:inline"
            >
              Cancel playbooks
            </a>
            <a
              href="/dashboard"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition"
            >
              Open Dashboard
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="max-w-5xl mx-auto px-6 pt-20 pb-16 text-center">
          <span className="inline-block mb-4 rounded-full bg-rose-50 border border-rose-200 px-3 py-1 text-xs font-medium text-rose-700">
            Stop paying for subscriptions you forgot you have
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 max-w-3xl mx-auto">
            Cancel forgotten subscriptions without the roach motels.
          </h1>
          <p className="mt-5 text-lg text-slate-600 max-w-2xl mx-auto">
            Log the subscriptions quietly renewing on your card. CancelConcierge
            tracks renewal dates, walks you through provider-specific
            cancellation steps, sends cancel requests, and logs proof so you know
            it is actually done.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <a
              href="/dashboard"
              className="w-full sm:w-auto rounded-lg bg-rose-600 px-6 py-3 text-white font-medium hover:bg-rose-700 transition text-center"
            >
              Open Subscription Dashboard
            </a>
            <a
              href="#playbooks"
              className="w-full sm:w-auto rounded-lg border border-slate-300 bg-white px-6 py-3 text-slate-700 font-medium hover:bg-slate-100 transition text-center"
            >
              Preview cancel playbooks
            </a>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            No bank login required. Just track what you pay for and get out
            cleanly.
          </p>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className="bg-white border-y border-slate-200 py-16"
        >
          <div className="max-w-5xl mx-auto px-6">
            <h2 className="text-center text-2xl font-bold text-slate-900">
              Three steps to stop silent renewals
            </h2>
            <p className="mt-2 text-center text-sm text-slate-600 max-w-xl mx-auto">
              Cancellation is intentionally awkward. CancelConcierge turns it
              into a tracked checklist with proof.
            </p>

            <div className="mt-10 grid gap-6 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 p-6 bg-slate-50">
                <div className="text-sm font-bold text-rose-600">01</div>
                <h3 className="mt-2 font-semibold text-slate-900">
                  Log subscriptions & renewal dates
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Service name, cost, billing cycle, next renewal, and cancel-by
                  date.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-6 bg-slate-50">
                <div className="text-sm font-bold text-rose-600">02</div>
                <h3 className="mt-2 font-semibold text-slate-900">
                  Follow the cancel playbook
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Provider-specific steps, links, and warnings about retention
                  traps so you don't get stuck.
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-6 bg-slate-50">
                <div className="text-sm font-bold text-rose-600">03</div>
                <h3 className="mt-2 font-semibold text-slate-900">
                  Send cancel request & log proof
                </h3>
                <p className="mt-2 text-sm text-slate-600">
                  Generate a cancellation email, track status, and watch monthly
                  burn drop as subscriptions are cancelled.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Playbooks preview */}
        <section id="playbooks" className="max-w-5xl mx-auto px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Built-in cancellation playbooks
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Each category includes common dark patterns and the exact steps
                that actually cancel the subscription.
              </p>
            </div>
            <span className="text-xs text-slate-500">
              Provider-type playbooks
            </span>
          </div>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {PLAYBOOKS.map((p) => (
              <div
                key={p.category}
                className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${p.badge}`}
                  >
                    {p.category}
                  </span>
                  <span className="text-[11px] text-amber-800 font-medium">
                    ⚠ {p.trap}
                  </span>
                </div>

                <ol className="list-decimal pl-5 space-y-1 text-sm text-slate-700">
                  {p.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </section>

        {/* Who it's for */}
        <section className="bg-white border-y border-slate-200 py-16">
          <div className="max-w-5xl mx-auto px-6">
            <h2 className="text-center text-2xl font-bold text-slate-900">
              Built for people tired of silent renewals
            </h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {AUDIENCES.map((a) => (
                <div
                  key={a.role}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-5"
                >
                  <h3 className="font-semibold text-slate-900">{a.role}</h3>
                  <p className="mt-1 text-xs text-slate-500">Pain: {a.pain}</p>
                  <p className="mt-2 text-sm text-rose-800 font-medium">
                    → {a.outcome}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA strip */}
        <section className="bg-rose-950 text-white py-14">
          <div className="max-w-5xl mx-auto px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-rose-300">
                Ready when you are
              </div>
              <h2 className="mt-1 text-2xl font-bold">
                See exactly how much your forgotten renewals cost per year.
              </h2>
              <p className="mt-2 text-sm text-rose-100 max-w-xl">
                Add your active subscriptions, follow the playbooks, and log
                proof as each one gets cancelled.
              </p>
            </div>
            <a
              href="/dashboard"
              className="shrink-0 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-rose-950 hover:bg-rose-50 transition text-center"
            >
              Open Dashboard
            </a>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-500">
        © {new Date().getFullYear()} CancelConcierge. Cancel cleanly, save
        automatically.
      </footer>
    </div>
  );
}