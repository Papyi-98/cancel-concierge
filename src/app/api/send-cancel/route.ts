import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

type Body = {
  to?: string;
  subject?: string;
  message?: string;
};

export async function POST(request: NextRequest) {
  const resendKey = process.env.RESEND_API_KEY;
  if (!resendKey) {
    return NextResponse.json(
      { error: "RESEND_API_KEY is not configured in .env.local." },
      { status: 500 }
    );
  }

  let payload: Body;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const to = (payload.to || "").trim();
  const subject = (payload.subject || "").trim();
  const message = (payload.message || "").trim();

  if (!to || !subject || !message) {
    return NextResponse.json(
      { error: "Missing 'to', 'subject', or 'message'." },
      { status: 400 }
    );
  }

  const resend = new Resend(resendKey);
  const from =
    process.env.RESEND_FROM_EMAIL ||
    "CancelConcierge <onboarding@resend.dev>";

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: [to],
      subject,
      text: message,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      id: data?.id || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Failed to send cancellation email." },
      { status: 500 }
    );
  }
}