"use client";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Braces,
  CalendarDays,
  ChevronRight,
  Code2,
  Flame,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Medal,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { db, allRows } from "../lib/client";
import {
  today,
  shift,
  monday,
  seed,
  standings,
  streak,
  total,
} from "../lib/stats.mjs";
import { Avatar, Board, Chart, LogEditor } from "./widgets";
import Scenery from "./scenery";
const tabs = [
  ["Overview", LayoutDashboard],
  ["Practice log", BookOpen],
  ["Leaderboard", Trophy],
];
const demoKey = "algoparty.demo.v1";
function monthStart(day) {
  return day.slice(0, 7) + "-01";
}
function Logo() {
  return (
    <div className="logo">
      <span>
        <Gamepad2 size={25} />
      </span>
      Algo<span className="purple">Party</span>
    </div>
  );
}
function Auth({ onDemo }) {
  const [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  async function submit(e) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setMsg("");
    try {
      const creds = {
        email: f.get("email").trim(),
        password: f.get("password"),
      };
      const res = signup
        ? await db.auth.signUp({
            ...creds,
            options: {
              emailRedirectTo: location.origin,
              data: { display_name: f.get("name").trim() },
            },
          })
        : await db.auth.signInWithPassword(creds);
      if (res.error) throw res.error;
      if (signup && !res.data.session)
        setMsg("Check your email to confirm your account, then sign in.");
    } catch (err) {
      setMsg(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="gate">
      <div className="login">
        <Logo />
        <h1>{signup ? "Join your party" : "Welcome back"}</h1>
        <p>Sign in or create an account to join the study group.</p>
        <form onSubmit={submit}>
          {signup && (
            <label>
              Display name
              <input required name="name" maxLength={40} />
            </label>
          )}
          <label>
            Email
            <input required type="email" name="email" autoComplete="email" />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              name="password"
              minLength={6}
              autoComplete={signup ? "new-password" : "current-password"}
            />
          </label>
          {msg && <p role="status">{msg}</p>}
          <button className="primary" disabled={busy}>
            {signup ? "Create account" : "Sign in"}
          </button>
        </form>
        <button
          className="textbtn"
          onClick={() => {
            setSignup(!signup);
            setMsg("");
          }}
        >
          {signup ? "Already a member? Sign in" : "Create an account"}
        </button>
        <button className="textbtn" onClick={onDemo}>
          Explore demo
        </button>
      </div>
    </main>
  );
}
export default function Page() {
  const [demo, setDemo] = useState(!db),
    [session, setSession] = useState(undefined),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [day, setDay] = useState("");
  const [tab, setTab] = useState("Overview"),
    [focus, setFocus] = useState(""),
    [period, setPeriod] = useState("Week"),
    [editor, setEditor] = useState(null);
  const me = demo ? "demo-0" : session?.user.id;
  useEffect(() => {
    setDay(today());
    const timer = setInterval(() => setDay(today()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!db) return;
    const {
      data: { subscription },
    } = db.auth.onAuthStateChange((_, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!day) return;
    let active = true;
    setError("");
    if (demo) {
      try {
        const saved = localStorage.getItem(demoKey);
        setData(saved ? JSON.parse(saved) : seed(day));
      } catch {
        setData(seed(day));
      }
      return;
    }
    setData(null);
    if (!me) return;
    let fetching = false;
    let joined = false;
    async function sync() {
      if (fetching) return;
      fetching = true;
      try {
        if (!joined) {
          const { error } = await db.rpc("join_party", {
            display_name: (
              session.user.user_metadata?.display_name ||
              session.user.email.split("@")[0]
            ).slice(0, 40),
          });
          if (error) throw error;
          joined = true;
        }
        const [members, logs] = await Promise.all([
          allRows("members"),
          allRows("logs"),
        ]);
        if (active) {
          setData({ members, logs });
          setError("");
        }
      } catch (e) {
        if (active) setError(e.message);
      } finally {
        fetching = false;
      }
    }
    sync();
    window.addEventListener("focus", sync);
    return () => {
      active = false;
      window.removeEventListener("focus", sync);
    };
  }, [demo, me, day, retry]);
  function nav(dest) {
    setTab(dest);
    setFocus("");
  }
  function profile(id) {
    setFocus(id);
    setTab("Member profile");
  }
  async function leave() {
    if (!demo) {
      const { error } = await db.auth.signOut({ scope: "local" });
      if (error) {
        setError(error.message);
        return;
      }
    }
    setData(null);
    setDemo(false);
    nav("Overview");
  }
  if (!demo && session === null)
    return (
      <Auth
        onDemo={() => {
          setData(null);
          setDemo(true);
        }}
      />
    );
  const mine = data?.members.find((m) => m.id === me);
  if (!data || !mine)
    return (
      <main className="gate">
        <div className="login">
          <Logo />
          <p role="status">{error || "Opening your study dashboard…"}</p>
          {error && (
            <>
              <button
                className="primary"
                onClick={() => setRetry((r) => r + 1)}
              >
                Try again
              </button>
              <button className="textbtn" onClick={leave}>
                Sign out
              </button>
            </>
          )}
        </div>
      </main>
    );
  const person = data.members.find((m) => m.id === focus) || mine;
  const logs = data.logs
    .filter((l) => l.member_id === person.id)
    .sort(
      (a, b) =>
        b.day.localeCompare(a.day) || Number(!!b.title) - Number(!!a.title),
    );
  const solves = total(logs),
    xp = solves * 10,
    level = Math.floor(xp / 100) + 1;
  const week = monday(day);
  const weekly = standings(data.members, data.logs, week);
  const board = standings(
    data.members,
    data.logs,
    period === "Week" ? week : period === "Month" ? monthStart(day) : "",
  );
  const weekGroup = total(data.logs.filter((l) => l.day >= week));
  const groupTarget = 30;
  const own = person.id === me;
  async function describe(entry, source) {
    const detail = {
      ...entry,
      title: entry.title.trim(),
      url: entry.url.trim().replace(/[/]$/, ""),
      member_id: me,
      day: source.day,
      count: 1,
    };
    if (!detail.title && !detail.url)
      throw new Error("Enter a problem name or URL.");
    if (
      detail.url &&
      data.logs.some((l) => l.member_id === me && l.url === detail.url)
    )
      throw new Error("You already logged this problem.");
    if (!demo) {
      const { error } = await db.rpc("describe_solve", {
        source_id: source.id,
        new_id: detail.id,
        problem_name: detail.title,
        problem_url: detail.url,
        problem_topic: detail.topic,
        problem_difficulty: detail.difficulty,
      });
      if (error) throw error;
      setRetry((n) => n + 1);
      return;
    }
    const logs = data.logs.filter((l) => l.id !== source.id);
    if (source.count > 1) logs.push({ ...source, count: source.count - 1 });
    logs.push(detail);
    const next = { ...data, logs };
    localStorage.setItem(demoKey, JSON.stringify(next));
    setData(next);
  }
  async function persist(entry, remove = false) {
    const existing = data.logs.find((r) => r.id === entry.id);
    if (existing && existing.member_id !== me)
      throw new Error("Only the author can edit a log.");
    const record = {
      ...entry,
      member_id: me,
      url: entry.url.trim().replace(/[/]$/, ""),
      title: entry.title.trim(),
    };
    if (
      !remove &&
      record.url &&
      data.logs.some(
        (l) => l.member_id === me && l.id !== record.id && l.url === record.url,
      )
    )
      throw new Error("You already logged this problem.");
    if (!demo) {
      const { id, member_id, ...fields } = record;
      const res = remove
        ? await db.from("logs").delete().eq("id", id).select("id").single()
        : existing
          ? await db
              .from("logs")
              .update(fields)
              .eq("id", id)
              .select("id")
              .single()
          : await db.from("logs").insert(record);
      if (res.error) throw res.error;
    }
    const next = {
      ...data,
      logs: [
        ...data.logs.filter((l) => l.id !== entry.id),
        ...(remove ? [] : [record]),
      ],
    };
    if (demo) localStorage.setItem(demoKey, JSON.stringify(next));
    setData(next);
  }
  const publicView = tab === "Overview" || tab === "Member profile";
  function history(limit, brief = false) {
    const rows = logs.slice(0, limit);
    return (
      <section className="panel">
        <div className="panelhead">
          <h2>
            <BookOpen /> {brief ? "Recent practice" : "Practice entries"}
          </h2>
          {brief && own && (
            <button className="textbtn" onClick={() => nav("Practice log")}>
              View log <ChevronRight size={14} />
            </button>
          )}
        </div>
        {!rows.length && (
          <p className="empty">
            Practice entries will appear here after the first solve.
          </p>
        )}
        {rows.map((l) => (
          <div className="history" key={l.id}>
            <span className="codeicon">
              <Code2 size={18} />
            </span>
            <div className="history-details">
              <strong>
                {l.title ||
                  l.count + " problem" + (l.count === 1 ? "" : "s") + " solved"}
              </strong>
              <small>
                {l.day}
                {l.topic ? " · " + l.topic : ""}
                {l.url && (
                  <>
                    {" "}
                    ·{" "}
                    <a href={l.url} rel="noreferrer" target="_blank">
                      Problem link
                    </a>
                  </>
                )}
              </small>
              {own && !l.title && !l.url && (
                <button
                  className="textbtn name-solve"
                  onClick={() => setEditor({ source: l })}
                >
                  Name a solve
                </button>
              )}
            </div>
            <span className="history-difficulty">
              {l.difficulty && (
                <em className={"pill " + l.difficulty}>{l.difficulty}</em>
              )}
            </span>
            {own && (
              <div className="history-actions">
                <button className="textbtn" onClick={() => setEditor(l)}>
                  Edit
                </button>
              </div>
            )}
          </div>
        ))}
      </section>
    );
  }
  return (
    <div className="shell">
      <aside>
        <Logo />
        <div className="sidebody">
          <div className="navgroup">WORKSPACE</div>
          <nav>
            {tabs.map(([name, Icon]) => (
              <button
                className={tab === name ? "selected" : ""}
                key={name}
                onClick={() => nav(name)}
              >
                <Icon size={18} />
                {name}
              </button>
            ))}
          </nav>
          <div className="sidebottom">
            <div className="partylogo">
              <Users size={17} />
            </div>
            <div>
              <strong>Study party</strong>
              <small>{data.members.length} members</small>
            </div>
          </div>
        </div>
      </aside>
      <main className="workspace">
        <header>
          <div className="breadcrumb">
            Workspace <ChevronRight size={13} /> <b>{tab}</b>
          </div>
          <div className="account">
            {demo && <span className="demobadge">Demo workspace</span>}
            <Avatar name={mine.name} />
            {db && (
              <button
                className="iconbtn"
                aria-label={demo ? "Leave demo" : "Sign out"}
                onClick={leave}
              >
                <LogOut size={16} />
              </button>
            )}
          </div>
        </header>
        <div className="content">
          {error && <p role="alert">{error}</p>}
          <div className="heading">
            <div>
              <div className="date">
                <CalendarDays size={14} />
                {new Date(day + "T12:00Z").toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </div>
              <h1>
                {tab === "Overview"
                  ? "Study dashboard"
                  : tab === "Member profile"
                    ? person.name
                    : tab}
              </h1>
            </div>
            <button className="primary" onClick={() => setEditor({})}>
              <Plus size={18} /> Log practice
            </button>
          </div>
          {publicView && (
            <>
              <section className="hero">
                <Scenery />
                <div className="heroin">
                  <div className="eyebrow">
                    <Sparkles size={14} /> PLAYER PROGRESS
                  </div>
                  <h2>
                    {own
                      ? "Your level"
                      : person.name.split(" ")[0] + "’s level"}{" "}
                    <span>{String(level).padStart(2, "0")}</span>
                  </h2>
                  <div className="xplabel">
                    <span>
                      <Zap size={14} />
                      {xp.toLocaleString()} XP
                    </span>
                    <span>
                      {100 - (xp % 100)} XP to level {level + 1}
                    </span>
                  </div>
                  <div className="track">
                    <i style={{ width: (xp % 100) + "%" }} />
                  </div>
                </div>
              </section>
              <div className="stats">
                {[
                  [Braces, "Problems solved", solves, "All time", "violet"],
                  [Flame, "Current streak", streak(logs, day), "days", "peach"],
                  [
                    Trophy,
                    "Weekly rank",
                    "#" + weekly.find((m) => m.id === person.id)?.rank,
                    "in your party",
                    "gold",
                  ],
                  [
                    Target,
                    "Weekly solves",
                    total(logs.filter((l) => l.day >= week)),
                    "this week",
                    "mint",
                  ],
                ].map(([Icon, label, n, unit, color]) => (
                  <section className="stat" key={label}>
                    <span className={"statIcon " + color}>
                      <Icon size={19} />
                    </span>
                    <p>{label}</p>
                    <strong>{n}</strong>
                    <small>{unit}</small>
                  </section>
                ))}
              </div>
              <div className="grid">
                <Chart
                  day={day}
                  logs={logs}
                  compareLogs={
                    own ? null : data.logs.filter((l) => l.member_id === me)
                  }
                />
                <section className="panel">
                  <div className="panelhead">
                    <h2>
                      <Trophy /> Party leaderboard
                    </h2>
                  </div>
                  <div className="boardlabels">
                    <span>This week</span>
                    <span>Solves</span>
                  </div>
                  <Board compact list={weekly} me={me} onPick={profile} />
                </section>
              </div>
              <div className="grid">
                {history(4, true)}
                <section className="panel quest">
                  <div className="panelhead">
                    <h2>
                      <Target /> Weekly party quest
                    </h2>
                  </div>
                  <p>Solve {groupTarget} problems together</p>
                  <strong>
                    {weekGroup} <small>/ {groupTarget} solves</small>
                  </strong>
                  <progress max={groupTarget} value={weekGroup} />
                  <small>
                    {weekGroup >= groupTarget
                      ? "Quest completed"
                      : "Group progress since Monday"}
                  </small>
                </section>
              </div>
            </>
          )}
          {tab === "Practice log" && history(logs.length || 1)}
          {tab === "Leaderboard" && (
            <section className="panel">
              <div className="panelhead">
                <h2>
                  <Medal /> Party standings
                </h2>
                <select
                  aria-label="Leaderboard period"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                >
                  {["Week", "Month", "All time"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="boardlabels">
                <span>Rank / Member</span>
                <span>Solves</span>
              </div>
              <Board list={board} me={me} onPick={profile} />
            </section>
          )}
        </div>
      </main>
      {editor && (
        <div className="overlay">
          <LogEditor
            row={editor.id ? editor : null}
            source={editor.source}
            day={day}
            onClose={() => setEditor(null)}
            onSave={(entry) =>
              editor.source ? describe(entry, editor.source) : persist(entry)
            }
            onDelete={(entry) => persist(entry, true)}
          />
        </div>
      )}
    </div>
  );
}
