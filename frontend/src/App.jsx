/**
 * App.jsx – EchoBrains Portal · State coordinator & screen switcher
 *
 * Manages two view-states:
 *   "login"     → Login component
 *   "register"  → Register component
 */

import React, { useState, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Login     from "./components/Login.jsx";
import Register  from "./components/Register.jsx";
import AdminLogin from "./components/AdminLogin.jsx";
import AdminDashboard from "./components/dashboard/AdminDashboard.jsx";
import RulesPage from "./components/RulesPage.jsx";
import ExamPage  from "./components/ExamPage.jsx";
import ResultPage from "./components/ResultPage.jsx";
import ErrorBoundary from "./components/ErrorBoundary.jsx";
import { useAdminAuth } from "./context/AdminContext";

/* ── Brand header with real logo image ──────────────────────────────────── */
function BrandHeader({ isAdmin }) {
  return (
    <div className="flex items-center justify-center gap-3 mb-8 select-none">
      <img
        src="/logo.png"
        alt="EchoBrains Logo"
        className="h-10 w-auto object-contain logo-pulse"
        draggable={false}
      />
      <div className="leading-none">
        <p className="text-[10px] font-medium tracking-[0.14em] mt-1" style={{ color: "#64748B" }}>
          {isAdmin ? "ADMIN PORTAL" : "STUDENT PORTAL"}
        </p>
      </div>
    </div>
  );
}

/* ── Step progress indicator ─────────────────────────────────────────────── */
const STEPS = ["login", "register"];

function ProgressDots({ view }) {
  const active = STEPS.indexOf(view);
  return (
    <div className="flex items-center justify-center gap-2 mb-6" aria-hidden="true">
      {STEPS.map((_, i) => (
        <React.Fragment key={i}>
          <div
            className={`eb-dot ${i < active ? "done" : ""} ${i === active ? "active" : ""}`}
          />
          {i < STEPS.length - 1 && (
            <div
              className="h-px w-8 transition-all duration-500"
              style={{
                background: i < active
                  ? "rgba(6,182,212,0.5)"
                  : "rgba(100,116,139,0.25)",
              }}
            />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

/* ── App root ────────────────────────────────────────────────────────────── */
export default function App() {
  // "login" | "register"
  const [view, setView] = useState("login");
  const { adminToken } = useAdminAuth();
  const location = useLocation();

  // Dynamic tab title based on current path
  useEffect(() => {
    const path = location.pathname;
    const segs = path.split('/').filter(Boolean);
    // Admin portal: /{key}/admin or /{key}/admin/*
    if (segs.length >= 2 && segs[1] === 'admin') {
      document.title = 'EchoBrains · Admin Portal';
    } else if (path.startsWith('/student/rules')) {
      document.title = 'EchoBrains · Exam Rules';
    } else if (path.startsWith('/student/exam')) {
      document.title = 'EchoBrains · Secure Exam';
    } else if (path.startsWith('/student/result')) {
      document.title = 'EchoBrains · Result';
    } else {
      document.title = 'EchoBrains · Student Portal';
    }
  }, [location.pathname]);

  // If authenticated as admin and on an admin route, show dashboard
  const pathSegments = window.location.pathname.split('/').filter(Boolean);
  const isAdminRoute = pathSegments.length === 2 && pathSegments[1] === 'admin';
  
  if (isAdminRoute && adminToken) {
    return <AdminDashboard />;
  }

  return (
    <ErrorBoundary>
      <Routes>
        {/* ── Student exam flow ──────────────────────────────────────── */}
        <Route path="/student/rules"  element={<RulesPage />} />
        <Route path="/student/exam"   element={<ExamPage />} />
        <Route path="/student/result" element={<ResultPage />} />

        {/* ── All other paths handled by legacy path-based logic ──────── */}
        <Route path="*" element={<LegacyApp view={view} setView={setView} adminToken={adminToken} />} />
      </Routes>
    </ErrorBoundary>
  );
}

/* ── LegacyApp — preserves the original path-based routing exactly ─────── */
function LegacyApp({ view, setView, adminToken }) {
  const pathSegments = window.location.pathname.split('/').filter(Boolean);
  const isAdminRoute = pathSegments.length === 2 && pathSegments[1] === 'admin';

  // Keep title in sync inside the legacy path handler
  useEffect(() => {
    document.title = isAdminRoute ? 'EchoBrains · Admin Portal' : 'EchoBrains · Student Portal';
  }, [isAdminRoute]);

  if (isAdminRoute && adminToken) {
    return <AdminDashboard />;
  }

  return (
    <div className="min-h-screen flex flex-col bg-grid" style={{ background: "#0F172A" }}>

      {/* Fixed top header with pinned logo */}
      <header
        className="fixed top-0 inset-x-0 z-50 h-16 flex items-center justify-between px-6 border-b"
        style={{ background: "rgba(15,23,42,0.88)", backdropFilter: "blur(10px)", borderColor: "rgba(249,115,22,0.18)" }}
      >
        <div className="flex items-center gap-3 select-none">
          <img src="/logo.png" alt="EchoBrains Logo" className="h-8 w-auto logo-pulse" draggable={false} />
          <span className="text-[10px] font-medium tracking-[0.14em]" style={{ color: "#64748B" }}>
            {isAdminRoute ? "ADMIN PORTAL" : "STUDENT PORTAL"}
          </span>
        </div>
      </header>

      {/* Dual radial glow blobs – orange + blue decorative */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden">
        {/* Orange glow – top left */}
        <div
          className="absolute -top-40 -left-20 w-[500px] h-[500px] rounded-full opacity-[0.07]"
          style={{ background: "radial-gradient(circle, #F97316 0%, transparent 70%)" }}
        />
        {/* Blue glow – top right */}
        <div
          className="absolute -top-40 -right-20 w-[500px] h-[500px] rounded-full opacity-[0.06]"
          style={{ background: "radial-gradient(circle, #06B6D4 0%, transparent 70%)" }}
        />
      </div>

      {/* Centred, scrollable content area */}
      <main className="relative flex-1 overflow-y-auto">
        <div className="min-h-full flex items-center justify-center px-4 py-24">
        <div className={`w-full mx-auto ${view === "register" ? "max-w-4xl" : "max-w-md"}`}>
          {(() => {
            // Treat root (/) or /student as the student route
            const isStudentRoute = pathSegments.length === 0 || (pathSegments.length === 1 && pathSegments[0] === 'student');

            if (isAdminRoute) {
              return <AdminLogin adminUrlKey={pathSegments[0]} />;
            }

            if (isStudentRoute) {
              return (
                <>
                  <ProgressDots view={view} />

                  {view === "login" && (
                    <Login onSwitch={() => setView("register")} />
                  )}

                  {view === "register" && (
                    <Register onSwitch={() => setView("login")} />
                  )}
                </>
              );
            }

            return (
              <div className="eb-card text-center py-8">
                <h2 className="text-xl font-semibold text-white">404 Not Found</h2>
                <p className="text-sm mt-2" style={{ color: "#64748B" }}>
                  The page you are looking for doesn't exist.
                </p>
              </div>
            );
          })()}
        </div>
        </div>
      </main>
    </div>
  );
}
