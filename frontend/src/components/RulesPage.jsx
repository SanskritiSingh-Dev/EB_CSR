/**
 * RulesPage.jsx – Exam Rules & Regulations (SCREEN C)
 *
 * After successful login validation, student sees personalized welcome
 * with their name above the start button.
 */

import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import api from "../utils/api";

const Icons = {
  Clock: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Document: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  ),
  Check: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  ),
  Arrow: () => (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
    </svg>
  ),
  Alert: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  ),
  Screen: () => (
    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  )
};

function RuleItem({ icon, title, description, type = "info" }) {
  const styles = {
    info:    { bg: "rgba(6,182,212,0.08)",   border: "rgba(6,182,212,0.25)",   text: "#67E8F9" },
    warning: { bg: "rgba(251,191,36,0.08)",  border: "rgba(251,191,36,0.25)",  text: "#FCD34D" },
    danger:  { bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.25)", text: "#FCA5A5" },
    success: { bg: "rgba(52,211,153,0.08)",  border: "rgba(52,211,153,0.25)",  text: "#6EE7B7" }
  };
  const s = styles[type] || styles.info;
  return (
    <div className="flex items-start gap-4 p-4 rounded-xl transition-all duration-200 hover:scale-[1.02]"
      style={{ background: s.bg, border: `1px solid ${s.border}` }}>
      <div className="flex-shrink-0 mt-0.5" style={{ color: s.text }}>{icon}</div>
      <div className="flex-1">
        <h4 className="text-sm font-semibold text-white mb-1">{title}</h4>
        <p className="text-xs leading-relaxed" style={{ color: "#94A3B8" }}>{description}</p>
      </div>
    </div>
  );
}

