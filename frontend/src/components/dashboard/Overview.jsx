import React, { useState, useEffect, useMemo, useCallback } from 'react';
import axios from '../../utils/api';
import { useAdminAuth } from '../../context/AdminContext';
import { stateToCode } from '../../utils/stateCodes';

const DASHBOARD_PATH = '/admin/dashboard';

const DOMAIN_META = {
  "CSE & CSE Allied Branches": { emoji: "💻", colour: "#818CF8", bg: "rgba(129,140,248,0.10)", border: "rgba(129,140,248,0.25)" },
  "CSE & Allied Branches":     { emoji: "💻", colour: "#818CF8", bg: "rgba(129,140,248,0.10)", border: "rgba(129,140,248,0.25)" },
  "CSE & Allied":              { emoji: "💻", colour: "#818CF8", bg: "rgba(129,140,248,0.10)", border: "rgba(129,140,248,0.25)" },
  "ECE":                        { emoji: "📡", colour: "#34D399", bg: "rgba(52,211,153,0.10)",  border: "rgba(52,211,153,0.25)"  },
  "ISE":                        { emoji: "🔒", colour: "#FB923C", bg: "rgba(251,146,60,0.10)",  border: "rgba(251,146,60,0.25)"  },
  "AI/ML":                      { emoji: "🤖", colour: "#06B6D4", bg: "rgba(6,182,212,0.10)",   border: "rgba(6,182,212,0.25)"   },
  "EEE":                        { emoji: "⚡", colour: "#FBBF24", bg: "rgba(251,191,36,0.10)",  border: "rgba(251,191,36,0.25)"  },
};

