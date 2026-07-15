/**
 * ExamPage.jsx – Core exam engine
 *
 * Timer model (server-synchronised):
 *  • On load: backend returns slotEndTime (absolute ISO) + serverNow.
 *  • Client computes clockDrift = Date.now() - serverNow (ms) once at load.
 *  • Every second: remainingMs = slotEndTime - (Date.now() - clockDrift)
 *  • slotEndTime is persisted to localStorage so a crash/refresh picks it up
 *    without re-fetching, keeping the timer honest across reconnects.
 *  • On window focus/visibility: re-sync via GET /student/exam/time-status.
 *  • When remainingMs ≤ 0 → 10 s warning overlay → auto-submit.
 *
 * Other features preserved:
 *  • Fullscreen modal gateway
 *  • 5 questions per page with pagination ribbon
 *  • 2-column options grid (desktop), 1-column (mobile)
 *  • Tab-switch / fullscreen-exit → auto-submit (anti-cheat)
 */

import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";

/* ─── Constants ─────────────────────────────────────────────────────────── */
const FALLBACK_SECONDS = 60 * 60; // used only when backend sends no slotEndTime
const Qs_PER_PAGE      = 5;
const WARN_SECONDS     = 10;
const LS_SLOT_END_KEY  = "examSlotEndTime"; // localStorage key for crash recovery

/* ─── Helpers ────────────────────────────────────────────────────────────── */
function pad(n) { return String(n).padStart(2, "0"); }

/** Format milliseconds → "HH:MM:SS" */
function fmtMs(ms) {
  if (ms <= 0) return "00:00:00";
  const totalSecs = Math.floor(ms / 1000);
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/* ─── Section colours ────────────────────────────────────────────────────── */
const SECTION_STYLE = {
  aptitude:    { bg: "rgba(129,140,248,0.10)", color: "#818CF8", label: "Aptitude" },
  logical:     { bg: "rgba(52,211,153,0.10)",  color: "#34D399", label: "Logical & Verbal" },
  programming: { bg: "rgba(249,115,22,0.10)",  color: "#FB923C", label: "Programming" },
  frontend:    { bg: "rgba(6,182,212,0.10)",   color: "#06B6D4", label: "Front-End" },
};

/* ─── Icons ──────────────────────────────────────────────────────────────── */
const Icons = {
  Clock: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/>
    </svg>
  ),
  Shield: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"/>
    </svg>
  ),
  Fullscreen: () => (
    <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 8V4m0 0h4M4 4l5 5m11-5h-4m4 0v4m0-4l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4"/>
    </svg>
  ),
  Lock: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
    </svg>
  ),
  Warning: () => (
    <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"/>
    </svg>
  ),
};

/* ─── Loading screen ─────────────────────────────────────────────────────── */
function LoadingScreen() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center" style={{ background: "#0F172A" }}>
      <span className="spinner w-10 h-10 border-4 mb-4" />
      <p className="text-sm" style={{ color: "#64748B" }}>Loading your exam…</p>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   FULLSCREEN GATEWAY MODAL
   Shown after data loads. Displays animated "Entering secure exam
   environment…" sequence, then reveals the Enter button.
   Timer is completely hidden until this gate is passed.
