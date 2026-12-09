import type { Role, Session } from "@/types";

/**
 * Demo sign-in only: there is no server account and passwords are never stored.
 * Swap these functions for Supabase Auth calls to make sign-in real.
 */

export const DEMO_OTP = "123456";
const SESSION_KEY = "pth.session.v1";

export const GUEST_SESSION: Session = {
  user_id: "guest",
  display_name: "Guest",
  role: "guest",
  method: "guest",
};

export const DEMO_STUDENT: Session = {
  user_id: "demo-student",
  display_name: "Demo Student",
  role: "student",
  method: "demo",
};

export const DEMO_BUILDER: Session = {
  user_id: "demo-builder",
  display_name: "Demo Builder Admin",
  role: "builder",
  method: "demo",
};

export const ROLE_LABELS: Record<Role, string> = {
  guest: "Guest",
  student: "Student / Commuter",
  builder: "Builder / Admin",
};

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** 10-digit Indian mobile number starting 6–9. */
export function isValidIndianMobile(value: string): boolean {
  return /^[6-9]\d{9}$/.test(value);
}

export function emailSession(email: string, role: Exclude<Role, "guest">): Session {
  const address = email.trim().toLowerCase();
  return {
    user_id: `email:${address}`,
    display_name: address.split("@")[0] ?? address,
    role,
    method: "email",
  };
}

export function mobileSession(mobile: string, role: Exclude<Role, "guest">): Session {
  return {
    user_id: `mobile:+91${mobile}`,
    display_name: `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}`,
    role,
    method: "mobile",
  };
}

export function googleSession(role: Exclude<Role, "guest">): Session {
  return {
    user_id: "google:demo.commuter@gmail.com",
    display_name: "Demo Google User",
    role,
    method: "google",
  };
}

function isSession(value: unknown): value is Session {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v["user_id"] === "string" &&
    typeof v["display_name"] === "string" &&
    (v["role"] === "guest" || v["role"] === "student" || v["role"] === "builder")
  );
}

export function loadSession(): Session {
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = storage.getItem(SESSION_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isSession(parsed)) return parsed;
      }
    } catch {
      // ignore unreadable storage
    }
  }
  return GUEST_SESSION;
}

/** "Remember me" keeps the session across browser restarts; otherwise it ends with the tab. */
export function saveSession(session: Session, remember: boolean) {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.sessionStorage.removeItem(SESSION_KEY);
    if (session.role !== "guest") {
      (remember ? window.localStorage : window.sessionStorage).setItem(
        SESSION_KEY,
        JSON.stringify(session),
      );
    }
  } catch {
    // ignore blocked storage
  }
}