/* ─── Donut Chart ─────────────────────────────────────────────────────────── */
function DonutChart({ attempted, notAttempted }) {
  const total = attempted + notAttempted;
  if (total === 0) return <p className="text-xs text-slate-500 text-center py-8">No student data</p>;
  const pct = (attempted / total) * 100;
  const C   = 2 * Math.PI * 42;
  const arc = (pct / 100) * C;
  return (
    <div className="flex items-center gap-6">
      <div className="relative flex-shrink-0" style={{ width: 140, height: 140 }}>
        <svg viewBox="0 0 100 100" className="transform -rotate-90">
          <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(100,116,139,0.15)" strokeWidth="12" />
          <circle cx="50" cy="50" r="42" fill="none" stroke="#10B981" strokeWidth="12"
            strokeDasharray={`${arc} ${C}`} strokeLinecap="round"
            style={{ transition: 'stroke-dasharray 0.6s ease' }} />
          <circle cx="50" cy="50" r="42" fill="none" stroke="rgba(248,113,113,0.5)" strokeWidth="12"
            strokeDasharray={`${C - arc} ${C}`} strokeDashoffset={-arc} strokeLinecap="round"
            style={{ transition: 'stroke-dasharray 0.6s ease, stroke-dashoffset 0.6s ease' }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-2xl font-bold text-white">{pct.toFixed(0)}%</span>
          <span className="text-[9px] text-slate-500 uppercase tracking-wider mt-0.5">Attempted</span>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm flex-shrink-0" style={{ background: '#10B981' }} />
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-emerald-400">{attempted}</span>
            <span className="text-[10px] text-slate-500">Attempted Exam</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm flex-shrink-0" style={{ background: 'rgba(248,113,113,0.5)' }} />
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-red-400">{notAttempted}</span>
            <span className="text-[10px] text-slate-500">Not Attempted</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Score Histogram ─────────────────────────────────────────────────────── */
function ScoreHistogram({ students }) {
  const attempted = students.filter(s => s.attempted && s.score != null);
  if (attempted.length === 0) return <p className="text-xs text-slate-500 text-center py-8">No exam scores yet</p>;
  const bins = [
    { label: '0-20',  range: [0, 20],  count: 0, color: '#F87171' },
    { label: '21-40', range: [21, 40], count: 0, color: '#FBBF24' },
    { label: '41-60', range: [41, 60], count: 0, color: '#06B6D4' },
    { label: '61-80', range: [61, 80], count: 0, color: '#10B981' },
  ];
  attempted.forEach(s => {
    const sc  = s.score || 0;
    const bin = bins.find(b => sc >= b.range[0] && sc <= b.range[1]);
    if (bin) bin.count++;
  });
  const maxCount = Math.max(...bins.map(b => b.count), 1);
  return (
    <div className="space-y-3">
      <div className="flex items-end justify-between gap-4 h-32">
        {bins.map(bin => (
          <div key={bin.label} className="flex-1 flex flex-col items-center gap-2">
            <span className="text-xs font-bold tabular-nums" style={{ color: bin.color, minHeight: 18 }}>
              {bin.count > 0 ? bin.count : ''}
            </span>
            <div className="w-full rounded-t-lg transition-all duration-500 ease-out"
              style={{ height: (bin.count / maxCount) * 120, background: `linear-gradient(180deg,${bin.color},${bin.color}88)`, minHeight: bin.count > 0 ? 8 : 0 }} />
            <span className="text-[10px] text-slate-400 font-mono">{bin.label}</span>
          </div>
        ))}
      </div>
      <p className="text-[9px] text-slate-500 text-center">Score ranges (out of 80)</p>
    </div>
  );
}

/* ─── Course tab badge ────────────────────────────────────────────────────── */
const COURSE_COLORS = {
  'Java FullStack':       { bg: 'rgba(251,146,60,0.12)',  border: 'rgba(251,146,60,0.3)',  text: '#FB923C' },
  'Python Data Science':  { bg: 'rgba(168,85,247,0.12)',  border: 'rgba(168,85,247,0.3)',  text: '#A855F7' },
  'Embedded C':           { bg: 'rgba(6,182,212,0.12)',   border: 'rgba(6,182,212,0.3)',   text: '#06B6D4' },
};
const courseColor = (name) => COURSE_COLORS[name] || { bg: 'rgba(100,116,139,0.12)', border: 'rgba(100,116,139,0.3)', text: '#94A3B8' };

/* ─── College Analytics Panel ────────────────────────────────────────────── */
function CollegeAnalyticsPanel({ college, onBack, onDownload, downloading }) {
  const [allStudents,     setAllStudents]     = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [chartStudents,   setChartStudents]   = useState([]);
  const [loadingChart,    setLoadingChart]    = useState(true);

  // Pagination Course page index
  const [currentPageIdx,  setCurrentPageIdx]  = useState(0);

  /* fetch ALL students once (up to 1000) — course tabs + chart both use this */
  const fetchAll = useCallback(async () => {
    setLoadingStudents(true);
    setLoadingChart(true);
    try {
      const res = await axios.get(`/admin/dashboard/colleges/${college._id}/students?limit=1000`);
      const list = res.data.students || [];
      setAllStudents(list);
      setChartStudents(list);
    } catch (e) { console.error(e); }
    finally { setLoadingStudents(false); setLoadingChart(false); }
  }, [college._id]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  /* derive pagination course list sorted specifically: Java FullStack first, then Python Data Science, then Embedded C */
  const paginationCourses = useMemo(() => {
    const active = [...new Set(allStudents.map(s => s.courseName).filter(Boolean))];
    const order = ['Java FullStack', 'Python Data Science', 'Embedded C'];
    active.sort((a, b) => {
      const idxA = order.indexOf(a);
      const idxB = order.indexOf(b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.localeCompare(b);
    });
    return active;
  }, [allStudents]);

  // Keep currentPageIdx in bounds
  useEffect(() => {
    if (currentPageIdx >= paginationCourses.length && paginationCourses.length > 0) {
      setCurrentPageIdx(0);
    }
  }, [paginationCourses, currentPageIdx]);

  const activePaginationCourse = paginationCourses[currentPageIdx] || null;

  /* filter by active pagination Course page */
  const courseFiltered = useMemo(() => {
    if (!activePaginationCourse) return [];
    return allStudents.filter(s => s.courseName === activePaginationCourse);
  }, [allStudents, activePaginationCourse]);

  /* dual-tier sort: CSR score desc → aggregate % desc */
  const sortedStudents = useMemo(() =>
    [...courseFiltered].sort((a, b) => {
      const scoreDiff = (b.score ?? -1) - (a.score ?? -1);
      if (scoreDiff !== 0) return scoreDiff;
      return (b.aggregate ?? 0) - (a.aggregate ?? 0);
    }),
    [courseFiltered]);

  const totalStudents = allStudents.length;

  /* compute domain branch distribution counts for the active page's course */
  const branchCountsForActivePage = useMemo(() => {
    const counts = {};
    courseFiltered.forEach(s => {
      if (s.branch) {
        counts[s.branch] = (counts[s.branch] || 0) + 1;
      }
    });
    return counts;
  }, [courseFiltered]);

  return (
    <div className="space-y-6 animate-fade-up">
      {/* ── Breadcrumb + Export ── */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3 flex-wrap">
          <button onClick={onBack}
            className="flex items-center gap-1.5 text-sm font-medium text-cyan-400 hover:text-white transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            Overview
          </button>
          <span className="text-slate-600">/</span>
          <h2 className="text-xl font-bold text-white truncate max-w-lg">{college.name}</h2>
          <span className="text-xs font-mono px-2 py-0.5 rounded-full"
            style={{ background:'rgba(6,182,212,0.1)', color:'#67E8F9', border:'1px solid rgba(6,182,212,0.2)' }}>
            {college.code}
          </span>
        </div>
        <button onClick={onDownload} disabled={downloading}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all disabled:opacity-50"
          style={{ background:'linear-gradient(135deg,#10B981,#059669)' }}>
          {downloading
            ? <><span className="w-3.5 h-3.5 rounded-full border-2 border-white border-t-transparent animate-spin" />Exporting…</>
            : <><svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>Export CSV</>}
        </button>
      </div>

      {/* ── Summary cards ── */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label:'Total Students',  value: totalStudents.toLocaleString(),                               color:'#06B6D4' },
          { label:'Attempted Exam',  value: allStudents.filter(s=>s.attempted).length,                    color:'#10B981' },
          { label:'Not Attempted',   value: allStudents.filter(s=>!s.attempted).length,                   color:'#F87171' },
          { label:'Avg CSR Score',   value: (() => {
              const att = allStudents.filter(s=>s.attempted && s.score!=null);
              return att.length ? (att.reduce((a,b)=>a+(b.score||0),0)/att.length).toFixed(1) : '—';
            })(),                                                                                           color:'#FBBF24' },
        ].map(c => (
          <div key={c.label} className="rounded-xl p-4 border"
            style={{ background:'rgba(15,23,42,0.6)', borderColor:'rgba(100,116,139,0.25)' }}>
            <p className="text-[10px] text-slate-500 uppercase tracking-wider">{c.label}</p>
            <p className="text-2xl font-bold mt-1" style={{ color: c.color }}>{c.value}</p>
          </div>
        ))}
      </div>

      {/* ── Charts ── */}
      <div className="rounded-2xl p-6 border"
        style={{ background:'rgba(15,23,42,0.7)', borderColor:'rgba(6,182,212,0.18)' }}>
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-sm font-bold text-white">College Analytics</h3>
            <p className="text-xs text-slate-500 mt-0.5">Exam participation and score distribution</p>
          </div>
          <span className="text-[10px] text-slate-500 font-mono">{college.location}</span>
        </div>
        {chartStudents.length > 0 ? (
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Exam Participation</h4>
              <DonutChart attempted={chartStudents.filter(s=>s.attempted).length}
                notAttempted={chartStudents.filter(s=>!s.attempted).length} />
            </div>
            <div>
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Score Distribution</h4>
              <ScoreHistogram students={chartStudents} />
            </div>
          </div>
        ) : loadingChart ? (
          <div className="w-full h-32 rounded-xl animate-pulse" style={{ background:'rgba(100,116,139,0.1)' }} />
        ) : (
          <p className="text-sm text-slate-500 py-8 text-center">No student data available yet.</p>
        )}
      </div>

      {/* ── Student Results table ── */}
      <div className="rounded-2xl border overflow-hidden"
        style={{ background:'rgba(15,23,42,0.7)', borderColor:'rgba(100,116,139,0.25)' }}>

        {/* Table header + controls */}
        <div className="px-5 py-4 border-b space-y-3"
          style={{ borderColor:'rgba(100,116,139,0.2)', background:'rgba(15,23,42,0.6)' }}>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <h3 className="text-sm font-bold text-white">Student Results</h3>
          </div>

          <p className="text-[10px] text-slate-500">
            Sorted by CSR Score ↓ · Aggregate % ↓ &nbsp;|&nbsp; Showing {sortedStudents.length} student{sortedStudents.length !== 1 ? 's' : ''}
          </p>
        </div>

        {/* ── Course-Based Pagination Wizard (top of table) ── */}
        <div className="flex items-center justify-between px-5 py-4 border-b flex-wrap gap-3"
          style={{ borderColor: 'rgba(100,116,139,0.15)', background: 'rgba(15,23,42,0.5)' }}>
          <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Course Page:</span>
          <div className="flex items-center gap-2 flex-wrap">
            {paginationCourses.map((cName, idx) => {
              const isActive = currentPageIdx === idx;
              const pageNum = idx + 1;
              const cc = courseColor(cName);
              return (
                <button
                  key={cName}
                  onClick={() => setCurrentPageIdx(idx)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border"
                  style={isActive
                    ? { background: cc.bg, borderColor: cc.border, color: cc.text, boxShadow: `0 0 12px ${cc.border}` }
                    : { background: 'rgba(15,23,42,0.6)', borderColor: 'rgba(100,116,139,0.15)', color: '#64748b' }}
                >
                  <span className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-extrabold bg-slate-900 border border-slate-700">
                    {pageNum}
                  </span>
                  <span>{cName}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Table body */}
        {loadingStudents ? (
          <div className="flex flex-col gap-2 p-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="w-full h-8 rounded-lg animate-pulse" style={{ background:'rgba(100,116,139,0.1)' }} />
            ))}
          </div>
        ) : sortedStudents.length === 0 ? (
          <p className="text-sm text-slate-500 text-center py-12">No student records match the current filter.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="text-[10px] uppercase tracking-wider text-slate-500 font-bold border-b"
                style={{ borderColor:'rgba(100,116,139,0.2)', background:'rgba(15,23,42,0.8)' }}>
                <tr>
                  <th className="px-5 py-3">Rank</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Course</th>
                  <th className="px-5 py-3">Branch</th>
                  <th className="px-5 py-3">Aggregate %</th>
                  <th className="px-5 py-3">Attempted</th>
                  <th className="px-5 py-3 text-right">CSR Score ↓</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/30">
                {sortedStudents.map((s, idx) => {
                  const cc = courseColor(s.courseName);
                  return (
                    <tr key={s._id} className={`transition-colors hover:bg-slate-800/30 ${s.isHighestScorer ? 'bg-amber-500/5' : ''}`}>
                      <td className="px-5 py-3 font-mono text-slate-500">{idx + 1}</td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className={`font-semibold ${s.isHighestScorer ? 'text-amber-400' : 'text-white'}`}>{s.name}</span>
                          {s.isHighestScorer && (
                            <span className="text-[8px] font-extrabold px-1 rounded"
                              style={{ background:'rgba(251,191,36,0.15)', color:'#FCD34D', border:'1px solid rgba(251,191,36,0.25)' }}>
                              👑 TOP
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        {s.courseName ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold"
                            style={{ background: cc.bg, color: cc.text, border:`1px solid ${cc.border}` }}>
                            {s.courseName}
                          </span>
                        ) : <span className="text-slate-600">—</span>}
                      </td>
                      <td className="px-5 py-3 text-slate-400">{s.branch}</td>
                      <td className="px-5 py-3 font-mono">{s.aggregate}%</td>
                      <td className="px-5 py-3">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium border ${s.attempted ? 'text-emerald-400 border-emerald-500/20' : 'text-slate-500 border-slate-700'}`}
                          style={{ background: s.attempted ? 'rgba(16,185,129,0.08)' : 'rgba(15,23,42,0.5)' }}>
                          {s.attempted ? 'Yes' : 'No'}
                        </span>
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-bold">
                        {s.attempted ? <span className="text-emerald-400">{s.score}</span> : <span className="text-slate-600">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}



      </div>
    </div>
  );
}

/* ─── Main Overview ───────────────────────────────────────────────────────── */
export default function Overview() {
  const { allColleges, loadingColleges } = useAdminAuth();

  const [stats,            setStats]           = useState({ totalColleges:0, totalStudents:0, totalTestsConducted:0 });
  const [loadingStats,     setLoadingStats]    = useState(true);
  const [searchText,       setSearchText]      = useState('');
  const [locationFilter,   setLocationFilter]  = useState('');
  const [stateFilter,      setStateFilter]     = useState('');
  const [analyticsCollege, setAnalyticsCollege]= useState(null);
  const [downloading,      setDownloading]     = useState(false);

  const ITEMS_PER_PAGE = 10;
  const [page, setPage] = useState(1);

  const locations = useMemo(() =>
    [...new Set(allColleges.map(c=>c.location).filter(Boolean))].sort(), [allColleges]);

  const states = useMemo(() =>
    [...new Set(allColleges.map(c=>stateToCode(c.state)).filter(Boolean))].sort(), [allColleges]);

  const filtered = useMemo(() => {
    let list = allColleges;
    if (searchText.trim()) {
      const q = searchText.toLowerCase();
      list = list.filter(c => c.name?.toLowerCase().includes(q) || c.code?.toLowerCase().includes(q) || c.location?.toLowerCase().includes(q) || stateToCode(c.state).toLowerCase().includes(q));
    }
    if (locationFilter) list = list.filter(c => c.location === locationFilter);
    if (stateFilter)    list = list.filter(c => stateToCode(c.state) === stateFilter);
    return list;
  }, [allColleges, searchText, locationFilter, stateFilter]);

  const totalPages    = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const pagedColleges = filtered.slice((page-1)*ITEMS_PER_PAGE, page*ITEMS_PER_PAGE);

  useEffect(() => { setPage(1); }, [searchText, locationFilter, stateFilter]);

  useEffect(() => {
    setLoadingStats(true);
    axios.get(`${DASHBOARD_PATH}/overview`)
      .then(res => { if (res.data?.data) setStats(res.data.data); })
      .catch(console.error)
      .finally(() => setLoadingStats(false));
  }, [allColleges]);

  const handleDownload = async () => {
    if (!analyticsCollege) return;
    setDownloading(true);
    try {
      const res = await axios.get(`${DASHBOARD_PATH}/colleges/${analyticsCollege._id}/export`, { responseType:'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type:'text/csv;charset=utf-8;' }));
      const a   = document.createElement('a');
      a.href = url; a.download = `${analyticsCollege.name.replace(/[^a-zA-Z0-9]/g,'_')}_Students.csv`;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (e) { console.error(e); alert('Export failed.'); }
    finally { setDownloading(false); }
  };

  if (analyticsCollege) {
    return (
      <CollegeAnalyticsPanel
        college={analyticsCollege}
        onBack={() => setAnalyticsCollege(null)}
        onDownload={handleDownload}
        downloading={downloading} />
    );
  }

  return (
    <div className="space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          { label:'Registered Colleges', value:stats.totalColleges, color:'#06B6D4',
            icon:'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
          { label:'Total Students', value:stats.totalStudents.toLocaleString(), color:'#A855F7',
            icon:'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
          { label:'CSR Exams Attempted', value:stats.totalTestsConducted.toLocaleString(), color:'#10B981',
            icon:'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
        ].map(card => (
          <div key={card.label} className="border border-slate-700/50 rounded-2xl p-5 flex flex-col gap-3"
            style={{ backgroundColor:'rgba(30,41,59,0.4)' }}>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 text-xs font-semibold uppercase tracking-wider">{card.label}</span>
              <div className="w-8 h-8 rounded-lg flex items-center justify-center"
                style={{ background:`${card.color}18`, border:`1px solid ${card.color}30` }}>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} style={{ color:card.color }}>
                  <path strokeLinecap="round" strokeLinejoin="round" d={card.icon} />
                </svg>
              </div>
            </div>
            {loadingStats
              ? <div className="w-20 h-8 bg-slate-800/80 rounded-lg animate-pulse" />
              : <span className="text-3xl font-bold tabular-nums" style={{ color:card.color }}>{card.value}</span>}
          </div>
        ))}
      </div>

      {/* College table */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-2xl p-6">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-white">College Affiliates</h3>
              <p className="text-slate-400 text-xs mt-0.5">
                {allColleges.length} institution{allColleges.length!==1?'s':''} · click Stats to view full analytics
              </p>
            </div>
          </div>

          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input type="text" placeholder="Search by college name, code or location…"
                value={searchText} onChange={e=>setSearchText(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500/50 transition-all" />
            </div>
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0zM15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <select value={locationFilter} onChange={e=>setLocationFilter(e.target.value)}
                className="pl-9 pr-8 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-500/50 transition-all appearance-none cursor-pointer min-w-[180px]">
                <option value="">All Locations</option>
                {locations.map(loc=><option key={loc} value={loc}>{loc}</option>)}
              </select>
              <svg className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
            <div className="relative">
              <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <select value={stateFilter} onChange={e=>setStateFilter(e.target.value)}
                className="pl-9 pr-8 py-2 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:border-cyan-500/50 transition-all appearance-none cursor-pointer min-w-[180px]">
                <option value="">All States</option>
                {states.map(st=>{ const key = st ?? ''; return <option key={key} value={st}>{st}</option>;})}
              </select>
              <svg className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </div>
            {(searchText || locationFilter || stateFilter) && (
              <button onClick={()=>{setSearchText('');setLocationFilter('');setStateFilter('');}}
                className="px-3.5 py-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800 transition-colors text-xs font-medium flex items-center gap-1.5 whitespace-nowrap">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                Clear
              </button>
            )}
          </div>

          {/* Table */}
          {loadingColleges ? (
            <div className="flex items-center justify-center py-20">
              <span className="w-8 h-8 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
            </div>
          ) : pagedColleges.length === 0 ? (
            <div className="text-center py-16 text-slate-500">
              <svg className="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <p className="font-medium text-sm">
                {allColleges.length === 0 ? 'No colleges added yet.' : 'No colleges match your search.'}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="overflow-x-auto rounded-xl border border-slate-700/50">
                <table className="w-full text-left text-sm text-slate-300">
                  <thead className="bg-slate-900/50 text-xs uppercase tracking-widest text-slate-500 font-semibold border-b border-slate-700/50">
                    <tr>
                      <th className="px-5 py-3">SNo</th>
                      <th className="px-5 py-3">College Name</th>
                      <th className="px-5 py-3">Code</th>
                      <th className="px-5 py-3">Location</th>
                      <th className="px-5 py-3">State</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Stats</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/40">
                    {pagedColleges.map((college, index) => (
                      <tr key={college._id} className="hover:bg-slate-800/20 transition-colors">
                        <td className="px-5 py-3.5 font-mono text-slate-500 text-xs">{(page-1)*ITEMS_PER_PAGE+index+1}</td>
                        <td className="px-5 py-3.5 font-medium text-white">{college.name}</td>
                        <td className="px-5 py-3.5 font-mono text-xs text-cyan-400 font-semibold">{college.code}</td>
                         <td className="px-5 py-3.5 text-xs text-slate-400">{college.location}</td>
                         <td className="px-5 py-3.5 text-xs text-slate-400">{stateToCode(college.state) || '—'}</td>
                         <td className="px-5 py-3.5">
                          {college.isActive
                            ? <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-medium"><span className="w-1 h-1 rounded-full bg-emerald-400" />Active</span>
                            : <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-medium"><span className="w-1 h-1 rounded-full bg-slate-600" />Inactive</span>}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button onClick={() => setAnalyticsCollege(college)}
                            className="px-3 py-1.5 rounded-lg text-cyan-400 hover:text-cyan-300 border border-slate-600/30 text-xs font-semibold transition-all hover:scale-[1.02] hover:bg-cyan-400/10">
                            Stats →
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-500 font-medium">Page {page} of {totalPages}</span>
                  <div className="flex items-center gap-2">
                    <button onClick={()=>setPage(p=>Math.max(1,p-1))} disabled={page===1}
                      className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-400 hover:text-white disabled:opacity-30 hover:bg-slate-800 transition-colors">Prev</button>
                    <button onClick={()=>setPage(p=>Math.min(totalPages,p+1))} disabled={page===totalPages}
                      className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs font-medium text-slate-400 hover:text-white disabled:opacity-30 hover:bg-slate-800 transition-colors">Next</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
