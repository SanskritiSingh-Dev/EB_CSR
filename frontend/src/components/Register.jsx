/**
 * Register.jsx – EchoBrains Portal · Registration (SCREEN B)
 *
 * Field order:
 *  1.  Full Name *
 *  2.  Email ID *
 *  3.  Phone Number *
 *  4.  College Name *
 *  5.  College Location *
 *  6.  Date of Birth *
 *  7.  Domain / Branch * (dropdown: CSE & CSE Allied, ECE, ISE, AI/ML, EEE)
 *  8.  Highest Qualification * (dropdown: B.E/B.Tech, M.E/M.Tech, MCA)
 *  9.  Overall Aggregate % *
 *  10. Year of Passing * (dropdown: 2025, 2026, 2027)
 *  11. Course * (dropdown: Python Data Science, Java FullStack, Embedded C)
 *
 * Critical: EXAM CODE FIELD REMOVED - students register without exam code
 * On success: redirect to login screen with success toast
 *
 * Props:
 *   onSwitch() – called when user clicks "Login here"
 */

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";
import { stateToCode } from "../utils/stateCodes";

/* ──────────────────────────────────────────────────────────────────────────
   STATIC OPTION DATA
────────────────────────────────────────────────────────────────────────── */
const DOMAINS = [
  "CSE & CSE Allied Branches",
  "ECE",
  "ISE",
  "AI/ML",
  "EEE",
];

const QUALIFICATIONS = ["B.E/B.Tech", "M.E/M.Tech", "MCA"];

const YEARS = ["2025", "2026", "2027"];

// COURSES are fetched live from API (active only) — see useCourses() hook below

/* ──────────────────────────────────────────────────────────────────────────
   SVG ICONS
────────────────────────────────────────────────────────────────────────── */
const Ic = {
  User: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
    </svg>
  ),
  Mail: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
    </svg>
  ),
  Phone: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"/>
    </svg>
  ),
  Building: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
    </svg>
  ),
  Branch: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z"/>
    </svg>
  ),
  Graduate: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0112 20.055a11.952 11.952 0 01-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm0 7v-7"/>
    </svg>
  ),
  Percent: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M9 14l6-6m-5-1h.01M14 15h.01M7 7a2 2 0 110 4 2 2 0 010-4zm10 6a2 2 0 110 4 2 2 0 010-4z"/>
    </svg>
  ),
  Calendar: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
    </svg>
  ),
  Book: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"/>
    </svg>
  ),
  Lock: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
    </svg>
  ),
  EyeOpen: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>
    </svg>
  ),
  EyeOff: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round"
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>
    </svg>
  ),
  Chevron: () => (
    <svg className="w-4 h-4 pointer-events-none" fill="none" viewBox="0 0 24 24"
      stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7"/>
    </svg>
  ),
  Arrow: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6"/>
    </svg>
  ),
  Warn: () => (
    <svg className="w-3 h-3 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd"
        d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
        clipRule="evenodd"/>
    </svg>
  ),
};

/* ──────────────────────────────────────────────────────────────────────────
   BADGE / CHIP CONFIG
────────────────────────────────────────────────────────────────────────── */
const DOMAIN_META = {
  "CSE & CSE Allied Branches": { emoji: "💻", colour: "#818CF8", bg: "rgba(129,140,248,0.10)", border: "rgba(129,140,248,0.25)" },
  "ECE":                        { emoji: "📡", colour: "#34D399", bg: "rgba(52,211,153,0.10)",  border: "rgba(52,211,153,0.25)"  },
  "ISE":                        { emoji: "🔒", colour: "#FB923C", bg: "rgba(251,146,60,0.10)",  border: "rgba(251,146,60,0.25)"  },
  "AI/ML":                      { emoji: "🤖", colour: "#06B6D4", bg: "rgba(6,182,212,0.10)",   border: "rgba(6,182,212,0.25)"   },
  "EEE":                        { emoji: "⚡", colour: "#FBBF24", bg: "rgba(251,191,36,0.10)",  border: "rgba(251,191,36,0.25)"  },
};