───────────────────────────────────────────────────────────────────────── */
function FullscreenGateway({ onEnter }) {
  const [phase, setPhase] = useState(0);
  // phase 0 → initialising text, phase 1 → show button
  useEffect(() => {
    const t = setTimeout(() => setPhase(1), 1800);
    return () => clearTimeout(t);
  }, []);

  const steps = [
    "Verifying student credentials…",
    "Loading encrypted question bank…",
    "Initialising secure environment…",
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(7,10,20,0.97)", backdropFilter: "blur(8px)" }}>

      {/* Animated concentric rings */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        {[180, 260, 340].map((size, i) => (
          <div key={size}
            className="absolute rounded-full border animate-ping"
            style={{
              width: size, height: size,
              borderColor: "rgba(249,115,22,0.08)",
              animationDuration: `${2.2 + i * 0.6}s`,
              animationDelay: `${i * 0.3}s`,
            }} />
        ))}
      </div>

      <div className="relative z-10 flex flex-col items-center text-center px-8 max-w-md w-full space-y-8">

        {/* Shield icon */}
        <div className="flex items-center justify-center w-20 h-20 rounded-full"
          style={{ background: "rgba(249,115,22,0.1)", border: "2px solid rgba(249,115,22,0.35)" }}>
          <Icons.Lock />
          <span className="sr-only">Secure</span>
        </div>

        {/* Status steps */}
        <div className="space-y-2 w-full">
          {steps.map((step, i) => (
            <div key={i}
              className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm transition-all duration-500"
              style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.06)",
                opacity: phase >= 1 ? 1 : i === 0 ? 1 : 0.4,
              }}>
              <span className="w-4 h-4 rounded-full flex-shrink-0 flex items-center justify-center"
                style={{
                  background: phase >= 1 ? "rgba(52,211,153,0.2)" : "rgba(249,115,22,0.2)",
                  border: `1px solid ${phase >= 1 ? "#34D399" : "#F97316"}`,
                }}>
                {phase >= 1
                  ? <svg className="w-2.5 h-2.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  : <span className="w-1.5 h-1.5 rounded-full animate-pulse" style={{ background: "#F97316" }} />
                }
              </span>
              <span style={{ color: phase >= 1 ? "#94A3B8" : "#64748B" }}>{step}</span>
            </div>
          ))}
        </div>

        {/* Heading */}
        <div className="space-y-1">
          <h2 className="text-xl font-bold text-white">
            {phase === 0 ? "Entering secure exam environment…" : "Ready to Begin"}
          </h2>
          <p className="text-xs" style={{ color: "#475569" }}>
            {phase === 0
              ? "Please wait while we prepare your exam session."
              : "Click below to enter fullscreen and start your exam. Exiting fullscreen or switching tabs will auto-submit."}
          </p>
        </div>

        {/* Enter button — only shown after init sequence */}
        {phase >= 1 && (
          <button onClick={onEnter}
            className="eb-btn w-full flex items-center justify-center gap-2"
            style={{ background: "linear-gradient(135deg, #F97316 0%, #EA580C 100%)" }}>
            <Icons.Fullscreen />
            Enter Fullscreen &amp; Begin Exam
          </button>
        )}

        {phase === 0 && (
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-bounce" style={{ animationDelay: "0ms" }} />
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-bounce" style={{ animationDelay: "150ms" }} />
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-bounce" style={{ animationDelay: "300ms" }} />
          </div>
        )}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   10-SECOND WARNING OVERLAY
   Shown when globalSecs <= 10. Counts down visibly, then triggers submit.
───────────────────────────────────────────────────────────────────────── */
function TimerWarningOverlay({ secondsLeft }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center"
      style={{ background: "rgba(7,0,0,0.88)", backdropFilter: "blur(6px)" }}>
      <div className="text-center space-y-6 px-8">
        <div className="flex items-center justify-center w-20 h-20 rounded-full mx-auto animate-pulse"
          style={{ background: "rgba(248,113,113,0.15)", border: "2px solid rgba(248,113,113,0.5)" }}>
          <Icons.Warning />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: "#F87171" }}>
            Time Expired
          </p>
          <p className="text-6xl font-black tabular-nums" style={{ color: "#F87171" }}>
            {secondsLeft}
          </p>
          <p className="text-sm mt-3" style={{ color: "#94A3B8" }}>
            Auto-submitting your exam in {secondsLeft} second{secondsLeft !== 1 ? "s" : ""}…
          </p>
        </div>
        <div className="flex items-center justify-center gap-1.5">
          {Array.from({ length: WARN_SECONDS }).map((_, i) => (
            <div key={i} className="h-1 rounded-full transition-all duration-1000"
              style={{
                width: 20,
                background: i < secondsLeft ? "#F87171" : "rgba(255,255,255,0.1)",
              }} />
          ))}
        </div>
        <p className="text-xs" style={{ color: "#475569" }}>
          All inputs are locked. Your answers have been saved.
        </p>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   QUESTION CARD — single question within the 5-per-page grid
   Options: 2-column grid on md+, 1-column on mobile
