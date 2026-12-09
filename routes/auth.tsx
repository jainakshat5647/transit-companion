import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { BusFront, Eye, EyeOff, GraduationCap, Landmark, LogOut, MapPinned, ShieldCheck, TrainFront, Wrench } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { actionButton, primaryButton } from "@/components/RouteActions";
import { useTransit } from "@/components/TransitProvider";
import { cn } from "@/lib/utils";
import {
  DEMO_BUILDER,
  DEMO_OTP,
  DEMO_STUDENT,
  emailSession,
  googleSession,
  GUEST_SESSION,
  isValidEmail,
  isValidIndianMobile,
  mobileSession,
  ROLE_LABELS,
} from "@/services/authService";
import type { Session } from "@/types";
import { pageMeta } from "@/utils/seo";

export const Route = createFileRoute("/auth")({
  head: () =>
    pageMeta(
      "Sign In / Switch Role — Public Transport Helper",
      "Demo sign-in for Public Transport Helper, your Smart Multi-City & Worldwide Transit Guide.",
    ),
  component: AuthPage,
});

type SignInRole = "student" | "builder";
type Method = "email" | "mobile";

const field =
  "mt-1.5 block w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const labelText = "text-xs font-semibold uppercase tracking-wide text-muted-foreground";
const errorText = "mt-1.5 text-sm font-semibold text-destructive";

const tab = (active: boolean) =>
  cn(
    "flex-1 rounded-lg px-3 py-2 text-sm font-bold transition-colors",
    active ? "bg-card text-foreground shadow-soft" : "text-muted-foreground hover:text-foreground",
  );

