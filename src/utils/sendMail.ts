const RESEND_API_KEY = "re_bp6U3SJd_9yPqzGctiFaJh8G9CbDcfCmk";
const RESEND_FROM = "Sodiq <sodiq@polartask.cc>";

export async function sendMail({
  to,
  subject,
  html,
}: {
  to: string
  subject: string
  html: string
}) {
  const t0 = Date.now()
  try {
    // Lightweight, non-sensitive debug info
    console.log("[sendMail] → preparing", {
      to,
      subject,
      htmlLen: html ? html.length : 0,
      from: RESEND_FROM,
    })

    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM,
        to: [to],
        subject,
        html,
      }),
    })

    console.log("[sendMail] ← response", {
      ok: resp.ok,
      status: resp.status,
      statusText: resp.statusText,
      tookMs: Date.now() - t0,
      requestId: resp.headers?.get?.("x-resend-id") || null,
      rateLimit: resp.headers?.get?.("x-ratelimit-remaining") || null,
    })

    if (!resp.ok) {
      const text = await resp.text().catch(() => "")
      console.error("[sendMail] ✖ resend error", { status: resp.status, text })
      throw new Error(`Resend failed: ${resp.status} ${text}`)
    }

    const data = await resp.json().catch(() => ({}))
    console.log("[sendMail] ✔ success", { id: (data as any)?.id ?? null, tookMs: Date.now() - t0 })
    return data
  } catch (err: any) {
    console.error("[sendMail] ✖ threw", err?.message || err)
    throw err
  }
}

/**
 * Send batch emails using Resend's batch API
 * Can send up to 100 emails in a single request
 */
export async function sendBatchMail(
  emails: Array<{
    to: string
    subject: string
    html: string
  }>
): Promise<{
  data: Array<{ id: string }>
  errors?: Array<{ index: number; message: string }>
}> {
  const t0 = Date.now()
  try {
    console.log("[sendBatchMail] → preparing batch", {
      count: emails.length,
      from: RESEND_FROM,
    })

    if (emails.length === 0) {
      throw new Error("No emails to send")
    }

    if (emails.length > 100) {
      throw new Error("Batch API supports max 100 emails per request")
    }

    const resp = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(
        emails.map((email) => ({
          from: RESEND_FROM,
          to: [email.to],
          subject: email.subject,
          html: email.html,
        }))
      ),
    })

    console.log("[sendBatchMail] ← response", {
      ok: resp.ok,
      status: resp.status,
      statusText: resp.statusText,
      tookMs: Date.now() - t0,
    })

    if (!resp.ok) {
      const text = await resp.text().catch(() => "")
      console.error("[sendBatchMail] ✖ resend error", { status: resp.status, text })
      throw new Error(`Resend batch failed: ${resp.status} ${text}`)
    }

    const data = await resp.json()
    console.log("[sendBatchMail] ✔ success", {
      sent: data.data?.length ?? 0,
      errors: data.errors?.length ?? 0,
      tookMs: Date.now() - t0,
    })

    return data
  } catch (err: any) {
    console.error("[sendBatchMail] ✖ threw", err?.message || err)
    throw err
  }
}