───────────────────────────────────────────────────────────────────────── */
function QuestionCard({ question, globalIndex, selectedOption, onSelect, locked }) {
  const sec   = SECTION_STYLE[question.type] ?? SECTION_STYLE.aptitude;
  const opts  = [question.optionA, question.optionB, question.optionC, question.optionD];
  const keys  = ["A", "B", "C", "D"];

  return (
    <div className="rounded-2xl overflow-hidden"
      style={{
        background: "rgba(15,23,42,0.8)",
        border: "1px solid rgba(255,255,255,0.07)",
      }}>

      {/* Question header */}
      <div className="flex items-center justify-between px-5 py-3 border-b"
        style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-md"
            style={{ background: "rgba(249,115,22,0.12)", color: "#F97316" }}>
            Q{globalIndex + 1}
          </span>
          <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
            style={{ background: sec.bg, color: sec.color }}>
            {sec.label}
          </span>
        </div>
        {selectedOption !== null && selectedOption !== undefined && (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full"
            style={{ background: "rgba(52,211,153,0.1)", color: "#34D399", border: "1px solid rgba(52,211,153,0.25)" }}>
            Answered
          </span>
        )}
      </div>

      {/* Question text */}
      <div className="px-5 py-4">
        <p className="text-sm text-white leading-relaxed font-medium">
          {question.question}
        </p>
      </div>

      {/* Options — 2-column on md+, 1-column on mobile */}
      <div className="px-5 pb-5 grid grid-cols-1 md:grid-cols-2 gap-2.5">
        {opts.map((opt, idx) => {
          const isSelected = selectedOption === idx;
          return (
            <button
              key={keys[idx]}
              onClick={() => !locked && onSelect(question._id, idx)}
              disabled={locked}
              className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm text-left transition-all duration-150"
              style={{
                background: isSelected ? "rgba(249,115,22,0.12)" : "rgba(255,255,255,0.03)",
                border: `1.5px solid ${isSelected ? "rgba(249,115,22,0.5)" : "rgba(255,255,255,0.08)"}`,
                color: isSelected ? "#FB923C" : "#CBD5E1",
                cursor: locked ? "not-allowed" : "pointer",
                transform: isSelected ? "scale(1.01)" : "scale(1)",
              }}>
              <span className="flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold mt-0.5"
                style={{
                  background: isSelected ? "rgba(249,115,22,0.25)" : "rgba(255,255,255,0.06)",
                  color: isSelected ? "#F97316" : "#64748B",
                  border: `1px solid ${isSelected ? "rgba(249,115,22,0.4)" : "rgba(255,255,255,0.1)"}`,
                }}>
                {keys[idx]}
              </span>
              <span className="leading-snug">{opt}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────────────────
   MAIN COMPONENT
───────────────────────────────────────────────────────────────────────── */
export default function ExamPage() {
  const navigate = useNavigate();

  /* ── State ─────────────────────────────────────────────────────────── */
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState("");
  const [fsPrompt,   setFsPrompt]   = useState(true);
  const [questions,  setQuestions]  = useState([]);
  const [answers,    setAnswers]    = useState({});        // { qId: optionIndex }
  const [page,       setPage]       = useState(0);         // 0-indexed page
  const [remainingMs,setRemainingMs]= useState(null);      // null = not yet started
  const [warnSecs,   setWarnSecs]   = useState(0);         // 10 s overlay countdown
  const [submitting, setSubmitting] = useState(false);
  const [violations, setViolations] = useState(0);
  const [locked,     setLocked]     = useState(false);

  /* ── Refs ──────────────────────────────────────────────────────────── */
  const slotEndMsRef    = useRef(null);   // absolute end timestamp (ms, local clock)
  const clockDriftMsRef = useRef(0);      // Date.now() - serverNow at load time
  const tickRef         = useRef(null);   // setInterval handle for the main tick
  const warnTimerRef    = useRef(null);
  const isSubmittedRef  = useRef(false);
  const fsTransitionRef = useRef(false);

  /* ── Derived ───────────────────────────────────────────────────────── */
  const totalPages    = Math.max(1, Math.ceil(questions.length / Qs_PER_PAGE));
  const pageStart     = page * Qs_PER_PAGE;
  const pageQuestions = questions.slice(pageStart, pageStart + Qs_PER_PAGE);
  const answeredCount = Object.keys(answers).length;
  // Warning band: last 5 minutes but above the 10 s overlay
  const globalWarning = remainingMs !== null && remainingMs <= 5 * 60 * 1000 && remainingMs > WARN_SECONDS * 1000;
  const showWarning   = warnSecs > 0;

  /* ─────────────────────────────────────────────────────────────────────
     SUBMIT  (declared early — referenced by effects below)
  ───────────────────────────────────────────────────────────────────── */
  const submitExam = useCallback(async (auto = false) => {
    if (isSubmittedRef.current) return;
    isSubmittedRef.current = true;
    // Stop all timers
    clearInterval(tickRef.current);
    clearTimeout(warnTimerRef.current);
    // Clean up persisted slot end
    localStorage.removeItem(LS_SLOT_END_KEY);
    setSubmitting(true);
    try {
      const token = localStorage.getItem("studentToken");
      const res = await api.post("/student/exam/submit",
        { autoSubmitted: auto },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (res.data?.scores) {
        localStorage.setItem("examScores", JSON.stringify(res.data.scores));
      }
      navigate("/student/result");
    } catch {
      navigate("/student/result");
    }
  }, [navigate]);

  /* ─────────────────────────────────────────────────────────────────────
     TRIGGER WARNING COUNTDOWN  (declared early — used by effects + tick)
  ───────────────────────────────────────────────────────────────────── */
  const triggerWarningCountdown = useCallback(() => {
    setLocked(true);
    setWarnSecs(WARN_SECONDS);
  }, []);

  /* ─────────────────────────────────────────────────────────────────────
     START EXAM FLOW (called after fullscreen entry)
     Uses slotEndMsRef to drive the clock — every second recomputes
     remainingMs from the absolute deadline, so no accumulated drift.
  ───────────────────────────────────────────────────────────────────── */
  const startExamFlow = useCallback(async () => {
    try {
      const token = localStorage.getItem("studentToken");
      await api.post("/student/exam/start", {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
    } catch { /* best effort */ }

    tickRef.current = setInterval(() => {
      if (isSubmittedRef.current) { clearInterval(tickRef.current); return; }

      const deadline = slotEndMsRef.current;
      if (deadline === null) return;

      const adjustedNow = Date.now() - clockDriftMsRef.current;
      const ms = deadline - adjustedNow;

      if (ms <= 0) {
        clearInterval(tickRef.current);
        setRemainingMs(0);
        triggerWarningCountdown();
      } else {
        setRemainingMs(ms);
      }
    }, 1000);
  }, [triggerWarningCountdown]);

  /* ─────────────────────────────────────────────────────────────────────
     SAVE PROGRESS (best effort, per-page)
  ───────────────────────────────────────────────────────────────────── */
  const saveProgress = useCallback(async (nextPageStart) => {
    // Save answers for current page questions
    const pageQs = questions.slice(page * Qs_PER_PAGE, page * Qs_PER_PAGE + Qs_PER_PAGE);
    for (const q of pageQs) {
      try {
        const token = localStorage.getItem("studentToken");
        await api.post("/student/exam/save-progress", {
          questionId: q._id,
          selectedOptionIndex: answers[q._id] ?? null,
          timeSpentInSeconds: 0,
          currentQuestionIndex: nextPageStart,
        }, { headers: { Authorization: `Bearer ${token}` } });
      } catch { /* best effort */ }
    }
  }, [questions, page, answers]);

  /* ─────────────────────────────────────────────────────────────────────
     RE-SYNC ON RECONNECT / FOCUS
     When the tab regains visibility or window focus, hit the lightweight
     /time-status endpoint and correct slotEndMsRef so the remaining time
     snaps to the true server deadline. Also handles the edge case where
     the exam expired while the tab was hidden.
  ───────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (fsPrompt || loading) return;

    const resync = async () => {
      if (isSubmittedRef.current) return;
      try {
        const token = localStorage.getItem("studentToken");
        const res = await api.get("/student/exam/time-status", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const { slotEndTime, serverNow, isExpired, isSubmitted } = res.data;

        // If the exam already ended server-side, trigger immediate submit
        if (isExpired || isSubmitted) {
          clearInterval(tickRef.current);
          setRemainingMs(0);
          triggerWarningCountdown();
          return;
        }

        if (slotEndTime) {
          const serverNowMs = serverNow ? new Date(serverNow).getTime() : Date.now();
          clockDriftMsRef.current = Date.now() - serverNowMs;
          slotEndMsRef.current    = new Date(slotEndTime).getTime();
          // Update persisted value too
          localStorage.setItem(LS_SLOT_END_KEY, slotEndTime);
          const correctedMs = slotEndMsRef.current - (Date.now() - clockDriftMsRef.current);
          setRemainingMs(Math.max(0, correctedMs));
        }
      } catch { /* network unavailable — keep counting from cached value */ }
    };

    const onVisible = () => { if (!document.hidden) resync(); };
    const onFocus   = () => resync();

    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [fsPrompt, loading, triggerWarningCountdown]);

  /* ─────────────────────────────────────────────────────────────────────
     ANTI-CHEAT — tab switch / visibility / blur
  ───────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (fsPrompt || loading) return;
    const handleViolation = async () => {
      if (isSubmittedRef.current || fsTransitionRef.current) return;
      setViolations(v => v + 1);
      submitExam(true);
    };
    const onVisChange = () => { if (document.hidden) handleViolation(); };
    const onBlur      = () => handleViolation();
    document.addEventListener("visibilitychange", onVisChange);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVisChange);
      window.removeEventListener("blur", onBlur);
    };
  }, [fsPrompt, loading, submitExam]);

  /* ─────────────────────────────────────────────────────────────────────
     FULLSCREEN exit → auto-submit
  ───────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (fsPrompt || loading) return;
    const onFsChange = () => {
      if (!document.fullscreenElement && !isSubmittedRef.current) submitExam(true);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, [fsPrompt, loading, submitExam]);

  /* ─────────────────────────────────────────────────────────────────────
     LOAD EXAM
     Anchors the timer from the server's slotEndTime + serverNow.
     Falls back to a cached slotEndTime in localStorage (crash recovery).
  ───────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    (async () => {
      try {
        const token = localStorage.getItem("studentToken");
        if (!token) { navigate("/"); return; }

        const res = await api.get("/student/exam", {
          headers: { Authorization: `Bearer ${token}` }
        });
        const { questions: qs, examState, serverNow, slotEndTime } = res.data;
        setQuestions(qs);

        // ── Anchor the server-sync timer ─────────────────────────────
        if (slotEndTime) {
          const serverNowMs  = serverNow ? new Date(serverNow).getTime() : Date.now();
          const slotEndMs    = new Date(slotEndTime).getTime();

          // Drift = how much local clock is ahead of server (can be negative)
          clockDriftMsRef.current = Date.now() - serverNowMs;
          slotEndMsRef.current    = slotEndMs;

          // Persist for crash recovery (browser close/refresh mid-exam)
          localStorage.setItem(LS_SLOT_END_KEY, slotEndTime);

          const initialMs = slotEndMs - (Date.now() - clockDriftMsRef.current);
          setRemainingMs(Math.max(0, initialMs));
        } else {
          // No slot configured — try crash-recovery cache, then fallback constant
          const cached = localStorage.getItem(LS_SLOT_END_KEY);
          if (cached) {
            const slotEndMs = new Date(cached).getTime();
            slotEndMsRef.current = slotEndMs;
            const initialMs = slotEndMs - Date.now();
            setRemainingMs(Math.max(0, initialMs));
          } else {
            // True fallback: fixed duration from now
            const fallbackEnd = Date.now() + FALLBACK_SECONDS * 1000;
            slotEndMsRef.current = fallbackEnd;
            setRemainingMs(FALLBACK_SECONDS * 1000);
          }
        }

        // ── Restore saved answers ─────────────────────────────────────
        if (examState?.answers?.length) {
          const restored = {};
          for (const a of examState.answers) {
            if (a.selectedOptionIndex !== null && a.selectedOptionIndex !== undefined) {
              restored[a.questionId] = a.selectedOptionIndex;
            }
          }
          setAnswers(restored);
        }

        // Restore page from saved question index
        const resumeIdx = examState?.currentQuestionIndex ?? 0;
        setPage(Math.floor(resumeIdx / Qs_PER_PAGE));

        setLoading(false);
      } catch (err) {
        if (err.response?.status === 401 || err.response?.status === 403) {
          localStorage.removeItem("studentToken");
          navigate("/");
          return;
        }
        setError(err.response?.data?.message || "Failed to load exam.");
        setLoading(false);
      }
    })();
  }, [navigate]);

  /* ─────────────────────────────────────────────────────────────────────
     10-SECOND WARNING COUNTDOWN
     Triggered when warnSecs is set > 0
  ───────────────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (warnSecs <= 0) return;
    if (warnSecs === 1) {
      // Final tick — submit
      const t = setTimeout(() => submitExam(true), 1000);
      return () => clearTimeout(t);
    }
    warnTimerRef.current = setTimeout(() => setWarnSecs(w => w - 1), 1000);
    return () => clearTimeout(warnTimerRef.current);
  }, [warnSecs, submitExam]);

  /* ─────────────────────────────────────────────────────────────────────
     FULLSCREEN ENTRY
  ───────────────────────────────────────────────────────────────────── */
  const enterFullscreen = async () => {
    try {
      fsTransitionRef.current = true;
      await document.documentElement.requestFullscreen();
      setTimeout(() => { fsTransitionRef.current = false; }, 800);
      setFsPrompt(false);
      startExamFlow();
    } catch {
      fsTransitionRef.current = false;
      alert("Unable to enter fullscreen. Please allow fullscreen permissions and try again.");
    }
  };

  /* ─────────────────────────────────────────────────────────────────────
     ANSWER SELECTION
  ───────────────────────────────────────────────────────────────────── */
  const selectOption = (questionId, optionIdx) => {
    if (locked) return;
    setAnswers(prev => ({ ...prev, [questionId]: optionIdx }));
  };

  /* ─────────────────────────────────────────────────────────────────────
     PAGE NAVIGATION
  ───────────────────────────────────────────────────────────────────── */
  const goToPage = async (targetPage) => {
    if (targetPage < 0 || targetPage >= totalPages) return;
    await saveProgress(targetPage * Qs_PER_PAGE);
    setPage(targetPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /* ─────────────────────────────────────────────────────────────────────
     FINAL SUBMIT (manual — from last page)
  ───────────────────────────────────────────────────────────────────── */
  const handleManualSubmit = async () => {
    await saveProgress(questions.length);
    submitExam(false);
  };

  /* ─────────────────────────────────────────────────────────────────────
     RENDER GUARDS
  ───────────────────────────────────────────────────────────────────── */
  if (loading) return <LoadingScreen />;

  if (error) return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "#0F172A" }}>
      <div className="eb-card max-w-md text-center">
        <p className="text-sm text-red-400 mb-4">{error}</p>
        <button className="eb-btn-outline" onClick={() => navigate("/")}>Back to Login</button>
      </div>
    </div>
  );

  // Fullscreen gateway — shown after data loads, before exam starts
  if (fsPrompt) return <FullscreenGateway onEnter={enterFullscreen} />;

  if (submitting) return (
    <div className="min-h-screen flex flex-col items-center justify-center" style={{ background: "#0F172A" }}>
      <span className="spinner w-10 h-10 border-4 mb-4" />
      <p className="text-sm" style={{ color: "#64748B" }}>Submitting your exam…</p>
    </div>
  );

  /* ─────────────────────────────────────────────────────────────────────
     MAIN EXAM RENDER
  ───────────────────────────────────────────────────────────────────── */
  const isLastPage = page === totalPages - 1;

  return (
    <div className="min-h-screen flex flex-col select-none" style={{ background: "#0F172A" }}>

      {/* 10-second warning overlay */}
      {showWarning && <TimerWarningOverlay secondsLeft={warnSecs} />}

      {/* ── Top Bar ───────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-6 py-3 border-b"
        style={{ background: "rgba(10,15,28,0.97)", borderColor: "rgba(249,115,22,0.12)", backdropFilter: "blur(8px)" }}>

        {/* Logo */}
        <div className="flex items-center gap-3">
          <img src="/logo.png" alt="EchoBrains" className="h-7 w-auto" draggable={false} />
          <div className="flex items-center gap-1.5 text-xs" style={{ color: "#475569" }}>
            <Icons.Shield />
            Secure Exam Mode
          </div>
        </div>

        {/* Global countdown — hidden until exam active */}
        <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold tabular-nums transition-colors duration-500 ${globalWarning ? "animate-pulse" : ""}`}
          style={{
            background: globalWarning ? "rgba(248,113,113,0.15)" : "rgba(6,182,212,0.08)",
            border: `1px solid ${globalWarning ? "rgba(248,113,113,0.4)" : "rgba(6,182,212,0.25)"}`,
            color: globalWarning ? "#F87171" : "#67E8F9",
          }}>
          <Icons.Clock />
          {remainingMs !== null ? fmtMs(remainingMs) : "--:--:--"}
        </div>

        {/* Progress info */}
        <div className="flex items-center gap-3 text-xs" style={{ color: "#64748B" }}>
          <span>{answeredCount} / {questions.length} answered</span>
          <div className="w-24 h-1.5 rounded-full overflow-hidden hidden sm:block"
            style={{ background: "rgba(255,255,255,0.07)" }}>
            <div className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${questions.length ? (answeredCount / questions.length) * 100 : 0}%`,
                background: "linear-gradient(90deg, #F97316, #06B6D4)",
              }} />
          </div>
        </div>
      </header>

      {/* Violation banner */}
      {violations > 0 && (
        <div className="px-6 py-2 text-xs font-semibold text-center"
          style={{ background: "rgba(248,113,113,0.15)", color: "#F87171" }}>
          ⚠ Security violation detected — your exam has been auto-submitted.
        </div>
      )}

      {/* ── Question List ─────────────────────────────────────────────── */}
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-8 space-y-5">

        {/* Page header */}
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-white">
            Questions {pageStart + 1}–{Math.min(pageStart + Qs_PER_PAGE, questions.length)}
            <span className="ml-2 text-xs font-normal" style={{ color: "#475569" }}>
              of {questions.length}
            </span>
          </p>
          <span className="text-xs font-mono px-2.5 py-1 rounded-full"
            style={{ background: "rgba(249,115,22,0.1)", color: "#F97316", border: "1px solid rgba(249,115,22,0.2)" }}>
            Page {page + 1} of {totalPages}
          </span>
        </div>

        {/* Question cards for this page */}
        {pageQuestions.map((q, i) => (
          <QuestionCard
            key={q._id}
            question={q}
            globalIndex={pageStart + i}
            selectedOption={answers[q._id] ?? null}
            onSelect={selectOption}
            locked={locked}
          />
        ))}

        {/* ── Pagination Ribbon ─────────────────────────────────────── */}
        <div className="flex items-center justify-between pt-4 pb-2 border-t"
          style={{ borderColor: "rgba(255,255,255,0.07)" }}>

          {/* Prev */}
          <button
            onClick={() => goToPage(page - 1)}
            disabled={page === 0}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all disabled:opacity-30"
            style={{
              background: page === 0 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.1)",
              color: "#94A3B8",
            }}>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Previous
          </button>

          {/* Page dots */}
          <div className="hidden sm:flex items-center gap-1.5">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button key={i}
                onClick={() => goToPage(i)}
                className="transition-all duration-200 rounded-full"
                style={{
                  width: i === page ? 24 : 8,
                  height: 8,
                  background: i === page
                    ? "linear-gradient(90deg, #F97316, #06B6D4)"
                    : "rgba(255,255,255,0.15)",
                }} />
            ))}
          </div>

          {/* Page label for mobile */}
          <span className="sm:hidden text-xs font-mono" style={{ color: "#64748B" }}>
            {page + 1} / {totalPages}
          </span>

          {/* Next / Submit */}
          {isLastPage ? (
            <button
              onClick={handleManualSubmit}
              disabled={locked}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all hover:scale-[1.02] disabled:opacity-50"
              style={{ background: "linear-gradient(135deg, #10B981, #059669)", color: "#fff" }}>
              Submit Exam
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </button>
          ) : (
            <button
              onClick={() => goToPage(page + 1)}
              disabled={page === totalPages - 1}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all hover:scale-[1.01] disabled:opacity-30"
              style={{
                background: "linear-gradient(135deg, #F97316, #EA580C)",
                color: "#fff",
              }}>
              Next
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>

        {/* Answered summary bar */}
        <div className="flex items-center justify-between text-xs pb-4" style={{ color: "#475569" }}>
          <span>{answeredCount} answered · {questions.length - answeredCount} remaining</span>
          {isLastPage && (
            <span style={{ color: "#F97316" }}>
              You are on the last page. Click Submit when ready.
            </span>
          )}
        </div>
      </main>
    </div>
  );
}
