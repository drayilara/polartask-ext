export function inviteEmailHtml({
    inviterName,
    inviterEmail,
    workspaceName,
    url,
  }: {
    inviterName?: string | null
    inviterEmail?: string | null
    workspaceName?: string | null
    url: string
  }) {
    return `
    <div style="font-family:Inter,system-ui,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;line-height:1.6;color:#111;background:#f9fafb;padding:20px">
      <div style="max-width:600px;margin:0 auto;background:white;border-radius:12px;overflow:hidden;box-shadow:0 2px 6px rgba(0,0,0,0.08)">
        <div style="padding:24px 28px;border-bottom:1px solid #eee;background:#2563eb;color:white">
          <h2 style="margin:0;font-size:20px;font-weight:600">You're invited to PolarTask</h2>
        </div>
        <div style="padding:28px">
          <p style="margin:0 0 16px 0;font-size:15px;color:#333">
            <strong>${inviterName || inviterEmail}</strong> has invited you to join 
            <b>${workspaceName || "a PolarTask workspace"}</b>.
          </p>
  
          <ol style="margin:16px 0;padding-left:20px;color:#444;font-size:14px">
            <li><strong>Install the Chrome extension</strong> from the Web Store.</li>
            <li><strong>Open Gmail in Chrome.</strong></li>
            <li><strong>Click below</strong> to join the workspace.</li>
          </ol>
  
          <div style="text-align:center;margin:28px 0">
            <a href="${url}" target="_blank"
              style="display:inline-block;background:#2563eb;color:#fff;font-weight:500;text-decoration:none;
                     padding:12px 20px;border-radius:8px;font-size:15px">
              Join Workspace in Gmail
            </a>
          </div>
  
          <p style="font-size:13px;color:#555">
            If the button doesn’t work, copy & paste this link into your browser:
          </p>
          <code style="display:block;padding:12px;background:#f3f4f6;border-radius:6px;font-size:12px;word-break:break-all;color:#111">
            ${url}
          </code>
        </div>
        <div style="padding:16px 20px;font-size:12px;color:#777;border-top:1px solid #eee;text-align:center">
          If you didn’t expect this invitation, you can ignore this email.
        </div>
      </div>
    </div>
  `
  }