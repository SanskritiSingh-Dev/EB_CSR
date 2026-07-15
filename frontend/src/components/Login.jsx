/**
 * Login.jsx – EchoBrains Portal · Login screen (SCREEN A)
 *
 * Fields: Email + Exam Code + College Name (typed text input)
 * Backend validates that typed college name matches the exam code's college
 * On success: shows "Welcome, [Name]" then navigates to rules page
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import { stateToCode } from "../utils/stateCodes";

/* ── Icons ───────────────────────────────────────────────────────────── */
function IconMail() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  );
}

function IconKey() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
    </svg>
  );
}

function IconBuilding() {
  return (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  );
}

function IconEye({ open }) {
  return open ? (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  ) : (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
    </svg>
  );
}

/* ── Async College Name Autocomplete ─────────────────────────────────── */
function useColleges() {
  const [colleges, setColleges] = useState([]);
  useEffect(() => {
    fetch('http://localhost:5000/api/admin/colleges/public')
      .then(r => r.json())
      .then(data => setColleges(Array.isArray(data?.colleges) ? data.colleges : []))
      .catch(() => setColleges([]));
  }, []);
  return colleges;
}

function CollegeAutocomplete({ colleges, value, onChange, onSelect, error, disabled }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(value || "");
  const wrapRef = useRef(null);

  useEffect(() => { setQuery(value || ""); }, [value]);

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return colleges
      .filter(c => c.name.toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, colleges]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  return (
    <div className="relative" ref={wrapRef}>
      <Field label="College Name" icon={<IconBuilding />} error={error}>
        <input type="text" value={query}
          disabled={disabled}
          autoComplete="off"
          placeholder="Start typing your college name…"
          onChange={e => { setQuery(e.target.value); setOpen(true); onChange(e.target.value); }}
          onFocus={() => query.trim() && setOpen(true)}
          className="eb-input pl-10" />
      </Field>

      {open && suggestions.length > 0 && (
        <ul className="absolute z-50 mt-1 w-full max-h-60 overflow-y-auto rounded-xl border shadow-2xl"
          style={{ background: "#0F172A", borderColor: "rgba(249,115,22,0.3)" }}>
          {suggestions.map(c => (
            <li key={c._id}>
              <button type="button"
                onMouseDown={(e) => { e.preventDefault(); onSelect(c); setOpen(false); setQuery(c.name); }}
                className="w-full text-left px-4 py-2.5 text-sm text-slate-200 hover:bg-slate-800 flex items-center justify-between gap-3 transition-colors">
                <span className="truncate">{c.name}</span>
                <span className="text-[10px] text-slate-500 flex-shrink-0">{c.location}, {stateToCode(c.state)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ── Field wrapper ───────────────────────────────────────────────────── */
function Field({ label, icon, error, children }) {
  return (
    <div>
      <label className="eb-label">{label}</label>
      <div className="relative flex items-center">
        <span className="absolute left-3.5 pointer-events-none" style={{ color: "#475569" }}>
          {icon}
        </span>
        {children}
      </div>
      {error && (
        <p className="eb-error">
          <svg className="w-3 h-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd"
              d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
              clipRule="evenodd" />
          </svg>
          {error}
        </p>
      )}
    </div>
  );
}

/* ── Welcome screen shown briefly after successful login ─────────────── */
function WelcomeScreen({ name }) {
  return (
    <div className="eb-card text-center py-8 space-y-4">
      <div className="flex items-center justify-center w-16 h-16 rounded-full mx-auto"
        style={{ background: "rgba(6,182,212,0.10)", border: "2px solid rgba(6,182,212,0.35)" }}>
        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="#06B6D4" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <div>
        <h2 className="text-2xl font-bold text-white">Welcome, {name} 👋</h2>
        <p className="text-sm mt-2" style={{ color: "#64748B" }}>
          Verified successfully. Loading your exam rules…
        </p>
      </div>
      <div className="flex items-center justify-center gap-2 pt-2">
        <span className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce" style={{ animationDelay: "0ms" }} />
        <span className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce" style={{ animationDelay: "150ms" }} />
        <span className="w-2 h-2 rounded-full bg-cyan-500 animate-bounce" style={{ animationDelay: "300ms" }} />
      </div>
    </div>
  );
}

/* ── Main Component ──────────────────────────────────────────────────── */
export default function Login({ onSwitch }) {
  const navigate = useNavigate();
  const [form, setForm]         = useState({ email: "", examCode: "", collegeName: "" });
  const [errors, setErrors]     = useState({});
  const [apiError, setApiError] = useState("");
  const [loading, setLoading]   = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [welcomeName, setWelcomeName] = useState(""); // triggers welcome screen
  
  const colleges = useColleges();

  const set = (key, val) => {
    setForm(f => ({ ...f, [key]: val }));
    setErrors(e => ({ ...e, [key]: "" }));
    setApiError("");
  };

  /* ── Validation ────────────────────────────────────────────────────── */
  const validate = () => {
    const e = {};
    if (!form.email.trim())
      e.email = "Email is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Enter a valid email address.";
    if (!form.examCode.trim())
      e.examCode = "Exam code is required.";
    else if (form.examCode.trim().length !== 7)
      e.examCode = "Exam code must be exactly 7 characters.";
    if (!form.collegeName.trim())
      e.collegeName = "College name is required.";
    return e;
  };

  /* ── Submit ────────────────────────────────────────────────────────── */
  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    setApiError("");
    try {
      const res = await api.post("/student/auth/login", {
        email:       form.email.trim(),
        examCode:    form.examCode.trim().toUpperCase(),
        collegeName: form.collegeName.trim()
      });

      localStorage.setItem("studentToken", res.data.token);

      // Show welcome screen briefly then navigate
      const name = res.data.student?.fullName || "Student";
      setWelcomeName(name);

      setTimeout(() => {
        const state = res.data.student?.examState;
        if (state?.isStarted && !state?.isSubmitted) {
          navigate("/student/exam");
        } else {
          navigate("/student/rules");
        }
      }, 1800);

    } catch (err) {
      if (err.response?.data?.isSubmitted) {
        navigate("/student/result");
      } else {
        setApiError(err.response?.data?.message || "Invalid credentials or exam code.");
      }
    } finally {
      setLoading(false);
    }
  };

  /* ── Welcome screen ────────────────────────────────────────────────── */
  if (welcomeName) return <WelcomeScreen name={welcomeName} />;

  /* ── Login form ────────────────────────────────────────────────────── */
  return (
    <div className="eb-card">
      {/* Header */}
      <div className="mb-7">
        <h2 className="text-xl font-semibold text-white">Student Login</h2>
        <p className="text-sm mt-1" style={{ color: "#64748B" }}>
          Enter your email, exam code, and type your college name exactly as registered.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">

        {/* Email */}
        <Field label="Email Address" icon={<IconMail />} error={errors.email}>
          <input
            type="email"
            value={form.email}
            onChange={e => set("email", e.target.value)}
            placeholder="you@university.edu"
            className="eb-input pl-10"
            disabled={loading}
            autoComplete="email"
          />
        </Field>

        {/* Exam Code */}
        <Field label="Exam Code" icon={<IconKey />} error={errors.examCode}>
          <input
            type={showCode ? "text" : "password"}
            value={form.examCode}
            onChange={e => set("examCode", e.target.value.toUpperCase())}
            placeholder="7-character code (e.g. AB3X9KZ)"
            maxLength={7}
            className="eb-input pl-10 pr-11 font-mono tracking-widest"
            disabled={loading}
            autoComplete="off"
          />
          <button
            type="button"
            onClick={() => setShowCode(v => !v)}
            tabIndex={-1}
            className="absolute right-3 transition-colors duration-150"
            style={{ color: showCode ? "#06B6D4" : "#475569" }}
            aria-label={showCode ? "Hide code" : "Show code"}>
            <IconEye open={showCode} />
          </button>
        </Field>

        {/* College Name - Autocomplete Input */}
        <CollegeAutocomplete
          colleges={colleges}
          value={form.collegeName}
          onChange={(val) => set("collegeName", val)}
          onSelect={(college) => set("collegeName", college.name)}
          error={errors.collegeName}
          disabled={loading}
        />

        {/* API error */}
        {apiError && (
          <div className="flex items-start gap-2 rounded-xl px-4 py-3 text-sm"
            style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.25)", color: "#FCA5A5" }}>
            <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
                clipRule="evenodd" />
            </svg>
            {apiError}
          </div>
        )}

        {/* Urgent exam-timer notice */}
        <div className="rounded-xl px-4 py-3 text-center text-sm font-semibold"
          style={{ background: "rgba(248,113,113,0.10)", border: "1px solid rgba(248,113,113,0.30)", color: "#FCA5A5" }}>
          ⚠️ Once you log in, the exam timer will start, so be quick.
        </div>

        {/* Submit */}
        <button type="submit" className="eb-btn mt-2" disabled={loading}>
          {loading ? (
            <><span className="spinner" />Verifying…</>
          ) : (
            <>
              Sign In
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </>
          )}
        </button>
      </form>

      {/* Switch to register - Action Orange styling */}
      <p className="text-center text-sm mt-6" style={{ color: "#94A3B8" }}>
        New Student?{" "}
        <span 
          onClick={onSwitch} 
          role="button" 
          tabIndex={0}
          onKeyDown={e => e.key === "Enter" && onSwitch()}
          className="font-semibold cursor-pointer transition-colors hover:brightness-110"
          style={{ color: "#F97316" }}>
          Click Here to Register First
        </span>
      </p>
    </div>
  );
}