function AuthPage() {
  const { db, session, signIn, signOut } = useTransit();
  const navigate = useNavigate();
  const [role, setRole] = useState<SignInRole>("student");
  const [method, setMethod] = useState<Method>("email");
  const [remember, setRemember] = useState(true);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const [mobile, setMobile] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [mobileError, setMobileError] = useState<string | null>(null);

  const finish = (next: Session, keep: boolean) => {
    signIn(next, keep);
    toast.success(`Signed in as ${next.display_name}`, { description: ROLE_LABELS[next.role] });
    void navigate({ to: next.role === "builder" ? "/admin" : "/" });
  };

  const onEmailSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidEmail(email)) return setEmailError("Enter a valid email address");
    if (password.length < 6) return setEmailError("Password must be at least 6 characters");
    setEmailError(null);
    finish(emailSession(email, role), remember);
    setPassword("");
  };

  const onMobileSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!otpSent) {
      if (!isValidIndianMobile(mobile)) {
        return setMobileError("Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9");
      }
      setMobileError(null);
      setOtpSent(true);
      toast.info(`Demo OTP: ${DEMO_OTP}`, { description: "No SMS is sent in this demo." });
      return;
    }
    if (otp !== DEMO_OTP) return setMobileError(`Incorrect OTP. Use the demo OTP ${DEMO_OTP}.`);
    setMobileError(null);
    finish(mobileSession(mobile, role), remember);
  };

  return (
    <div className="mx-auto grid max-w-7xl gap-0 px-4 py-6 sm:px-6 sm:py-8 lg:grid-cols-2">
      <section className="relative overflow-hidden rounded-t-3xl bg-navy p-6 text-navy-foreground sm:p-10 lg:rounded-l-3xl lg:rounded-tr-none">
        <svg viewBox="0 0 400 200" className="absolute inset-x-0 bottom-0 w-full opacity-30" aria-hidden="true">
          <path d="M-10 170 C 80 120, 140 190, 220 130 S 360 60, 420 90" fill="none" strokeWidth="3" strokeDasharray="2 10" strokeLinecap="round" style={{ stroke: "var(--success)" }} />
          <path d="M-10 120 C 90 160, 170 60, 260 100 S 380 150, 420 40" fill="none" strokeWidth="3" style={{ stroke: "var(--primary)" }} />
          {[
            [60, 142],
            [165, 97],
            [262, 101],
            [352, 107],
          ].map(([cx, cy]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="6" strokeWidth="3" style={{ fill: "var(--navy)", stroke: "var(--navy-foreground)" }} />
          ))}
        </svg>
        <div className="relative">
          <span className="inline-flex items-center gap-2 rounded-full bg-navy-foreground/10 px-3 py-1 text-xs font-bold uppercase tracking-wide">
            <BusFront className="size-4" aria-hidden="true" />
            Public Transport Helper
          </span>
          <h1 className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Navigate any city's public transport, without the guesswork.
          </h1>
          <p className="mt-3 max-w-md text-sm text-navy-muted">
            Smart Multi-City &amp; Worldwide Transit Guide — explore curated city corridors or search any address
            worldwide with instant routes, fares and static reference timings.
          </p>
          <ul className="mt-8 grid gap-3 sm:grid-cols-2">
            {[
              { icon: MapPinned, title: "Multi-city & worldwide", text: "Curated Indian cities + any OpenStreetMap location" },
              { icon: TrainFront, title: `${db.routes.length}+ curated routes`, text: "Bus, Metro, Shared Auto & E-Rickshaw options" },
              { icon: Landmark, title: "Smart route filters", text: "Shortest path, lowest fare & travel time sorting" },
              { icon: ShieldCheck, title: "Honest by design", text: "100% free open data, no fake live GPS tracking" },
            ].map((item) => (
              <li key={item.title} className="rounded-2xl border border-navy-foreground/15 bg-navy-foreground/5 p-4">
                <item.icon className="size-5 text-success" aria-hidden="true" />
                <p className="mt-2 text-sm font-bold">{item.title}</p>
                <p className="text-xs text-navy-muted">{item.text}</p>
              </li>
            ))}
          </ul>
          <p className="mt-8 pb-32 text-xs text-navy-muted">
            You can use every page without signing in. Sign-in here is a demo — no real account is created.
          </p>
        </div>
      </section>

      <section className="rounded-b-3xl border border-border bg-card p-6 shadow-soft sm:p-10 lg:rounded-r-3xl lg:rounded-bl-none lg:border-l-0">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground">Sign in or switch role</h2>
        <p className="mt-1 text-sm text-muted-foreground">Demo sign-in — nothing leaves this browser and passwords are not stored.</p>

        {session.role !== "guest" && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success bg-success-soft p-3">
            <p className="text-sm font-semibold text-success-strong" data-testid="current-session">
              Signed in as {session.display_name} • {ROLE_LABELS[session.role]}
            </p>
            <button
              type="button"
              onClick={() => {
                signOut();
                toast.success("Signed out — continuing as Guest");
              }}
              className={actionButton}
            >
              <LogOut className="size-4" aria-hidden="true" />
              Sign out
            </button>
          </div>
        )}

        <div role="tablist" aria-label="Role" className="mt-5 flex gap-1 rounded-xl bg-muted p-1">
          <button type="button" role="tab" aria-selected={role === "student"} onClick={() => setRole("student")} className={tab(role === "student")}>
            <GraduationCap className="mr-1.5 inline size-4" aria-hidden="true" />
            Student / Commuter
          </button>
          <button type="button" role="tab" aria-selected={role === "builder"} onClick={() => setRole("builder")} className={tab(role === "builder")}>
            <Wrench className="mr-1.5 inline size-4" aria-hidden="true" />
            Builder / Admin
          </button>
        </div>

        <div role="tablist" aria-label="Sign-in method" className="mt-3 flex gap-1 rounded-xl bg-muted p-1">
          <button type="button" role="tab" aria-selected={method === "email"} onClick={() => setMethod("email")} className={tab(method === "email")}>
            Email / Gmail
          </button>
          <button type="button" role="tab" aria-selected={method === "mobile"} onClick={() => setMethod("mobile")} className={tab(method === "mobile")}>
            Mobile No. (+91)
          </button>
        </div>

        {method === "email" ? (
          <form onSubmit={onEmailSubmit} noValidate className="mt-5 space-y-4" aria-label="Email sign in">
            <div>
              <label htmlFor="auth-email" className={labelText}>
                Email
              </label>
              <input id="auth-email" name="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" maxLength={120} className={field} />
            </div>
            <div>
              <label htmlFor="auth-password" className={labelText}>
                Password
              </label>
              <div className="relative">
                <input id="auth-password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" maxLength={128} className={`${field} pr-11`} />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 mt-[3px] grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground hover:bg-accent"
                >
                  {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
            {emailError && (
              <p role="alert" className={errorText}>
                {emailError}
              </p>
            )}
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 rounded accent-primary" />
              Remember me
            </label>
            <button type="submit" className={`${primaryButton} w-full`}>
              Sign in as {ROLE_LABELS[role]}
            </button>
          </form>
        ) : (
          <form onSubmit={onMobileSubmit} noValidate className="mt-5 space-y-4" aria-label="Mobile sign in">
            <div>
              <label htmlFor="auth-mobile" className={labelText}>
                Mobile number
              </label>
              <div className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-2">
                <span className="grid place-items-center rounded-xl border border-input bg-muted px-3 text-sm font-bold text-foreground">+91</span>
                <input
                  id="auth-mobile"
                  name="mobile"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  value={mobile}
                  onChange={(e) => {
                    setMobile(e.target.value.replace(/\D/g, "").slice(0, 10));
                    setOtpSent(false);
                    setOtp("");
                  }}
                  placeholder="10-digit number"
                  className={`${field} mt-0 tabular-nums`}
                />
              </div>
            </div>
            {otpSent && (
              <div>
                <label htmlFor="auth-otp" className={labelText}>
                  6-digit OTP
                </label>
                <input
                  id="auth-otp"
                  name="otp"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  placeholder="Enter OTP"
                  className={`${field} tabular-nums tracking-widest`}
                />
                <p className="mt-2 inline-flex rounded-full bg-pill px-3 py-1 text-xs font-bold text-pill-foreground" data-testid="demo-otp">
                  Demo OTP: {DEMO_OTP}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">Simulated step — no SMS is sent.</p>
              </div>
            )}
            {mobileError && (
              <p role="alert" className={errorText}>
                {mobileError}
              </p>
            )}
            <label className="flex items-center gap-2 text-sm font-medium text-foreground">
              <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-4 rounded accent-primary" />
              Remember me
            </label>
            <button type="submit" className={`${primaryButton} w-full`}>
              {otpSent ? `Verify & sign in as ${ROLE_LABELS[role]}` : "Send OTP"}
            </button>
          </form>
        )}

        <div className="my-5 flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <span className="h-px flex-1 bg-border" />
          or
          <span className="h-px flex-1 bg-border" />
        </div>

        <button
          type="button"
          onClick={() => finish(googleSession(role), true)}
          className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#747775] bg-[#FFFFFF] px-3 py-2.5 text-sm font-medium leading-5 text-[#1F1F1F] hover:bg-[#F2F2F2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:border-[#8E918F] dark:bg-[#131314] dark:text-[#E3E3E3] dark:hover:bg-[#1F1F1F]"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
          </svg>
          Continue with Google
        </button>
        <p className="mt-1.5 text-center text-xs text-muted-foreground">Demo sign-in — no Google account is contacted.</p>

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <button type="button" onClick={() => finish(DEMO_STUDENT, true)} className={actionButton}>
            Demo Student
          </button>
          <button type="button" onClick={() => finish(DEMO_BUILDER, true)} className={actionButton}>
            Demo Builder Admin
          </button>
          <button
            type="button"
            onClick={() => {
              signOut();
              toast.success(`Continuing as ${GUEST_SESSION.display_name}`);
              void navigate({ to: "/" });
            }}
            className={actionButton}
          >
            Continue as Guest
          </button>
        </div>
      </section>
    </div>
  );
}
