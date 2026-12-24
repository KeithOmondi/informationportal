import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  UserCircle,
  ArrowRight,
  Scale,
  Mail,
  KeyRound,
  Loader2,
} from "lucide-react";

import type { RootState } from "../../store/store";
import { useAppDispatch, useAppSelector } from "../../store/hooks";
import { initPushSubscription } from "../../store/slices/notificationSlice";
import { clearError, drStart, drVerify, loginUser, type DrStartError } from "../../store/slices/adminAuthSlice";

// The portal's look: deep green and gold, serif headings
const GREEN = "#1B3A2A";
const GOLD = "#C9A24A";

const Login: React.FC = () => {
  const [loginMode, setLoginMode] = useState<"pj" | "dr">("pj");
  const [pj, setPj] = useState("");
  // Deputy registrars: PJ number first, then the emailed code
  const [drStep, setDrStep] = useState<"pj" | "code">("pj");
  const [busy, setBusy] = useState(false);
  const [code, setCode] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [trust, setTrust] = useState(false);
  const [resendIn, setResendIn] = useState(0);

  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const { user, loading, isInitialized, requiresPasswordChange } =
    useAppSelector((state: RootState) => state.auth);

  /* =====================================================
      1. NAVIGATION GUARD & ROLE REDIRECTION
  ===================================================== */
  useEffect(() => {
    if (!isInitialized) return;

    if (requiresPasswordChange) {
      navigate("/setup-password", { replace: true });
      return;
    }

    if (user) {
      const routes: Record<string, string> = {
        admin: "/admin/dashboard",
        judge: "/judge/dashboard",
        dr: "/dr/dashboard",
      };

      // A link that sent them to the login page (such as the one in the movers email) brings them back to that page
      const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
      const wanted = from?.pathname && from.pathname.startsWith(`/${user.role}/`) ? `${from.pathname}${from.search ?? ""}` : null;
      const targetPath = wanted || routes[user.role] || "/unauthorized";

      if (window.location.pathname !== targetPath) {
        navigate(targetPath, { replace: true });
      }
    }
  }, [user, isInitialized, requiresPasswordChange, navigate, location.state]);

  // Count down to when a new code may be asked for
  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  /* ===========================
      2. MODE SWITCHING LOGIC
  =========================== */
  const toggleMode = (mode: "pj" | "dr") => {
    setLoginMode(mode);
    setPj("");
    setDrStep("pj");
    setCode("");
    setMaskedEmail("");
    dispatch(clearError());
  };

  /* ===========================
      3. LOGIN HANDLER
  =========================== */
  const messageOf = (err: unknown, fallback: string) => {
    if (typeof err === "string") return err;
    if (err && typeof err === "object" && "message" in err) return String((err as { message: unknown }).message);
    return fallback;
  };

  /** Judges: PJ number only */
  const handleJudgeLogin = async () => {
    const toastId = "auth-action";
    toast.loading("Signing in…", { id: toastId });
    try {
      const result = await dispatch(loginUser({ pj: pj.trim() })).unwrap();
      toast.success("Welcome, " + (result.user?.name || "Officer"), { id: toastId });
      dispatch(initPushSubscription());
    } catch (err) {
      toast.error(messageOf(err, "Sign-in failed"), { id: toastId });
    }
  };

  /** Deputy registrars, step 1: the PJ number. A trusted device signs straight in; otherwise a code is emailed. */
  const sendDrCode = async () => {
    const toastId = "auth-action";
    setBusy(true);
    try {
      const result = await dispatch(drStart(pj.trim())).unwrap();
      if (result.user) {
        toast.success("Welcome, " + result.user.name, { id: toastId });
        dispatch(initPushSubscription());
        return;
      }
      setMaskedEmail(result.maskedEmail ?? "");
      setCode("");
      setDrStep("code");
      setResendIn(60);
      toast.success(`Code sent to ${result.maskedEmail ?? "your email"}`, { id: toastId });
    } catch (err) {
      const e = err as DrStartError;
      // A code was sent a moment ago: go on to typing it
      if (e?.codeSent) {
        setMaskedEmail(e.maskedEmail ?? "");
        setDrStep("code");
        setResendIn(60);
      }
      toast.error(messageOf(err, "Could not send a code"), { id: toastId });
    } finally {
      setBusy(false);
    }
  };

  /** Deputy registrars, step 2: the code from the email */
  const checkDrCode = async () => {
    const toastId = "auth-action";
    setBusy(true);
    try {
      const result = await dispatch(drVerify({ pj: pj.trim(), code: code.trim(), trust })).unwrap();
      toast.success("Welcome, " + (result.user?.name || "Deputy Registrar"), { id: toastId });
      dispatch(initPushSubscription());
    } catch (err) {
      toast.error(messageOf(err, "That code did not work"), { id: toastId });
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(clearError());
    if (loginMode === "pj") return handleJudgeLogin();
    return drStep === "pj" ? sendDrCode() : checkDrCode();
  };

  /* ===========================
      4. INITIALIZING STATE
  =========================== */
  if (!isInitialized) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin mb-4" style={{ color: GREEN }} size={40} />
        <p className="text-[10px] font-black uppercase tracking-widest text-slate-400">
          Securing Connection to Registry...
        </p>
      </div>
    );
  }

  const inputCls =
    "w-full rounded-xl border border-transparent bg-[#e9eefb] py-4 pl-12 pr-4 text-sm font-medium text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#C9A24A] focus:bg-white focus:ring-4 focus:ring-[#C9A24A]/15";

  return (
    <div className="flex min-h-screen bg-white">
      {/* ── Brand panel ───────────────────────────────────────────────────── */}
      <div
        className="relative hidden items-center justify-center overflow-hidden p-12 lg:flex lg:w-1/2"
        style={{ background: `linear-gradient(135deg, #0f2a1c 0%, ${GREEN} 55%, #234a35 100%)` }}
      >
        {/* faint cross pattern */}
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)",
            backgroundSize: "44px 44px",
          }}
        />
        <Scale
          className="pointer-events-none absolute -bottom-20 -left-16 -rotate-12 text-white/[0.04]"
          size={380}
          aria-hidden="true"
        />

        <div className="relative z-10 max-w-md space-y-8 text-center">
          <div className="inline-block rounded-md bg-white p-3 shadow-2xl">
            <img src="/JOB_LOGO.jpg" alt="Republic of Kenya, the Judiciary" className="h-28 w-auto" />
          </div>

          <div className="space-y-4">
            <h1 className="font-serif text-5xl font-bold uppercase leading-tight tracking-tight text-white">
              High Court Information <span style={{ color: GOLD }}>Portal</span>
            </h1>
            <div className="flex items-center justify-center gap-3">
              <span className="h-px w-14 bg-white/25" />
              <span className="h-2 w-2 rotate-45" style={{ background: GOLD }} />
              <span className="h-px w-14 bg-white/25" />
            </div>
            <p className="font-serif text-sm font-semibold uppercase tracking-[0.35em]" style={{ color: GOLD }}>
              Office of the Registrar
            </p>
            <p className="font-serif text-sm font-semibold uppercase tracking-[0.35em] text-white/90">
              High Court of Kenya
            </p>
          </div>
        </div>

        <div className="absolute bottom-8 left-12 right-12 flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.3em] text-white/40">
          <span>© 2026 Republic of Kenya</span>
          <span className="hidden xl:inline">Justice | Efficiency | Integrity</span>
        </div>
      </div>

      {/* ── Sign-in panel ─────────────────────────────────────────────────── */}
      <div className="flex w-full items-center justify-center bg-slate-50 p-6 sm:p-10 lg:w-1/2 lg:bg-white lg:p-16">
        <div className="w-full max-w-md">
          {/* compact brand on small screens */}
          <div className="mb-8 flex items-center justify-center gap-3 lg:hidden">
            <div className="rounded bg-white p-1.5 shadow">
              <img src="/JOB_LOGO.jpg" alt="" className="h-10 w-auto" />
            </div>
            <div className="text-left">
              <p className="font-serif text-lg font-bold leading-tight" style={{ color: GREEN }}>Information Portal</p>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: GOLD }}>Office of the Registrar</p>
            </div>
          </div>

          <div className="mb-8 text-center">
            <h2 className="font-serif text-4xl font-bold" style={{ color: GREEN }}>
              {loginMode === "pj" ? (
                <>Judges <span style={{ color: GOLD }}>Login</span></>
              ) : (
                <>Registrar <span style={{ color: GOLD }}>Login</span></>
              )}
            </h2>
            <p className="mt-3 text-sm font-medium text-slate-500">
              {loginMode === "pj"
                ? "Enter your PJ number to sign in."
                : drStep === "pj"
                  ? "Enter your PJ number. We will email you a sign-in code."
                  : `Enter the 6-digit code we sent to ${maskedEmail || "your email"}.`}
            </p>
          </div>

          {/* who is signing in */}
          <nav className="mb-8 flex rounded-xl bg-slate-100 p-1" role="tablist">
            {([
              { key: "pj", label: "Judge", icon: Scale },
              { key: "dr", label: "Deputy Registrar", icon: Mail },
            ] as const).map((t) => (
              <button
                key={t.key}
                role="tab"
                aria-selected={loginMode === t.key}
                type="button"
                onClick={() => toggleMode(t.key)}
                className={`flex flex-1 items-center justify-center gap-2 rounded-lg py-2.5 text-[10px] font-black uppercase tracking-wider transition-all ${
                  loginMode === t.key ? "bg-white shadow-sm" : "text-slate-400 hover:text-slate-600"
                }`}
                style={loginMode === t.key ? { color: GREEN } : undefined}
              >
                <t.icon size={14} /> {t.label}
              </button>
            ))}
          </nav>

          <form onSubmit={handleLogin} className="space-y-6">
            {loginMode === "pj" ? (
              <div>
                <label className="ml-1 text-[11px] font-black uppercase tracking-widest text-slate-500">PJ Number</label>
                <div className="relative mt-2">
                  <UserCircle className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                  <input
                    type="text"
                    autoComplete="username"
                    value={pj}
                    onChange={(e) => setPj(e.target.value)}
                    className={inputCls}
                    placeholder="12345"
                    required
                  />
                </div>
              </div>
            ) : drStep === "pj" ? (
              <div>
                <label htmlFor="dr-pj" className="ml-1 text-[11px] font-black uppercase tracking-widest text-slate-500">PJ Number</label>
                <div className="relative mt-2">
                  <UserCircle className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                  <input
                    id="dr-pj"
                    type="text"
                    autoComplete="username"
                    value={pj}
                    onChange={(e) => setPj(e.target.value)}
                    className={inputCls}
                    placeholder="12345"
                    required
                  />
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="dr-code" className="ml-1 text-[11px] font-black uppercase tracking-widest text-slate-500">Sign-in code</label>
                  <div className="relative mt-2">
                    <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input
                      id="dr-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className={`${inputCls} tracking-[0.5em]`}
                      placeholder="••••••"
                      autoFocus
                      required
                    />
                  </div>
                  <p className="ml-1 mt-2 text-xs text-slate-500">
                    Sent to <span className="font-semibold text-slate-700">{maskedEmail || "your email"}</span> for PJ {pj.trim()}. It expires in 10 minutes.
                  </p>
                </div>

                <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-600">
                  <input type="checkbox" checked={trust} onChange={(e) => setTrust(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#1B3A2A]" />
                  <span>
                    <span className="font-semibold text-slate-800">Trust this device for 30 days</span>
                    <span className="block text-xs text-slate-500">Next time, your PJ number alone signs you in here. Leave this off on a shared computer.</span>
                  </span>
                </label>

                <div className="flex items-center justify-between px-1 text-xs">
                  <button
                    type="button"
                    onClick={() => { setDrStep("pj"); setCode(""); dispatch(clearError()); }}
                    className="font-semibold text-slate-500 hover:text-slate-700 hover:underline"
                  >
                    Use a different PJ number
                  </button>
                  <button
                    type="button"
                    disabled={resendIn > 0 || loading || busy}
                    onClick={() => void sendDrCode()}
                    className="font-semibold hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline"
                    style={resendIn > 0 ? undefined : { color: GOLD }}
                  >
                    {resendIn > 0 ? `Send a new code in ${resendIn}s` : "Send a new code"}
                  </button>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading || busy}
              className="mt-2 flex w-full items-center justify-center gap-3 rounded-xl py-4 text-xs font-black uppercase tracking-[0.2em] text-white shadow-xl transition-all hover:brightness-110 active:scale-[0.98] disabled:opacity-60"
              style={{ background: GREEN, boxShadow: "0 12px 28px -10px rgba(27,58,42,0.55)" }}
            >
              {loading || busy ? (
                <>
                  <Loader2 size={18} className="animate-spin" /> Please wait
                </>
              ) : (
                <>
                  {loginMode === "dr" && drStep === "pj" ? "Email me a code" : "Sign in"} <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <div className="mt-10 flex flex-col items-center gap-4">
            <div className="flex items-center gap-2 rounded-full bg-slate-100 px-4 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: GOLD }} />
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">End-to-end encrypted</span>
            </div>
            <div className="flex gap-1.5">
              <span className="h-1 w-8 rounded-full bg-slate-200" />
              <span className="h-1 w-8 rounded-full" style={{ background: GOLD }} />
              <span className="h-1 w-8 rounded-full bg-slate-200" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
