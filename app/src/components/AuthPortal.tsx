import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, Lock, ArrowRight, Sparkles } from "lucide-react";
import {
  enterDemoSession,
  loginUser,
  registerUser,
  requestPasswordReset,
  updateUserPassword,
  type AuthSession,
} from "../lib/auth";
import { isSupabaseConfigured } from "../lib/supabase";

type AuthMode = "signin" | "signup" | "forgot" | "reset";

interface AuthPortalProps {
  onAuthenticated: (session: AuthSession) => void;
  initialMode?: AuthMode;
  onRecoveryDone?: () => void;
}

export function AuthPortal({
  onAuthenticated,
  initialMode = "signin",
  onRecoveryDone,
}: AuthPortalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError("");
    setNotice("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    setLoading(true);
    try {
      if (mode === "forgot") {
        const msg = await requestPasswordReset(username);
        setNotice(msg);
        return;
      }
      if (mode === "reset") {
        if (password.length < 6) {
          throw new Error("Password must be at least 6 characters.");
        }
        if (password !== confirmPassword) {
          throw new Error("Passwords do not match.");
        }
        const session = await updateUserPassword(password);
        onRecoveryDone?.();
        if (session) {
          onAuthenticated(session);
        } else {
          setPassword("");
          setConfirmPassword("");
          setMode("signin");
          setNotice("Password updated. Sign in with your new password.");
        }
        return;
      }
      const session =
        mode === "signup"
          ? await registerUser({ name, username, password })
          : await loginUser({ username, password });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-canvas px-5 py-12 text-ink-primary">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ opacity: { duration: 0.28 }, y: { type: "spring", stiffness: 280, damping: 26 } }}
        className="w-full max-w-[390px]"
      >
        {/* Brand Mark */}
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-ink-primary shadow-apple-md">
            <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
              <rect x="2" y="8" width="3.2" height="8" rx="1.6" fill="#FFFFFF" />
              <rect x="7.4" y="3.5" width="3.2" height="17" rx="1.6" fill="#FFFFFF" />
              <rect x="12.8" y="6" width="3.2" height="12" rx="1.6" fill="#0A84FF" />
              <rect x="18.2" y="9.5" width="3.2" height="5" rx="1.6" fill="#FFFFFF" />
            </svg>
          </div>
          <h1 className="mt-4 inline-flex items-center gap-2 text-2xl font-semibold tracking-[-0.03em] text-ink-primary">
            ThoughtOS
            {import.meta.env.VITE_APP_ENV === "dev" && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                DEV
              </span>
            )}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Your private, voice-first Life &amp; Work OS
          </p>
        </div>

        {/* Auth Card */}
        <div className="apple-card rounded-[28px] p-6 sm:p-7">
          {mode === "signin" || mode === "signup" ? (
            /* Segmented Switch */
            <div className="mb-5 grid grid-cols-2 rounded-full bg-subtle p-1">
              {(["signin", "signup"] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => switchMode(m)}
                    className={`relative rounded-full py-1.5 text-xs font-semibold transition-colors ${
                      active ? "text-ink-primary" : "text-ink-secondary"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="authModePill"
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-white shadow-sm"
                      />
                    )}
                    <span className="relative z-10">
                      {m === "signin" ? "Sign In" : "Create Account"}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mb-5 text-center">
              <h2 className="text-base font-semibold tracking-[-0.015em] text-ink-primary">
                {mode === "forgot" ? "Reset your password" : "Choose a new password"}
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                {mode === "forgot"
                  ? "Enter your account email and we’ll send a secure reset link."
                  : "Pick a strong new password (at least 6 characters)."}
              </p>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            <AnimatePresence initial={false}>
              {mode === "signup" && (
                <motion.div
                  key="name-field"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <label className="block pb-0.5">
                    <span className="text-xs font-medium text-ink-secondary">Your name</span>
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Vibhav"
                      autoComplete="name"
                      className="mt-1 w-full rounded-xl bg-subtle px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                    />
                  </label>
                </motion.div>
              )}
            </AnimatePresence>

            {mode !== "reset" && (
              <label className="block">
                <span className="text-xs font-medium text-ink-secondary">
                  {mode === "forgot" ? "Email address" : "Email or username"}
                </span>
                <input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="you@email.com"
                  autoComplete="username"
                  type={mode === "forgot" ? "email" : "text"}
                  className="mt-1 w-full rounded-xl bg-subtle px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                />
              </label>
            )}

            {mode !== "forgot" && (
              <label className="block">
                <span className="text-xs font-medium text-ink-secondary">
                  {mode === "reset" ? "New password" : "Password"}
                </span>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === "signup" || mode === "reset"
                        ? "Min 6 characters"
                        : "Enter password"
                    }
                    autoComplete={
                      mode === "signup" || mode === "reset"
                        ? "new-password"
                        : "current-password"
                    }
                    className="w-full rounded-xl bg-subtle py-2.5 pl-3.5 pr-10 text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-2.5 rounded-full p-0.5 text-ink-tertiary hover:text-ink-primary"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>
            )}

            {mode === "signin" && (
              <div className="-mt-1 text-right">
                <button
                  type="button"
                  data-testid="forgot-password-btn"
                  onClick={() => switchMode("forgot")}
                  className="text-xs font-medium text-apple-blue hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {mode === "reset" && (
              <label className="block">
                <span className="text-xs font-medium text-ink-secondary">
                  Confirm new password
                </span>
                <input
                  type={showPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  autoComplete="new-password"
                  className="mt-1 w-full rounded-xl bg-subtle px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-tertiary focus:outline-none focus:ring-2 focus:ring-apple-blue/25"
                />
              </label>
            )}

            {error && (
              <p className="rounded-xl bg-apple-red/[0.08] px-3 py-2 text-xs font-medium text-[#D70015]">
                {error}
              </p>
            )}

            {notice && (
              <p className="rounded-xl bg-apple-green/[0.10] px-3 py-2 text-xs font-medium text-[#248A3D]">
                {notice}
              </p>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={loading}
              className="mt-1 inline-flex w-full items-center justify-center gap-2 rounded-full bg-apple-blue py-3 text-sm font-medium text-white shadow-[0_8px_20px_-6px_rgba(0,113,227,0.45)] hover:bg-apple-blueHover disabled:opacity-60 transition"
            >
              {loading
                ? mode === "forgot"
                  ? "Sending reset link…"
                  : mode === "reset"
                    ? "Updating password…"
                    : "Securing vault…"
                : mode === "signin"
                  ? "Sign In"
                  : mode === "signup"
                    ? "Create Private Vault"
                    : mode === "forgot"
                      ? "Send Reset Link"
                      : "Update Password"}
              <ArrowRight className="h-4 w-4" />
            </motion.button>

            {mode === "forgot" && (
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => switchMode("signin")}
                  className="text-xs font-medium text-ink-secondary hover:text-ink-primary transition"
                >
                  Back to Sign In
                </button>
              </div>
            )}
          </form>

          <div className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-ink-tertiary">
            <Lock className="h-3 w-3" />
            <span>
              {isSupabaseConfigured
                ? "Supabase Cloud Sync · Encrypted & RLS protected"
                : "PBKDF2-SHA256 encrypted · Isolated per-user vault"}
            </span>
          </div>
        </div>

        {/* Instant Demo Access */}
        {mode !== "reset" && (
          <div className="mt-5 text-center">
            <button
              type="button"
              data-testid="demo-guest-btn"
              onClick={() => onAuthenticated(enterDemoSession())}
              className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-medium text-ink-secondary border border-black/[0.06] shadow-[0_1px_4px_rgba(0,0,0,0.03)] hover:bg-subtle hover:text-ink-primary transition"
            >
              <Sparkles className="h-3.5 w-3.5 text-apple-blue" />
              Explore Demo Vault
            </button>
          </div>
        )}
      </motion.div>
    </div>
  );
}
