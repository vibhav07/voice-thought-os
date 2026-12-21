import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check, Calendar, Sparkles, Clock, KeyRound } from "lucide-react";
import type { UserPreferences } from "../types";
import { getSavedGeminiKey, setSavedGeminiKey } from "../lib/localRouter";

interface PreferencesModalProps {
  open: boolean;
  initialTab?: "schedule" | "life";
  prefs: UserPreferences;
  onSave: (next: UserPreferences) => void;
  onClose: () => void;
}

export function PreferencesModal({
  open,
  initialTab = "schedule",
  prefs,
  onSave,
  onClose,
}: PreferencesModalProps) {
  const [tab, setTab] = useState<"schedule" | "life">(initialTab);
  const [draft, setDraft] = useState<UserPreferences>(prefs);
  const [geminiKey, setGeminiKey] = useState<string>(() => getSavedGeminiKey());

  const handleSave = () => {
    setSavedGeminiKey(geminiKey);
    onSave({
      ...draft,
      calibrated: tab === "life" ? true : draft.calibrated,
    });
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl overflow-hidden rounded-[28px] border border-black/[0.08] bg-white shadow-apple-lg"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-black/[0.06] px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold tracking-[-0.02em] text-ink-primary">
                  Preferences
                </h2>
                <p className="text-xs text-ink-secondary">
                  Personal schedule, Google → Outlook bridge, and AI calibration
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-ink-tertiary hover:bg-subtle hover:text-ink-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="px-6 pt-4">
              <div className="inline-flex rounded-full bg-subtle p-1">
                <button
                  type="button"
                  onClick={() => setTab("schedule")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    tab === "schedule" ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" />
                  Schedule &amp; Calendar
                </button>
                <button
                  type="button"
                  onClick={() => setTab("life")}
                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition ${
                    tab === "life" ? "bg-white text-ink-primary shadow-sm" : "text-ink-secondary"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5 text-apple-purple" />
                  Structure My Life (5 Qs)
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="max-h-[60vh] space-y-4 overflow-y-auto px-6 py-5 text-sm">
              {tab === "schedule" ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <span className="text-xs font-medium text-ink-secondary">Work start</span>
                      <input
                        type="time"
                        value={draft.work_start}
                        onChange={(e) => setDraft({ ...draft, work_start: e.target.value })}
                        className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-ink-secondary">Work end</span>
                      <input
                        type="time"
                        value={draft.work_end}
                        onChange={(e) => setDraft({ ...draft, work_end: e.target.value })}
                        className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                      />
                    </label>
                  </div>

                  <label className="block">
                    <span className="text-xs font-medium text-ink-secondary">Personal off-time</span>
                    <input
                      value={draft.off_time_note}
                      onChange={(e) => setDraft({ ...draft, off_time_note: e.target.value })}
                      placeholder="18:30–20:30 family & gym"
                      className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-ink-secondary">Blocked times</span>
                    <input
                      value={draft.blocked_times}
                      onChange={(e) => setDraft({ ...draft, blocked_times: e.target.value })}
                      placeholder="12:30–13:30 lunch, Wed 15:00 team sync"
                      className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </label>

                  <div className="rounded-2xl bg-subtle/75 p-4 space-y-3 border border-black/[0.04]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                      <Calendar className="h-3.5 w-3.5 text-apple-blue" />
                      Google Calendar → Outlook Invite Bridge
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      No Outlook OAuth required. ThoughtOS generates <code>.ics</code> invites addressed to your work email so you simply click <strong>Accept</strong> on Outlook.
                    </p>
                    <label className="block">
                      <span className="text-xs font-medium text-ink-secondary">Personal Google email</span>
                      <input
                        type="email"
                        value={draft.google_email}
                        onChange={(e) => setDraft({ ...draft, google_email: e.target.value })}
                        placeholder="you@gmail.com"
                        className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm text-ink-primary border border-black/[0.06] focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-medium text-ink-secondary">Work Outlook email (invite target)</span>
                      <input
                        type="email"
                        value={draft.outlook_email}
                        onChange={(e) => setDraft({ ...draft, outlook_email: e.target.value })}
                        placeholder="you@company.com"
                        className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm text-ink-primary border border-black/[0.06] focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                      />
                    </label>
                  </div>

                  <div className="rounded-2xl bg-subtle/75 p-4 space-y-2 border border-black/[0.04]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-ink-primary">
                      <KeyRound className="h-3.5 w-3.5 text-apple-purple" />
                      Optional: Gemini Free-Tier Key (On-Device)
                    </div>
                    <p className="text-xs text-ink-secondary leading-relaxed">
                      Stored strictly in your phone’s browser storage for live AI routing without a backend server. Leave blank to use the free built-in router.
                    </p>
                    <input
                      type="password"
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      placeholder="AIza... (optional free Google AI Studio key)"
                      className="w-full rounded-xl bg-white px-3 py-2 text-xs font-mono text-ink-primary border border-black/[0.06] focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-3.5">
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    Answer these 5 questions once — every voice capture uses your profile to classify Work vs Personal and auto-group projects more accurately over time.
                  </p>
                  <label className="block">
                    <span className="text-xs font-medium text-ink-primary">1. What is your primary work role?</span>
                    <input
                      value={draft.life_profile.primary_role}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          life_profile: { ...draft.life_profile, primary_role: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-ink-primary">2. Top personal focus right now?</span>
                    <input
                      value={draft.life_profile.personal_focus}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          life_profile: { ...draft.life_profile, personal_focus: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-ink-primary">3. When is your peak energy window?</span>
                    <input
                      value={draft.life_profile.peak_energy_window}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          life_profile: { ...draft.life_profile, peak_energy_window: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-ink-primary">4. Preferred default Pomodoro sprint?</span>
                    <div className="mt-1.5 flex gap-2">
                      {([15, 30] as const).map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              life_profile: { ...draft.life_profile, default_sprint_min: m },
                            })
                          }
                          className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                            draft.life_profile.default_sprint_min === m
                              ? "bg-apple-blue text-white"
                              : "bg-subtle text-ink-secondary"
                          }`}
                        >
                          {m} minutes
                        </button>
                      ))}
                    </div>
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-ink-primary">5. Biggest focus blocker?</span>
                    <input
                      value={draft.life_profile.focus_blocker}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          life_profile: { ...draft.life_profile, focus_blocker: e.target.value },
                        })
                      }
                      className="mt-1 w-full rounded-xl bg-subtle px-3 py-2 text-sm text-ink-primary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-end gap-2 border-t border-black/[0.06] px-6 py-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-subtle px-4 py-2 text-xs font-medium text-ink-secondary hover:text-ink-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-full bg-apple-blue px-5 py-2 text-xs font-medium text-white hover:bg-apple-blueHover"
              >
                <Check className="h-3.5 w-3.5" />
                Save Preferences
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
