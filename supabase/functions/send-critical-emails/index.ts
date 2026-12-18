import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.10.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (request.method !== "POST") {
    return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  }

  const smtpHost = Deno.env.get("SMTP_HOST")?.trim();
  const smtpPort = Number(Deno.env.get("SMTP_PORT")?.trim() || "587");
  const smtpUser = Deno.env.get("SMTP_USER")?.trim();
  const smtpPass = Deno.env.get("SMTP_PASS")?.trim();
  const smtpFrom = Deno.env.get("SMTP_FROM")?.trim();
  const smtpSecure = (Deno.env.get("SMTP_SECURE")?.trim() || "false") === "true";
  const appUrl = Deno.env.get("SFE_APP_URL")?.trim().replace(/\/$/, "") ?? "";
  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();

  if (!smtpHost || !smtpUser || !smtpPass || !smtpFrom || !supabaseUrl || !serviceRoleKey) {
    return new Response("Email provider configuration is incomplete", {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const { data: jobs, error: readError } = await supabase
    .from("notification_email_outbox")
    .select("id,notification_id,recipient_email,subject,body,link,attempts")
    .eq("status", "pending")
    .lte("next_attempt_at", new Date().toISOString())
    .lt("attempts", 5)
    .order("created_at", { ascending: true })
    .limit(25);

  if (readError) {
    return new Response(JSON.stringify({ error: readError.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let sent = 0;
  let failed = 0;

  for (const job of jobs ?? []) {
    await supabase
      .from("notification_email_outbox")
      .update({ status: "sending", attempts: job.attempts + 1, updated_at: new Date().toISOString() })
      .eq("id", job.id)
      .eq("status", "pending");

    const actionUrl = job.link && appUrl ? `${appUrl}${job.link}` : null;
    const html = `
      <div style="font-family:Arial,sans-serif;color:#172033">
        <h1 style="font-size:20px">${escapeHtml(job.subject)}</h1>
        <p>${escapeHtml(job.body)}</p>
        ${actionUrl ? `<p><a href="${escapeHtml(actionUrl)}">Buka di SFE</a></p>` : ""}
      </div>
    `;

    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpSecure,
      auth: { user: smtpUser, pass: smtpPass },
    });

    try {
      const result = await transporter.sendMail({
        from: smtpFrom,
        to: job.recipient_email,
        subject: job.subject,
        html,
        headers: {
          "X-SFE-Notification-ID": job.notification_id,
        },
      });

      await supabase
        .from("notification_email_outbox")
        .update({
          status: "sent",
          provider_id: typeof result.messageId === "string" ? result.messageId : null,
          error: null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      sent++;
    } catch (error) {
      const retryDelayMinutes = Math.min(60, 2 ** job.attempts);
      await supabase
        .from("notification_email_outbox")
        .update({
          status: job.attempts + 1 >= 5 ? "failed" : "pending",
          next_attempt_at: new Date(Date.now() + retryDelayMinutes * 60_000).toISOString(),
          error: error instanceof Error ? error.message : "SMTP delivery failed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", job.id);
      failed++;
    }
  }

  return new Response(JSON.stringify({ sent, failed, processed: (jobs ?? []).length }), {
    status: 200,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});

function escapeHtml(value: string) {
  return value.replace(/[&<>'"]/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      "'": "&#39;",
      '"': "&quot;",
    };
    return entities[character];
  });
}