const COURSE_META = {
  "Python Data Science": { emoji: "🐍", colour: "#34D399", bg: "rgba(52,211,153,0.10)",  border: "rgba(52,211,153,0.25)"  },
  "Java FullStack":      { emoji: "☕", colour: "#F97316", bg: "rgba(249,115,22,0.10)",  border: "rgba(249,115,22,0.25)"  },
  "Embedded C":          { emoji: "⚙️",  colour: "#06B6D4", bg: "rgba(6,182,212,0.10)",   border: "rgba(6,182,212,0.25)"   },
};

/* Fetch active courses from the public backend endpoint (no auth required) */
function useCourses() {
  const [courses, setCourses] = useState([]);
  useEffect(() => {
    // Use plain fetch to avoid the api.js interceptor adding admin headers
    fetch('http://localhost:5000/api/admin/courses/public?isActive=true')
      .then(r => r.json())
      .then(data => setCourses(Array.isArray(data) ? data.filter(c => c.isActive) : []))
      .catch(() => setCourses([]));
  }, []);
  return courses;
}

/* Fetch active colleges from the public backend endpoint (no auth required).
   Used for the College Name autocomplete + District/State dropdowns. */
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
/* ──────────────────────────────────────────────────────────────────────────
   REUSABLE UI PIECES
────────────────────────────────────────────────────────────────────────── */

/** Thin section divider with centred label */
function Section({ children }) {
  return (
    <div className="flex items-center gap-2 pt-1 pb-0.5">
      <div className="h-px flex-1" style={{ background: "rgba(6,182,212,0.13)" }} />
      <span className="text-[10px] font-semibold tracking-[0.12em] uppercase"
        style={{ color: "#475569" }}>
        {children}
      </span>
      <div className="h-px flex-1" style={{ background: "rgba(6,182,212,0.13)" }} />
    </div>
  );
}

/** Wraps a label + input slot + optional error */
function Field({ label, icon, error, children }) {
  return (
    <div>
      <label className="eb-label">
        {label} <span style={{ color: "#06B6D4" }}>*</span>
      </label>
      <div className="relative flex items-center">
        <span className="absolute left-3.5 pointer-events-none" style={{ color: "#475569" }}>
          {icon}
        </span>
        {children}
      </div>
      {error && (
        <p className="eb-error">
          <Ic.Warn /> {error}
        </p>
      )}
    </div>
  );
}

/** Dropdown field with icon + chevron */
function DropField({ label, icon, error, value, onChange, disabled, placeholder, options }) {
  return (
    <Field label={label} icon={icon} error={error}>
      <select value={value} onChange={onChange} disabled={disabled}
        className="eb-input pl-10 pr-9 appearance-none cursor-pointer">
        <option value="" disabled>{placeholder}</option>
        {options.map(o => <option key={o} value={o}>{o}</option>)}
      </select>
      <span className="absolute right-3 pointer-events-none" style={{ color: "#475569" }}>
        <Ic.Chevron />
      </span>
    </Field>
  );
}

/** Coloured hint chip shown when a dropdown has a value */
function Chip({ meta }) {
  if (!meta) return null;
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium -mt-1"
      style={{ background: meta.bg, border: `1px solid ${meta.border}`, color: meta.colour }}>
      <span>{meta.emoji}</span>
      <span>{meta.label || ""}</span>
    </div>
  );
}

/** Generic API error banner */
function ApiError({ msg }) {
  if (!msg) return null;
  return (
    <div className="flex items-start gap-2 rounded-xl px-4 py-3 text-sm"
      style={{ background: "rgba(248,113,113,0.10)", border: "1px solid rgba(248,113,113,0.25)", color: "#FCA5A5" }}>
      <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
        <path fillRule="evenodd"
          d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z"
          clipRule="evenodd"/>
      </svg>
      {msg}
    </div>
  );
}

/* ── Async College Name Autocomplete ─────────────────────────────────── */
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
      <Field label="College Name" icon={<Ic.Building />} error={error}>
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

/* ──────────────────────────────────────────────────────────────────────────
   MAIN COMPONENT
 ────────────────────────────────────────────────────────────────────────── */
