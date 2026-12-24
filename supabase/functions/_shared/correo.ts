// Correos con contenido propio (Resend), con el mismo aspecto que los de la
// cuenta. Los usan admin-accounts y push-notify-tick.
import { controlServicios } from "./control.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

// Custom-content mail (rejection notices, etc.) — Auth's SMTP config (also
// Resend, see supabase/config.toml) only covers Supabase's own auth
// templates, not arbitrary app text, so this calls Resend's HTTP API
// directly. Returns an error string on failure instead of throwing, since a
// failed notification email shouldn't undo the (already-committed) decision
// it's reporting.
// `siempre`: avisos que no se apagan desde Administración (riesgo al equipo).
export async function sendMail(to: string, subject: string, html: string, siempre = false): Promise<string | null> {
  if (!siempre && !(await controlServicios()).correos_activo) return "los correos a las familias están apagados desde Administración";
  if (!RESEND_API_KEY) return "El envío de correos no está configurado.";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: "IntegraMente en Casa <no-responder@integramentecr.com>", to, subject, html }),
  });
  if (!res.ok) return `No pudimos enviar el correo (${res.status}).`;
  return null;
}

export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

// Same look as the auth emails in supabase/templates/ (Resend sends both),
// so every message from IntegraMente reads as one voice.
export function brandedEmail(title: string, bodyHtml: string, cta?: { label: string; url: string }): string {
  const button = cta
    ? `<tr><td style="padding:24px 36px 8px 36px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-radius:999px;background:#1f3338;"><a href="${cta.url}" style="display:inline-block;padding:15px 30px;font-family:Helvetica,Arial,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none;border-radius:999px;">${cta.label}</a></td></tr></table></td></tr>`
    : "";
  return `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f7f4e9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f4e9;"><tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td style="padding:0 8px 20px 8px;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#1f3338;">Integra<em style="color:#3f6a70;">Mente</em> <span style="font-family:Helvetica,Arial,sans-serif;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#7a8b8e;">&nbsp;en Casa</span></td></tr>
<tr><td style="background:#ffffff;border:1px solid #e4dfc7;border-radius:24px;overflow:hidden;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td style="height:8px;background:#6a969c;line-height:8px;font-size:0;">&nbsp;</td></tr>
<tr><td style="padding:36px 36px 8px 36px;font-family:Georgia,'Times New Roman',serif;font-size:28px;line-height:1.2;color:#1f3338;">${title}</td></tr>
<tr><td style="padding:12px 36px 0 36px;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#4a5b5f;">${bodyHtml}</td></tr>
${button}
<tr><td style="height:28px;line-height:28px;font-size:0;">&nbsp;</td></tr>
</table></td></tr>
<tr><td style="padding:24px 16px 0 16px;font-family:Helvetica,Arial,sans-serif;font-size:13px;line-height:1.6;color:#7a8b8e;text-align:center;">¿Necesitás ayuda? En la app, buscá «Contactanos» en tu cuenta. También podés escribir a <a href="mailto:programas.integramente@gmail.com" style="color:#3f6a70;">programas.integramente@gmail.com</a>.<br>IntegraMente en Casa · Costa Rica</td></tr>
</table></td></tr></table></body></html>`;
}
