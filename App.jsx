import React, { useEffect, useMemo, useState } from "react";
import { Activity, BrainCircuit, ChartNoAxesCombined, ShieldCheck, Radio, Settings2, CircleHelp, Zap, Target, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { getHealth, getProviderStatus, getLiveFixtures, getFixturesByDate, getFixtureOdds, postAnalysis } from "./api";

const marketOptions = [
  ["home_win", "فوز الفريق المضيف"], ["draw", "تعادل"], ["away_win", "فوز الفريق الضيف"],
  ["over_1_5", "Over 1.5 Goals"], ["over_2_5", "Over 2.5 Goals"], ["over_3_5", "Over 3.5 Goals"],
  ["under_2_5", "Under 2.5 Goals"], ["btts_yes", "BTTS – نعم"], ["btts_no", "BTTS – لا"],
];
const today = new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Casablanca" });
function extractProviderOdds(payload) {
  const mapped = {};
  const rows = Array.isArray(payload) ? payload : [];
  const add = (key, value) => { const n = Number(value); if (Number.isFinite(n) && n > 1 && !mapped[key]) mapped[key] = String(n); };
  for (const fixture of rows) for (const bookmaker of (fixture.bookmakers || [])) {
    for (const bet of (bookmaker.bets || [])) {
      const name = String(bet.name || "").toLowerCase();
      for (const item of (bet.values || [])) {
        const label = String(item.value || "").toLowerCase().replace(/\s+/g, " ").trim();
        if (/match winner|1x2|fulltime result/.test(name)) {
          if (label === "home" || label === "1") add("home_win", item.odd);
          if (label === "draw" || label === "x") add("draw", item.odd);
          if (label === "away" || label === "2") add("away_win", item.odd);
        }
        if (/both teams.*score|btts/.test(name)) {
          if (label === "yes") add("btts_yes", item.odd);
          if (label === "no") add("btts_no", item.odd);
        }
        if (/goals over\/under|over\/under|total goals/.test(name)) {
          const match = label.match(/(over|under)\s*(\d+(?:\.\d+)?)/);
          if (match) add(`${match[1]}_${match[2].replace(".", "_")}`, item.odd);
        }
      }
    }
    if (Object.keys(mapped).length) return mapped;
  }
  return mapped;
}

export default function App() {
  const [health, setHealth] = useState(null);
  const [provider, setProvider] = useState(null);
  const [fixtures, setFixtures] = useState([]);
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [home, setHome] = useState("الفريق المضيف");
  const [away, setAway] = useState("الفريق الضيف");
  const [homeXg, setHomeXg] = useState("1.45");
  const [awayXg, setAwayXg] = useState("1.10");
  const [odds, setOdds] = useState({ home_win: "2.10", draw: "3.20", away_win: "3.60", over_2_5: "1.90", btts_yes: "1.85" });
  const [analysis, setAnalysis] = useState(null);
  const [selectedFixture, setSelectedFixture] = useState("");
  const [fixtureOdds, setFixtureOdds] = useState(null);

  async function refreshStatus() {
    const [h, p] = await Promise.allSettled([getHealth(), getProviderStatus()]);
    setHealth(h.status === "fulfilled" ? h.value : { status: "offline" });
    setProvider(p.status === "fulfilled" ? p.value : { connected: false, message: p.reason?.message || "API key not configured" });
  }
  async function loadFixtures() {
    setBusy(true); setError("");
    try { const data = await getFixturesByDate(date); setFixtures(data.fixtures || []); }
    catch (e) { setError(e.message); setFixtures([]); }
    finally { setBusy(false); }
  }
  async function loadLive() {
    setBusy(true); setError("");
    try { const data = await getLiveFixtures(); setFixtures(data.fixtures || []); }
    catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  useEffect(() => { refreshStatus(); }, []);

  async function runAnalysis(e) {
    e.preventDefault(); setBusy(true); setError(""); setAnalysis(null);
    const manual_odds = Object.fromEntries(Object.entries(odds).filter(([,v]) => String(v).trim() !== "").map(([k,v]) => [k, Number(v)]));
    try {
      const result = await postAnalysis("/analysis/pro", {
        home_team: home, away_team: away,
        home_expected_goals: Number(homeXg), away_expected_goals: Number(awayXg),
        max_goals: 10, manual_odds,
      });
      setAnalysis(result);
    } catch (e) { setError(e.message); }
    finally { setBusy(false); }
  }
  async function chooseFixture(f) {
    setSelectedFixture(String(f.fixture.id));
    setHome(f.teams.home.name); setAway(f.teams.away.name);
    setFixtureOdds(null); setError("");
    try { const data = await getFixtureOdds(f.fixture.id); setFixtureOdds(data.odds || []); const extracted = extractProviderOdds(data.odds || []); if (Object.keys(extracted).length) setOdds(o => ({ ...o, ...extracted })); }
    catch (e) { setError(`تعذر جلب Odds ديال الماتش: ${e.message}`); }
  }
  const valueEntries = useMemo(() => Object.entries(analysis?.value_analysis || {}), [analysis]);
  const percent = (v) => `${(v * 100).toFixed(1)}%`;

  return <div className="app" dir="rtl">
    <aside className="sidebar">
      <div className="brand"><div className="brand-icon"><BrainCircuit size={22}/></div><div><b>AI Betting</b><small>ANALYZER PRO</small></div></div>
      <div className="nav-label">القائمة الرئيسية</div>
      <a className="nav active"><ChartNoAxesCombined size={18}/> Dashboard</a>
      <a className="nav"><Radio size={18}/> المباريات</a>
      <a className="nav"><Target size={18}/> تحليل PRO</a>
      <a className="nav"><Activity size={18}/> Odds & Markets</a>
      <div className="nav-label lower">النظام</div>
      <a className="nav"><Settings2 size={18}/> الإعدادات</a>
      <div className="sidebar-bottom"><ShieldCheck size={18}/><span>تحليل مسؤول<br/><small>لا توجد ضمانات للربح</small></span></div>
    </aside>
    <main className="main">
      <header className="topbar">
        <div><div className="eyebrow">مركز التحليل الإحصائي</div><h1>AI Betting Analyzer PRO</h1></div>
        <div className="top-actions"><span className="mode"><span className="pulse"/> {health?.status === "ok" ? "BACKEND ONLINE" : "BACKEND OFFLINE"}</span><button className="icon-btn" onClick={refreshStatus} title="تحديث الحالة"><RefreshCw size={17}/></button></div>
      </header>
      <section className="welcome"><div><span className="tag"><Zap size={13}/> POISSON + DIXON-COLES ENSEMBLE</span><h2>حلّل الماتش بالمعطيات وقارنها مع السوق.</h2><p>احتمالات إحصائية، Fair Odds، Expected Value ومقارنة الأودز اليدوية مع بيانات API.</p></div><div className="welcome-mark"><BrainCircuit size={76}/></div></section>
      <section className="stats-grid">
        <div className="stat-card"><div className="stat-icon purple"><Activity size={19}/></div><span>الماتشات المعروضة</span><strong>{fixtures.length}</strong><small>حسب التاريخ المختار</small></div>
        <div className="stat-card"><div className="stat-icon green"><Target size={19}/></div><span>فرص Value المحتملة</span><strong>{valueEntries.filter(([,v])=>v.decision==="POTENTIAL_VALUE").length}</strong><small>من آخر تحليل</small></div>
        <div className="stat-card"><div className="stat-icon blue"><ChartNoAxesCombined size={19}/></div><span>النموذج</span><strong>PRO</strong><small>Poisson + Dixon-Coles</small></div>
        <div className="stat-card"><div className="stat-icon amber">{provider?.connected ? <Wifi size={19}/> : <WifiOff size={19}/>}</div><span>API-Football</span><strong className="status">{provider?.connected ? "CONNECTED" : "NOT CONNECTED"}</strong><small>{provider?.connected ? "تم الاتصال بالمزود" : "راجع API Key في backend/.env"}</small></div>
      </section>
      {error && <div className="notice">{error}</div>}
      <div className="section-heading"><div><h3>المباريات والبيانات</h3><p>جلب المباريات من API-Football حسب التاريخ</p></div><span className="demo-pill">LIVE API</span></div>
      <section className="panel" style={{marginBottom:22}}>
        <div className="two-inputs"><div><label>تاريخ المباريات</label><input type="date" value={date} onChange={e=>setDate(e.target.value)}/></div><div className="fixture-actions"><button onClick={loadFixtures} disabled={busy}>مباريات التاريخ</button><button onClick={loadLive} disabled={busy}>مباشر الآن</button></div></div>
        {busy && <p>جاري تحميل البيانات...</p>}
        {fixtures.length > 0 ? <div className="fixtures-list">{fixtures.map(f=><button className={`fixture-row ${selectedFixture===String(f.fixture.id)?"selected":""}`} key={f.fixture.id} onClick={()=>chooseFixture(f)}><span>{f.league?.name || "Competition"}</span><b>{f.teams.home.name} — {f.teams.away.name}</b><small>{f.fixture.status?.short} · {f.fixture.date ? new Date(f.fixture.date).toLocaleString("fr-MA") : ""}</small></button>)}</div> : <p className="data-warning">ما كايناش مباريات محملة. اختار التاريخ أو ضغط على مباشر الآن.</p>}
        {fixtureOdds && <div className="data-warning">تم جلب {fixtureOdds.length} سجل Odds من API-Football. تم ملء الأسواق التي أمكن التعرف عليها تلقائياً في خانات Odds اليدوية؛ راجع القيم قبل التحليل لأن أسماء الأسواق تختلف حسب المزود والبطولة.</div>}
      </section>
      <div className="section-heading"><div><h3>محرك التحليل PRO</h3><p>دخل xG والأودز باش تحسب الاحتمالات والقيمة النظرية</p></div><span className="demo-pill">STATISTICAL MODEL</span></div>
      <form className="panel pro-form" onSubmit={runAnalysis}>
        <div className="two-inputs"><div><label>الفريق المضيف</label><input value={home} onChange={e=>setHome(e.target.value)} required/></div><div><label>الفريق الضيف</label><input value={away} onChange={e=>setAway(e.target.value)} required/></div></div>
        <div className="two-inputs"><div><label>Expected Goals – Home (xG)</label><input type="number" min="0.05" max="5" step="0.05" value={homeXg} onChange={e=>setHomeXg(e.target.value)} required/></div><div><label>Expected Goals – Away (xG)</label><input type="number" min="0.05" max="5" step="0.05" value={awayXg} onChange={e=>setAwayXg(e.target.value)} required/></div></div>
        <h4>Odds اليدوية (اختياري)</h4><div className="odds-grid">{marketOptions.map(([key,label])=><div key={key}><label>{label}</label><input type="number" min="1.01" max="1000" step="0.01" placeholder="مثلاً 1.85" value={odds[key] || ""} onChange={e=>setOdds(o=>({...o,[key]:e.target.value}))}/></div>)}</div>
        <button type="submit" disabled={busy}>{busy ? "جاري التحليل..." : "ابدأ تحليل PRO"}</button>
      </form>
      {analysis && <>
        <div className="section-heading"><div><h3>نتائج التحليل</h3><p>{analysis.model} · {home} ضد {away}</p></div><span className="demo-pill">MODEL OUTPUT</span></div>
        <section className="panel results-panel">
          <h4>احتمالات الأسواق</h4><div className="prob-grid">{Object.entries(analysis.probabilities).map(([k,v])=><div className="prob-item" key={k}><span>{marketOptions.find(m=>m[0]===k)?.[1] || k.replaceAll("_"," ")}</span><b>{percent(v)}</b></div>)}</div>
          <h4>Value Analysis</h4>{valueEntries.length ? <div className="value-table">{valueEntries.map(([k,v])=><div className="value-row" key={k}><b>{marketOptions.find(m=>m[0]===k)?.[1] || k}</b><span>Fair Odds: {v.fair_odds.toFixed(2)}</span><span>EV: {v.expected_value_percent>0?"+":""}{v.expected_value_percent}%</span><strong className={v.decision==="POTENTIAL_VALUE"?"positive":"negative"}>{v.decision}</strong></div>)}</div> : <p>دخل Odds يدوياً باش تشوف تحليل القيمة.</p>}
          <h4>أكثر النتائج الصحيحة احتمالاً</h4><div className="score-list">{analysis.top_scorelines.map(s=><span key={s.score}>{s.score} · {percent(s.probability)}</span>)}</div>
          <p className="data-warning">{analysis.warning} النموذج الحالي baseline إحصائي وليس AI متعلماً أو معايراً. {analysis.limitations?.join(" ")}</p>
        </section>
      </>}
      <section className="panel roadmap"><div className="panel-head"><span><Zap size={17}/> مراحل التطوير</span><span className="progress-text">3 / 4</span></div><div className="steps"><div className="step done"><span>01</span><div><b>Dashboard</b><small>واجهة وربط أساسي</small></div></div><div className="step done"><span>02</span><div><b>API Integration</b><small>Fixtures, statistics & odds endpoints</small></div></div><div className="step done"><span>03</span><div><b>Statistical PRO Engine</b><small>Poisson + Dixon-Coles + EV</small></div></div><div className="step"><span>04</span><div><b>Backtesting & Calibration</b><small>قياس الأداء التاريخي قبل أي اعتماد</small></div></div></div></section>
      <footer>AI Betting Analyzer · v0.4 PRO · أداة تحليل احتمالات وليست نصيحة مالية أو ضماناً للربح.</footer>
    </main>
  </div>;
}