export default function RulesPage() {
  const navigate = useNavigate();
  const [agreed, setAgreed] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [loading, setLoading] = useState(true);

  // Fetch student info from token
  useEffect(() => {
    const fetchStudentInfo = async () => {
      const token = localStorage.getItem("studentToken");
      if (!token) {
        // No token at all — send back to student login (root)
        navigate("/");
        return;
      }

      try {
        // Explicit Authorization header: belt-and-suspenders in case
        // the api.js interceptor ever has trouble on this route
        const response = await api.get("/student/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setStudentName(response.data.student?.fullName || "Student");
      } catch (error) {
        console.error("Error fetching student info:", error);

        // 401 / 403 → token invalid or expired, force re-login
        if (error.response?.status === 401 || error.response?.status === 403) {
          localStorage.removeItem("studentToken");
          navigate("/");
          return;
        }

        // Any other error — fall back to a generic name and let student proceed
        setStudentName("Student");
      } finally {
        setLoading(false);
      }
    };

    fetchStudentInfo();
  }, [navigate]);

  const handleStartExam = () => {
    if (!agreed) return;
    navigate('/student/exam');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#0F172A" }}>
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-cyan-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-slate-400">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4"
      style={{ background: "#0F172A" }}>

      {/* Background glows */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-20 w-[500px] h-[500px] rounded-full opacity-[0.07]"
          style={{ background: "radial-gradient(circle, #F97316 0%, transparent 70%)" }} />
        <div className="absolute -top-40 -right-20 w-[500px] h-[500px] rounded-full opacity-[0.06]"
          style={{ background: "radial-gradient(circle, #06B6D4 0%, transparent 70%)" }} />
      </div>

      <div className="relative w-full max-w-3xl mx-auto">

        {/* Header with personalized welcome */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-4">
            <img src="/logo.png" alt="EchoBrains Logo" className="h-10 w-auto logo-pulse" draggable={false} />
          </div>
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-white mb-2">
              Welcome, {studentName} 👋
            </h1>
            <p className="text-lg font-semibold" style={{ color: "#06B6D4" }}>
              Ready to start your CSR Exam?
            </p>
          </div>
          <h2 className="text-xl font-semibold text-white mb-2">Exam Rules & Regulations</h2>
          <p className="text-sm" style={{ color: "#64748B" }}>
            Please read carefully before starting your exam
          </p>
        </div>

        {/* Main Card */}
        <div className="eb-card space-y-6">

          {/* Exam Overview */}
          <div>
            <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
              <Icons.Document /> Exam Overview
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg"
                style={{ background: "rgba(6,182,212,0.06)", border: "1px solid rgba(6,182,212,0.15)" }}>
                <p className="text-xs" style={{ color: "#64748B" }}>Duration</p>
                <p className="text-lg font-bold text-white">60 Minutes</p>
              </div>
              <div className="p-3 rounded-lg"
                style={{ background: "rgba(6,182,212,0.06)", border: "1px solid rgba(6,182,212,0.15)" }}>
                <p className="text-xs" style={{ color: "#64748B" }}>Total Questions</p>
                <p className="text-lg font-bold text-white">80 MCQs</p>
              </div>
            </div>
          </div>

          {/* Marks Distribution */}
          <div>
            <h3 className="text-base font-semibold text-white mb-4">Marks Distribution</h3>
            <div className="space-y-2">
              {[
                { label: "Quantitative Reasoning / Aptitude",    count: 15, color: "#818CF8" },
                { label: "Logical & Verbal Reasoning",           count: 15, color: "#34D399" },
                { label: "Programming (Java/Python/Embedded C)", count: 35, color: "#F97316" },
                { label: "Front-End Technologies",               count: 15, color: "#06B6D4" }
              ].map((s, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-lg"
                  style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                  <span className="text-sm text-white">{s.label}</span>
                  <span className="text-sm font-semibold px-3 py-1 rounded-full"
                    style={{ background: `${s.color}22`, color: s.color }}>
                    {s.count} Questions
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Rules */}
          <div>
            <h3 className="text-base font-semibold text-white mb-4">Important Rules</h3>

            {/* Anti-Cheat High-Visibility Warning Banner */}
            <div className="rounded-xl p-4 mb-4 border"
              style={{ background: "rgba(248,113,113,0.10)", borderColor: "rgba(248,113,113,0.45)" }}>
              <div className="flex items-center gap-2 mb-2.5">
                <Icons.Alert />
                <span className="text-sm font-bold tracking-wide" style={{ color: "#F87171" }}>
                  STRICT PROCTORING — AUTOMATIC SUBMISSION
                </span>
              </div>
              <ul className="space-y-2 text-sm font-medium" style={{ color: "#FCA5A5" }}>
                <li className="flex items-start gap-2">
                  <span className="leading-none mt-0.5">⚠️</span>
                  <span>Using any AI tool will lead to automatic exam submission.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="leading-none mt-0.5">⚠️</span>
                  <span>Changing tabs or navigating away from this window will lead to automatic exam submission.</span>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <RuleItem icon={<Icons.Check />} type="success"
                title="No Negative Marking"
                description="You will not lose marks for incorrect answers. Attempt all questions." />
              <RuleItem icon={<Icons.Screen />} type="warning"
                title="Full-Screen Mode Required"
                description="The exam will start in full-screen mode. Exiting full-screen will be treated as a violation." />
              <RuleItem icon={<Icons.Alert />} type="danger"
                title="Tab Switching = Auto-Submit"
                description="If you switch tabs or windows during the exam, your test will be automatically submitted and you will be logged out." />
            </div>
          </div>

          {/* Resume info */}
          <div className="p-4 rounded-xl"
            style={{ background: "rgba(249,115,22,0.08)", border: "1px solid rgba(249,115,22,0.2)" }}>
            <p className="text-xs leading-relaxed" style={{ color: "#FB923C" }}>
              <strong>Resume Feature:</strong> If you accidentally get logged out, you can log back in
              with your email and exam code to resume from where you left off.
            </p>
          </div>

          {/* Agreement checkbox */}
          <label className="flex items-start gap-3 p-4 rounded-xl cursor-pointer transition-colors duration-200"
            style={{
              background: agreed ? "rgba(6,182,212,0.06)" : "rgba(255,255,255,0.02)",
              border: `1px solid ${agreed ? "rgba(6,182,212,0.3)" : "rgba(255,255,255,0.1)"}`
            }}>
            <input
              type="checkbox"
              checked={agreed}
              onChange={e => setAgreed(e.target.checked)}
              className="mt-1 w-4 h-4 cursor-pointer"
              style={{ accentColor: "#06B6D4" }}
            />
            <span className="text-sm flex-1" style={{ color: agreed ? "#06B6D4" : "#94A3B8" }}>
              I have read and understood all the rules and regulations. I agree to follow them during the exam.
            </span>
          </label>

          {/* Start Exam button */}
          <button
            onClick={handleStartExam}
            disabled={!agreed}
            className="eb-btn mt-2"
            style={{
              background: agreed
                ? "linear-gradient(135deg, #F97316 0%, #EA580C 100%)"
                : "rgba(100,116,139,0.4)",
              cursor: agreed ? "pointer" : "not-allowed"
            }}>
            Start Exam
            <Icons.Arrow />
          </button>

        </div>
      </div>
    </div>
  );
}
