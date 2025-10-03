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