export default function Register({ onSwitch }) {
  const navigate = useNavigate();
  const activeCourses = useCourses(); // live active courses from API
  const colleges      = useColleges(); // live colleges from public API (autocomplete + district/state)
  const [form, setForm] = useState({
    name: "", email: "", phone: "", collegeName: "",
    district: "", state: "", dateOfBirth: "",
    domain: "", qualification: "", aggregate: "",
    yearOfPassing: "", course: "",
    selectedInCampusDrive: "",
  });
  const [selectedCollege, setSelectedCollege] = useState(null); // verified college from autocomplete
  const [errors,   setErrors]   = useState({});
  const [apiError, setApiError] = useState("");
  const [loading,  setLoading]  = useState(false);
  const [showIncompleteModal, setShowIncompleteModal] = useState(false);
  const [showMismatchModal, setShowMismatchModal] = useState(false);

  /* when a verified college is chosen via autocomplete, lock district + state */
  const handleCollegeSelect = (college) => {
    setSelectedCollege(college);
    set('collegeName', college.name);
    set('district', college.location);
    set('state', college.state);
  };

  /* manual typing — auto-lock onto a verified college when the exact name matches */
  const handleCollegeText = (val) => {
    set('collegeName', val);
    const match = colleges.find(c => c.name.toLowerCase() === val.trim().toLowerCase());
    if (match) {
      setSelectedCollege(match);
      set('district', match.location);
      set('state', match.state);
    } else {
      setSelectedCollege(null);
    }
  };

  /* update a single field and clear its error */
  const set = (key, val) => {
    setForm(f => ({ ...f, [key]: val }));
    setErrors(e => ({ ...e, [key]: "" }));
    setApiError("");
  };

  /* ── Validation ──────────────────────────────────────────────────────── */
  const validate = () => {
    const e = {};
    if (!form.name.trim())           e.name         = "Full name is required.";
    if (!form.email.trim())          e.email        = "Email ID is required.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
                                     e.email        = "Enter a valid email address.";
    if (!form.phone.trim())          e.phone        = "Phone number is required.";
    else if (!/^\d{10}$/.test(form.phone.trim()))
                                     e.phone        = "Phone number must be exactly 10 digits.";
    if (!form.collegeName.trim())    e.collegeName  = "College name is required.";
    if (!form.district.trim())       e.district     = "Please select your district.";
    if (!form.state.trim())          e.state        = "Please select your state.";
    if (!form.dateOfBirth)           e.dateOfBirth  = "Date of birth is required.";
    else {
      const dob = new Date(form.dateOfBirth);
      const today = new Date();
      const minAge = new Date(today.getFullYear() - 18, today.getMonth(), today.getDate());
      if (dob > minAge) e.dateOfBirth = "You must be at least 18 years old.";
    }
    if (!form.domain)                e.domain       = "Please select your domain / branch.";
    if (!form.qualification)         e.qualification= "Please select your qualification.";
    if (form.aggregate === "")       e.aggregate    = "Aggregate percentage is required.";
    else if (isNaN(form.aggregate) || +form.aggregate < 0 || +form.aggregate > 100)
                                     e.aggregate    = "Enter a value between 0 and 100.";
    if (!form.yearOfPassing)         e.yearOfPassing= "Please select year of passing.";
    if (!form.course)                e.course       = "Please select a course.";
    if (!form.selectedInCampusDrive) e.selectedInCampusDrive = "Please specify if you are selected in any other campus drive.";
    return e;
  };

  /* ── Submit ──────────────────────────────────────────────────────────── */
  const handleSubmit = async (ev) => {
    ev.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) {
      setErrors(errs);
      setShowIncompleteModal(true);
      return;
    }

    setLoading(true);
    setApiError("");
    try {
      await api.post("/student/auth/register", {
        fullName:             form.name.trim(),
        email:                form.email.trim(),
        dob:                  form.dateOfBirth,
        phoneNumber:          form.phone.trim(),
        collegeName:          form.collegeName.trim(),
        location:             form.district.trim(),
        state:                form.state.trim(),
        branch:               form.domain,
        highestQualification: form.qualification,
        aggregateMarks:       parseFloat(form.aggregate),
        yearOfPassing:        parseInt(form.yearOfPassing, 10),
        courseName:           form.course,
        selectedInCampusDrive: form.selectedInCampusDrive
      });
      
      // Show success message and redirect to login
      alert("Registration complete! Please log in below using your Exam Code.");
      onSwitch(); // Navigate back to login screen
      
    } catch (err) {
      const errorMsg = err.response?.data?.message || "Registration failed. Please try again.";
      setApiError(errorMsg);
      setShowMismatchModal(true);
    } finally {
      setLoading(false);
    }
  };

  const domainMeta = form.domain
    ? { ...DOMAIN_META[form.domain], label: form.domain } : null;

  /* ── Validation Modals ──────────────────────────────────────────────────── */
  function IncompleteFieldsModal({ onClose }) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}>
        <div className="w-full max-w-sm bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(251,191,36,0.12)', border: '1.5px solid rgba(251,191,36,0.35)' }}>
              <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
            </div>
            <div>
              <h4 className="text-base font-semibold text-white">Incomplete Fields</h4>
            </div>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Please fill in all mandatory fields before moving forward.
          </p>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl text-white text-sm font-semibold transition-all"
              style={{ background: 'linear-gradient(135deg,#34D399,#059669)' }}>
              OK
            </button>
          </div>
        </div>
      </div>
    );
  }

  function MismatchedEntriesModal({ onClose }) {
    return (
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4"
        style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}>
        <div className="w-full max-w-sm bg-slate-800 rounded-2xl border border-slate-700 shadow-2xl p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0"
              style={{ background: 'rgba(248,113,113,0.12)', border: '1.5px solid rgba(248,113,113,0.35)' }}>
              <svg className="w-5 h-5 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h4 className="text-base font-semibold text-white">Registration Failed</h4>
            </div>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            {apiError || "The entered information does not match. Please verify your details."}
          </p>
          <div className="flex gap-3 pt-1">
            <button onClick={onClose}
              className="flex-1 px-4 py-2.5 rounded-xl text-white text-sm font-semibold transition-all"
              style={{ background: 'linear-gradient(135deg,#34D399,#059669)' }}>
              OK
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* ── Render ──────────────────────────────────────────────────────────── */
  return (
    <div className="eb-card !p-6 sm:!p-8">

      {/* Card header */}
      <div className="mb-5">
        <h2 className="text-xl font-semibold text-white">Create Your Profile</h2>
        <p className="text-sm mt-1" style={{ color: "#64748B" }}>
          All fields marked <span style={{ color: "#06B6D4" }}>*</span> are required.
        </p>
      </div>

      <form onSubmit={handleSubmit} noValidate autoComplete="off" className="space-y-4">

        {/* ── PERSONAL DETAILS ─────────────────────────────────────────── */}
        <Section>Personal Details</Section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
          {/* 1. Full Name */}
          <Field label="Full Name" icon={<Ic.User />} error={errors.name}>
            <input type="text" value={form.name} onChange={e => set("name", e.target.value)}
              placeholder="e.g. Arjun Sharma"
              className="eb-input pl-10" disabled={loading} autoComplete="name"/>
          </Field>

          {/* 2. Email ID */}
          <Field label="Email ID" icon={<Ic.Mail />} error={errors.email}>
            <input type="email" value={form.email} onChange={e => set("email", e.target.value)}
              placeholder="you@college.edu"
              className="eb-input pl-10" disabled={loading} autoComplete="email"/>
          </Field>

          {/* 3. Phone Number */}
          <Field label="Phone Number" icon={<Ic.Phone />} error={errors.phone}>
            <input type="tel" value={form.phone} onChange={e => set("phone", e.target.value)}
              placeholder="+91 98765 43210"
              className="eb-input pl-10" disabled={loading} autoComplete="tel"/>
          </Field>

          {/* 4.2 Date of Birth */}
          <Field label="Date of Birth" icon={<Ic.Calendar />} error={errors.dateOfBirth}>
            <input type="date" value={form.dateOfBirth}
              onChange={e => set("dateOfBirth", e.target.value)}
              max={new Date(new Date().setFullYear(new Date().getFullYear() - 18)).toISOString().split('T')[0]}
              className="eb-input pl-10" disabled={loading}/>
          </Field>
        </div>

        {/* ── ACADEMIC DETAILS ─────────────────────────────────────────── */}
        <Section>Academic Details</Section>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3">
          {/* 4. College Name (Async Autocomplete) */}
          <div className="sm:col-span-2">
            <CollegeAutocomplete
              colleges={colleges}
              value={form.collegeName}
              error={errors.collegeName}
              disabled={loading}
              onChange={handleCollegeText}
              onSelect={handleCollegeSelect}
            />
          </div>

          {/* 4.1 District */}
          <Field label="District" icon={<Ic.Building />} error={errors.district}>
            <input type="text" value={form.district}
              onChange={e => set("district", e.target.value)}
              placeholder="e.g. Bangalore"
              className="eb-input pl-10" disabled={loading} autoComplete="off" />
          </Field>

          {/* State */}
          <Field label="State" icon={<Ic.Building />} error={errors.state}>
            <input type="text" value={form.state}
              onChange={e => set("state", e.target.value)}
              placeholder="e.g. Karnataka"
              className="eb-input pl-10" disabled={loading} autoComplete="off" />
          </Field>

          {/* 5. Domain / Branch */}
          <div>
            <DropField
              label="Domain / Branch" icon={<Ic.Branch />} error={errors.domain}
              value={form.domain} onChange={e => set("domain", e.target.value)}
              disabled={loading} placeholder="— Select your branch —" options={DOMAINS}/>
            {form.domain && <Chip meta={domainMeta}/>}
          </div>

          {/* 6. Highest Qualification */}
          <DropField
            label="Highest Qualification" icon={<Ic.Graduate />} error={errors.qualification}
            value={form.qualification} onChange={e => set("qualification", e.target.value)}
            disabled={loading} placeholder="— Select qualification —" options={QUALIFICATIONS}/>

          {/* 7 & 8. Aggregate + Year of Passing (side by side) */}
          <div className="grid grid-cols-2 gap-3">

            {/* 7. Overall Aggregate */}
            <Field label="Aggregate % (upto 6 sem)" icon={<Ic.Percent />} error={errors.aggregate}>
              <input type="number" min="0" max="100" step="0.01"
                value={form.aggregate} onChange={e => set("aggregate", e.target.value)}
                placeholder="e.g. 78.5"
                className="eb-input pl-10" disabled={loading}/>
            </Field>

            {/* 8. Year of Passing */}
            <Field label="Year of Passing" icon={<Ic.Calendar />} error={errors.yearOfPassing}>
              <select value={form.yearOfPassing}
                onChange={e => set("yearOfPassing", e.target.value)}
                disabled={loading}
                className="eb-input pl-10 pr-9 appearance-none cursor-pointer">
                <option value="" disabled>— Year —</option>
                {YEARS.map(y => <option key={y} value={y}>{y}</option>)}
              </select>
              <span className="absolute right-3 pointer-events-none" style={{ color: "#475569" }}>
                <Ic.Chevron/>
              </span>
            </Field>
          </div>

          {/* 9. Course */}
          <div className="sm:col-span-2">
            <Field label="Course" icon={<Ic.Book />} error={errors.course}>
              <select value={form.course} onChange={e => set("course", e.target.value)}
                disabled={loading}
                className="eb-input pl-10 pr-9 appearance-none cursor-pointer">
                <option value="" disabled>— Select your course —</option>
                {activeCourses.map(c => <option key={c._id} value={c.name}>{c.name}</option>)}
              </select>
              <span className="absolute right-3 pointer-events-none" style={{ color: "#475569" }}>
                <Ic.Chevron/>
              </span>
            </Field>
            {form.course && <Chip meta={COURSE_META[form.course] ? { ...COURSE_META[form.course], label: form.course } : null}/>}
          </div>

          {/* 10. Selected in any other campus drive */}
          <div className="sm:col-span-2">
            <DropField
              label="Selected in any other campus drive" icon={<Ic.Branch />} error={errors.selectedInCampusDrive}
              value={form.selectedInCampusDrive} onChange={e => set("selectedInCampusDrive", e.target.value)}
              disabled={loading} placeholder="— Select option —" options={["Yes", "No"]}/>
          </div>
        </div>

        {/* API error */}
        <ApiError msg={apiError}/>

        {/* Submit */}
        <button type="submit" className="eb-btn mt-3" disabled={loading}>
          {loading
            ? <><span className="spinner"/> Registering…</>
            : <>Register <Ic.Arrow/></>}
        </button>
      </form>

      {/* Switch to login */}
      <p className="eb-toggle-link">
        Already have an account?{" "}
        <span onClick={onSwitch} role="button" tabIndex={0}
          onKeyDown={e => e.key === "Enter" && onSwitch()}>
          Login here
        </span>
      </p>

      {/* Validation Modals */}
      {showIncompleteModal && <IncompleteFieldsModal onClose={() => setShowIncompleteModal(false)} />}
      {showMismatchModal && <MismatchEntriesModal onClose={() => setShowMismatchModal(false)} />}
    </div>
  );
}
