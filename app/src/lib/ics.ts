import type { Thought, UserPreferences } from "../types";

function formatIcsDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
}

function escapeIcs(text: string): string {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/,/g, "\\,")
    .replace(/;/g, "\\;");
}

/**
 * Zero-permission Google Calendar -> Outlook bridge.
 * Generates a standard .ics calendar invite addressed to the user's Outlook work email
 * (and/or Google personal email) with a 10-minute alarm/reminder so no Outlook OAuth is needed.
 */
export function downloadCalendarInvite(
  thought: Thought,
  prefs: UserPreferences,
  opts?: { title?: string; durationMin?: number }
): string {
  const durationMin = opts?.durationMin || thought.micro_tasks?.[0]?.duration_min || 30;
  const start = new Date();
  start.setMinutes(Math.ceil(start.getMinutes() / 15) * 15 + 15, 0, 0);
  const end = new Date(start.getTime() + durationMin * 60 * 1000);

  const summary = opts?.title || `${thought.project_name || thought.project_tag}: ${thought.title}`;
  const descriptionParts = [
    thought.summary,
    thought.micro_tasks?.length
      ? `\nFocus Sprints:\n${thought.micro_tasks
          .map((m) => `- [${m.done ? "x" : " "}] ${m.title} (${m.duration_min}m)`)
          .join("\n")}`
      : "",
    "\nScheduled via ThoughtOS (Google → Outlook invite bridge).",
  ].filter(Boolean);

  const attendees: string[] = [];
  if (prefs.outlook_email.trim()) {
    attendees.push(
      `ATTENDEE;CN=Work Calendar;RSVP=TRUE:mailto:${prefs.outlook_email.trim()}`
    );
  }
  if (prefs.google_email.trim() && prefs.google_email.trim() !== prefs.outlook_email.trim()) {
    attendees.push(
      `ATTENDEE;CN=Personal Calendar;RSVP=TRUE:mailto:${prefs.google_email.trim()}`
    );
  }

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ThoughtOS//Voice-First Life & Work OS//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VEVENT",
    `UID:${thought.id}-${Date.now()}@thoughtos.local`,
    `DTSTAMP:${formatIcsDate(new Date())}`,
    `DTSTART:${formatIcsDate(start)}`,
    `DTEND:${formatIcsDate(end)}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `DESCRIPTION:${escapeIcs(descriptionParts.join("\n"))}`,
    ...(prefs.google_email.trim()
      ? [`ORGANIZER:mailto:${prefs.google_email.trim()}`]
      : []),
    ...attendees,
    "BEGIN:VALARM",
    "TRIGGER:-PT10M",
    "ACTION:DISPLAY",
    `DESCRIPTION:Starting focus block: ${escapeIcs(summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${thought.project_tag || "thoughtos"}-sprint-${durationMin}m.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  if (prefs.outlook_email.trim()) {
    return `Calendar invite (.ics) ready for ${prefs.outlook_email.trim()}`;
  }
  return `Calendar invite (.ics) downloaded · add Outlook email in Preferences`;
}

export function isWithinWorkHours(prefs: UserPreferences): boolean {
  const now = new Date();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(
    now.getMinutes()
  ).padStart(2, "0")}`;
  return hhmm >= prefs.work_start && hhmm <= prefs.work_end;
}
