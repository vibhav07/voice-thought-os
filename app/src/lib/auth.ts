import { isSupabaseConfigured, supabase } from "./supabase";

export interface StoredUser {
  userId: string;
  username: string;
  displayName: string;
  saltHex: string;
  hashHex: string;
  iterations: number;
  onboarded: boolean;
  createdAt: string;
}

export interface AuthSession {
  userId: string;
  username: string;
  displayName: string;
  isDemo: boolean;
  isCloud?: boolean;
  onboarded: boolean;
}

const USERS_KEY = "thoughtos_users_registry";
const SESSION_KEY = "thoughtos_active_session";
const PBKDF2_ITERATIONS = 120_000;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(Math.floor(hex.length / 2));
  const out = new Uint8Array(buf);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function derivePasswordHash(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations = PBKDF2_ITERATIONS
): Promise<string> {
  const encoder = new TextEncoder();
  const baseKey = await window.crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const derivedBits = await window.crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt,
      iterations,
    },
    baseKey,
    256
  );
  return bytesToHex(new Uint8Array(derivedBits));
}

function readUsers(): StoredUser[] {
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]): void {
  window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function saveSession(session: AuthSession): void {
  window.localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function getActiveSession(): AuthSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AuthSession;
  } catch {
    return null;
  }
}

export async function registerUser(input: {
  name: string;
  username: string;
  password: string;
}): Promise<AuthSession> {
  const displayName = input.name.trim();
  const username = input.username.trim().toLowerCase();
  const password = input.password;

  if (!displayName) throw new Error("Please enter your name.");
  if (!username || username.length < 3) {
    throw new Error("Enter a valid email (min 3 characters).");
  }
  if (!password || password.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }

  // Cloud auth via Supabase when configured
  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: username,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) throw new Error(error.message);
    if (!data.user) {
      throw new Error("Check your email to confirm your account, then sign in.");
    }
    const session: AuthSession = {
      userId: data.user.id,
      username: data.user.email || username,
      displayName,
      isDemo: false,
      isCloud: true,
      onboarded: false,
    };
    saveSession(session);
    return session;
  }

  // Local PBKDF2-SHA256 fallback when Supabase secrets aren't configured yet
  const users = readUsers();
  if (users.some((u) => u.username === username)) {
    throw new Error("An account with this email/username already exists. Sign in instead.");
  }

  const saltBuf = new ArrayBuffer(16);
  const salt = new Uint8Array(saltBuf);
  window.crypto.getRandomValues(salt);
  const hashHex = await derivePasswordHash(password, salt, PBKDF2_ITERATIONS);

  const userId = `u_${Date.now().toString(36)}_${bytesToHex(salt.slice(0, 4))}`;
  const newUser: StoredUser = {
    userId,
    username,
    displayName,
    saltHex: bytesToHex(salt),
    hashHex,
    iterations: PBKDF2_ITERATIONS,
    onboarded: false,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  writeUsers(users);

  const session: AuthSession = {
    userId: newUser.userId,
    username: newUser.username,
    displayName: newUser.displayName,
    isDemo: false,
    isCloud: false,
    onboarded: false,
  };
  saveSession(session);
  return session;
}

export async function loginUser(input: {
  username: string;
  password: string;
}): Promise<AuthSession> {
  const username = input.username.trim().toLowerCase();
  const password = input.password;

  if (!username || !password) {
    throw new Error("Enter your email and password.");
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: username,
      password,
    });
    if (error) throw new Error(error.message);
    if (!data.user) throw new Error("Sign in failed.");

    const { data: prefsRow } = await supabase
      .from("user_preferences")
      .select("onboarded")
      .eq("user_id", data.user.id)
      .maybeSingle();

    const metaName = (data.user.user_metadata as { display_name?: string } | undefined)?.display_name;
    const session: AuthSession = {
      userId: data.user.id,
      username: data.user.email || username,
      displayName: metaName || username.split("@")[0],
      isDemo: false,
      isCloud: true,
      onboarded: Boolean(prefsRow?.onboarded),
    };
    saveSession(session);
    return session;
  }

  const users = readUsers();
  const user = users.find((u) => u.username === username);
  if (!user) {
    throw new Error("Account not found on this device.");
  }

  const salt = hexToBytes(user.saltHex);
  const candidateHash = await derivePasswordHash(password, salt, user.iterations);
  if (candidateHash !== user.hashHex) {
    throw new Error("Incorrect password. Please try again.");
  }

  const session: AuthSession = {
    userId: user.userId,
    username: user.username,
    displayName: user.displayName,
    isDemo: false,
    isCloud: false,
    onboarded: user.onboarded,
  };
  saveSession(session);
  return session;
}

export function enterDemoSession(): AuthSession {
  const session: AuthSession = {
    userId: "demo",
    username: "demo@thoughtos.local",
    displayName: "Demo",
    isDemo: true,
    isCloud: false,
    onboarded: true,
  };
  saveSession(session);
  return session;
}

export function markUserOnboarded(userId: string): AuthSession | null {
  const users = readUsers();
  const idx = users.findIndex((u) => u.userId === userId);
  if (idx !== -1) {
    users[idx] = { ...users[idx], onboarded: true };
    writeUsers(users);
  }
  const current = getActiveSession();
  if (current && current.userId === userId) {
    const updated: AuthSession = { ...current, onboarded: true };
    saveSession(updated);
    return updated;
  }
  return current;
}

export function logoutSession(): void {
  if (isSupabaseConfigured && supabase) {
    void supabase.auth.signOut().catch(() => undefined);
  }
  window.localStorage.removeItem(SESSION_KEY);
}

export async function requestPasswordReset(email: string): Promise<string> {
  const cleanEmail = email.trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    throw new Error("Please enter a valid email address.");
  }
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Password reset emails require Supabase Cloud Sync.");
  }
  const redirectTo = `${window.location.origin}${window.location.pathname}`;
  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo,
  });
  if (error) throw new Error(error.message);
  return "Reset link sent! Check your inbox (and spam folder).";
}

export async function updateUserPassword(
  newPassword: string
): Promise<AuthSession | null> {
  if (!newPassword || newPassword.length < 6) {
    throw new Error("Password must be at least 6 characters.");
  }
  if (!isSupabaseConfigured || !supabase) {
    throw new Error("Cloud sync is not configured.");
  }
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });
  if (error) throw new Error(error.message);

  // Clean recovery tokens out of the URL hash
  window.history.replaceState(null, "", window.location.pathname);

  if (!data.user) return null;

  const { data: prefsRow } = await supabase
    .from("user_preferences")
    .select("onboarded")
    .eq("user_id", data.user.id)
    .maybeSingle();

  const metaName = (
    data.user.user_metadata as { display_name?: string } | undefined
  )?.display_name;
  const email = data.user.email || "";
  const session: AuthSession = {
    userId: data.user.id,
    username: email,
    displayName: metaName || email.split("@")[0] || "User",
    isDemo: false,
    isCloud: true,
    onboarded: Boolean(prefsRow?.onboarded),
  };
  saveSession(session);
  return session;
}
