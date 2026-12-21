export async function syncToGoogleWorkspace(thought, options = {}) {
  const demoMode = options.demoMode ?? process.env.DEMO_MODE === "true";
  const webhookUrl = options.webhookUrl || process.env.GOOGLE_APPS_SCRIPT_WEBHOOK_URL || "";

  const target =
    thought.intent === "reminder"
      ? thought.due_date
        ? "Google Calendar + Google Tasks"
        : "Google Tasks"
      : "Google Docs Vault";

  if (webhookUrl && !demoMode) {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        source: "voice-thought-os",
        target,
        thought,
        synced_at: new Date().toISOString(),
      }),
    });

    if (!response.ok) {
      const text = await response.text().catch(() => "");
      throw new Error(`Google Apps Script webhook failed (${response.status}): ${text}`);
    }

    const result = await response.json().catch(() => ({ ok: true }));
    return {
      status: "synced",
      mode: "apps_script_webhook",
      target,
      synced_at: new Date().toISOString(),
      remote: result,
    };
  }

  if (demoMode) {
    return {
      status: "simulated",
      mode: "demo_mode",
      target,
      synced_at: new Date().toISOString(),
      message: `Demo Mode: Simulated push to ${target}. Set GOOGLE_APPS_SCRIPT_WEBHOOK_URL for live sync.`,
    };
  }

  return {
    status: "not_configured",
    mode: "oauth_stub",
    target,
    message:
      "Google Workspace connector is not configured. Configure GOOGLE_APPS_SCRIPT_WEBHOOK_URL (zero-cost Apps Script) or GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET for v2 OAuth.",
    setup_steps: [
      "1. Create a Google Apps Script web app accepting doPost(e) JSON payloads.",
      "2. Append 'idea'/'note'/'spec'/'chart' items to a target Google Doc and 'reminder' items to Tasks/Calendar.",
      "3. Set GOOGLE_APPS_SCRIPT_WEBHOOK_URL in .env and restart the server.",
    ],
  };
}
