"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  Target,
  Trophy,
  Users,
  UserRound,
} from "lucide-react";
import { db, allRows } from "../lib/client";
import { authErrorMessage, signupFeedback } from "../lib/auth-feedback.mjs";
import { dataErrorMessage } from "../lib/data-feedback.mjs";
import { problemNameFromUrl } from "../lib/problem-links.mjs";
import { progression, totalXp } from "../lib/progression.mjs";
import {
  monday,
  practiceDay,
  shift,
  sortPracticeLogs,
  standings,
  streak,
  total,
} from "../lib/stats.mjs";
import { Board, Chart, DifficultyChart, LogEditor } from "./widgets";
import Avatar from "./avatar";
import ProgressBanner, { LevelUpNotice } from "./progress-banner";
import { useLevelUpSound } from "./use-level-up-sound";
import MemberProfile from "./profile";
import Wardrobe from "./avatar-wardrobe";
import DailyTargets, { PartyDailyTargets } from "./daily-targets";
import PartyQuestCelebration from "./party-quest-celebration";
import {
  AchievementCelebration,
  useAchievementCollection,
} from "./achievements";
const tabs = [
  ["Overview", LayoutDashboard],
  ["Practice log", BookOpen],
  ["Leaderboard", Trophy],
  ["My profile", UserRound],
];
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
function Auth() {
  const [signup, setSignup] = useState(false),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(null),
    [fieldErrors, setFieldErrors] = useState({});
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const email = f.get("email").trim();
    const password = f.get("password");
    const name = signup ? f.get("name").trim() : "";
    const fields = {};
    if (signup && !name) fields.name = "Enter your display name.";
    if (!email) fields.email = "Enter your email address.";
    else if (e.currentTarget.elements.email.validity.typeMismatch)
      fields.email = "Enter a valid email address.";
    if (!password) fields.password = "Enter your password.";
    else if (signup && password.length < 6)
      fields.password = "Use at least 6 characters for your password.";
    setFieldErrors(fields);
    setNotice(null);
    if (Object.keys(fields).length) {
      e.currentTarget.elements[Object.keys(fields)[0]].focus();
      return;
    }
    setBusy(true);
    try {
      const creds = {
        email,
        password,
      };
      const res = signup
        ? await db.auth.signUp({
            ...creds,
            options: {
              emailRedirectTo: location.origin,
              data: { display_name: name },
            },
          })
        : await db.auth.signInWithPassword(creds);
      if (res.error) throw res.error;
      if (signup) {
        const feedback = signupFeedback(res.data);
        setNotice(feedback);
        if (feedback?.type === "success") setSignup(false);
      }
    } catch (err) {
      setNotice({ type: "error", text: authErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="gate">
      <div className="login">
        <Logo />
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>
          {signup
            ? "Register with your email and password to start tracking your progress immediately."
            : "Sign in with your email and password to continue studying."}
        </p>
        <form onSubmit={submit} noValidate aria-busy={busy}>
          {signup && (
            <label>
              Display name
              <input
                required
                name="name"
                aria-label="Display name"
                autoComplete="nickname"
                maxLength={40}
                disabled={busy}
                aria-invalid={!!fieldErrors.name}
                aria-describedby={fieldErrors.name ? "name-error" : undefined}
              />
              {fieldErrors.name && (
                <span id="name-error" className="field-error">
                  {fieldErrors.name}
                </span>
              )}
            </label>
          )}
          <label>
            Email
            <input
              required
              type="email"
              name="email"
              aria-label="Email"
              autoComplete="email"
              disabled={busy}
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? "email-error" : undefined}
            />
            {fieldErrors.email && (
              <span id="email-error" className="field-error">
                {fieldErrors.email}
              </span>
            )}
          </label>
          <label>
            Password
            <input
              required
              type="password"
              disabled={busy}
              name="password"
              aria-label="Password"
              minLength={signup ? 6 : undefined}
              autoComplete={signup ? "new-password" : "current-password"}
              aria-invalid={!!fieldErrors.password}
              aria-describedby={
                fieldErrors.password ? "password-error" : undefined
              }
            />
            {fieldErrors.password && (
              <span id="password-error" className="field-error">
                {fieldErrors.password}
              </span>
            )}
          </label>
          {notice && (
            <p
              className={"auth-notice " + notice.type}
              role={notice.type === "error" ? "alert" : "status"}
            >
              {notice.text}
            </p>
          )}
          <button className="primary" disabled={busy}>
            {busy
              ? signup
                ? "Creating account…"
                : "Signing in…"
              : signup
                ? "Create account and sign in"
                : "Sign in"}
          </button>
        </form>
        <button
          className="textbtn"
          disabled={busy}
          onClick={() => {
            setSignup(!signup);
            setNotice(null);
            setFieldErrors({});
          }}
        >
          {signup ? "Already a member? Sign in" : "Create an account"}
        </button>
      </div>
    </main>
  );
}
export default function Dashboard({ section, memberId }) {
  const router = useRouter();
  const [session, setSession] = useState(undefined),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    [day, setDay] = useState("");
  const [period, setPeriod] = useState("Week"),
    [editor, setEditor] = useState(null);
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [questOpen, setQuestOpen] = useState(false);
  const [postponedBadges, setPostponedBadges] = useState(null);
  const me = session?.user.id;
  const localRevision = useRef(0);
  const refreshDashboard = useRef(null);
  const celebration = data?.celebration;
  const loadedMember =
    data?.me === me ? data?.members.find((member) => member.id === me) : null;
  const ownAchievements = useAchievementCollection(
    loadedMember?.id,
    data?.logs,
  );
  const friendId = data?.members.find(
    (member) => member.id === memberId && member.id !== me,
  )?.id;
  const friendAchievements = useAchievementCollection(
    loadedMember && friendId,
    data?.logs,
  );
  const pendingBadges = ownAchievements.items.filter(
    (badge) =>
      badge.pending &&
      !(postponedBadges?.me === me && postponedBadges.ids.includes(badge.id)),
  );
  const [wardrobe, setWardrobe] = useState(null);
  const [tryOn, setTryOn] = useState(null);
  const [wardrobeRefresh, setWardrobeRefresh] = useState(0);
  const wardrobeMember = loadedMember?.id;
  const wardrobeLogs = data?.logs;
  useEffect(() => {
    if (!wardrobeMember) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 6000);
    async function load() {
      const { data: items } = await db
        .rpc("avatar_wardrobe")
        .abortSignal(controller.signal);
      if (active)
        setWardrobe({
          me: wardrobeMember,
          logs: wardrobeLogs,
          items: items ?? [],
        });
    }
    void load();
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [wardrobeMember, wardrobeLogs, wardrobeRefresh]);
  const wardrobeReady = wardrobe && wardrobe.me === me && wardrobe.logs === wardrobeLogs;
  const postponed = postponedBadges && postponedBadges.me === me ? postponedBadges.ids : [];
  const rewardItems = wardrobeReady
    ? wardrobe.items.filter(
        (item) =>
          item.owned &&
          !postponed.includes(item.id) &&
          (item.pending ||
            pendingBadges.some((badge) => badge.reward_label === item.label)),
      )
    : [];
  const showRewards = pendingBadges.length > 0 || rewardItems.length > 0;
  const holdLevelNotice =
    ownAchievements.loading || !wardrobeReady || showRewards;
  const prepareLevelUpSound = useLevelUpSound(celebration);
  useEffect(() => {
    if (!celebration || holdLevelNotice) return;
    const timer = setTimeout(() => {
      setData((current) =>
        current?.celebration === celebration
          ? { ...current, celebration: null }
          : current,
      );
    }, 2200);
    return () => clearTimeout(timer);
  }, [celebration, holdLevelNotice]);
  useEffect(() => {
    let timer;
    function refreshPracticeDay() {
      clearTimeout(timer);
      const now = new Date();
      const currentDay = practiceDay(now);
      const nextRollover = Date.parse(shift(currentDay, 1) + "T00:00:00Z");
      setDay(currentDay);
      timer = setTimeout(refreshPracticeDay, nextRollover - now.getTime());
    }
    refreshPracticeDay();
    window.addEventListener("focus", refreshPracticeDay);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refreshPracticeDay);
    };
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
    setData(null);
    if (!me) return;
    let fetching = false;
    let joined = false;
    async function sync() {
      if (fetching) return;
      fetching = true;
      const revision = localRevision.current;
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
        const [members, logs, targets] = await Promise.all([
          allRows("members"),
          allRows("logs"),
          allRows("daily_targets", { day, order: "member_id" }),
        ]);
        if (active && revision === localRevision.current) {
          setData((current) => ({
            me,
            day,
            members,
            logs,
            targets,
            celebration:
              current?.me === me && current.day === day
                ? current.celebration
                : null,
          }));
          setError("");
        }
      } catch (e) {
        if (active) {
          setError(
            dataErrorMessage(e, "Could not refresh the dashboard. Try again."),
          );
        }
      } finally {
        fetching = false;
        if (active && revision !== localRevision.current) void sync();
      }
    }
    sync();
    refreshDashboard.current = sync;
    window.addEventListener("focus", sync);
    window.addEventListener("online", sync);
    return () => {
      active = false;
      refreshDashboard.current = null;
      window.removeEventListener("focus", sync);
      window.removeEventListener("online", sync);
    };
  }, [me, day, retry]);
  function nav(dest) {
    router.push("/?section=" + encodeURIComponent(dest));
  }
  function profile(id) {
    router.push("/?section=Leaderboard&member=" + encodeURIComponent(id));
  }
  async function leave() {
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error) {
      setError(error.message);
      return;
    }
    setData(null);
    nav("Overview");
  }
  if (!db)
    return (
      <main className="gate">
        <div className="login">
          <Logo />
          <p role="alert">
            Account services are unavailable. Please try again later.
          </p>
        </div>
      </main>
    );
  if (session === null) return <Auth />;
  const mine =
    data && data.me === me && data.day === day
      ? data.members.find((m) => m.id === me)
      : null;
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
  const viewedMember = data.members.find((member) => member.id === memberId);
  const tab = viewedMember ? "Member profile" : section;
  const person = viewedMember || mine;
  const pageTitle = viewedMember?.name ?? section;
  const logs = data.logs.filter((l) => l.member_id === person.id);
  const profileProgress = progression(totalXp(logs));
  const showProfile = Boolean(viewedMember) || tab === "My profile";
  const solves = total(logs);
  const week = monday(day);
  const leaderboardMembers = data.members.map((member) => {
    const memberLogs = data.logs.filter((log) => log.member_id === member.id);
    return {
      ...member,
      currentStreak: streak(memberLogs, day),
      level: progression(totalXp(memberLogs)).level,
    };
  });
  const weekly = standings(leaderboardMembers, data.logs, week);
  const board = standings(
    leaderboardMembers,
    data.logs,
    period === "Week" ? week : period === "Month" ? monthStart(day) : "",
  );
  const weekGroup = total(
    data.logs.filter((log) => log.day >= week && log.day <= day),
  );
  const groupTarget = 30;
  const own = person.id === me;
  const profileAchievements = own ? ownAchievements : friendAchievements;
  function updateDashboard(update) {
    localRevision.current++;
    setData((current) =>
      current?.me === me && current.day === day ? update(current) : current,
    );
  }
  function replaceLogs(ids, records) {
    const celebrationId = Symbol();
    updateDashboard((current) => {
      const nextLogs = [
        ...current.logs.filter((log) => !ids.includes(log.id)),
        ...records,
      ];
      const before = progression(
        totalXp(current.logs.filter((log) => log.member_id === me)),
      );
      const after = progression(
        totalXp(nextLogs.filter((log) => log.member_id === me)),
      );
      let celebration = current.celebration;
      if (after.level > before.level) {
        celebration = {
          id: celebrationId,
          level: after.level,
          theme: after.theme,
          previousTheme: before.theme,
        };
      } else if (after.level < before.level) {
        celebration = null;
      }
      const members =
        after.level >= 21 && after.level > before.level
          ? current.members.map((member) =>
              member.id === me
                ? {
                    ...member,
                    avatar_appearance: {
                      ...member.avatar_appearance,
                      prestige_level: Math.max(
                        member.avatar_appearance?.prestige_level ?? 0,
                        after.level,
                      ),
                    },
                  }
                : member,
            )
          : current.members;
      return { ...current, members, logs: nextLogs, celebration };
    });
  }
  async function saveDailyTarget(goal) {
    const { data: target, error } = await db
      .rpc("save_daily_target", { target_day: day, goal })
      .single();
    if (error) throw error;
    updateDashboard((current) => ({
      ...current,
      targets: [
        ...current.targets.filter((item) => item.member_id !== me),
        target,
      ],
    }));
  }
  async function uncheckDailyTarget(slot, solveId) {
    const { data: log, error } = await db
      .rpc("set_daily_target_check", {
        target_day: day,
        slot,
        solve_id: solveId,
        completed: false,
      })
      .single();
    if (error) {
      void refreshDashboard.current?.();
      throw error;
    }
    replaceLogs([log.id], []);
  }
  async function saveProfile(fields) {
    const { data: member, error } = await db
      .from("members")
      .update(fields)
      .eq("id", me)
      .select("name,leetcode_url,neetcode_username")
      .single();
    if (error) throw error;
    updateDashboard((current) => ({
      ...current,
      members: current.members.map((item) =>
        item.id === me ? { ...item, ...member } : item,
      ),
    }));
  }
  function updateAvatar(appearance) {
    updateDashboard((current) => ({
      ...current,
      members: current.members.map((member) =>
        member.id === me
          ? { ...member, avatar_appearance: appearance }
          : member,
      ),
    }));
  }
  async function featureBadge(id) {
    const { error } = await db.rpc("feature_achievement", { badge_id: id });
    if (error) throw error;
    ownAchievements.update((items) =>
      items.map((badge) => ({
        ...badge,
        featured: badge.id === id,
      })),
    );
  }
  async function dismissBadges(ids, showcaseId) {
    if (ids.length) {
      const { error } = await db
        .rpc("acknowledge_achievements", {
          badge_ids: ids,
          showcase_id: showcaseId,
        })
        .abortSignal(AbortSignal.timeout(8000));
      if (error) throw error;
    }
    const pendingIds = rewardItems
      .filter((item) => item.pending)
      .map((item) => item.id);
    if (pendingIds.length) {
      const { error } = await db.rpc("acknowledge_avatar_unlocks", {
        cosmetics: pendingIds.map((id) =>
          id === "prestige"
            ? `prestige@${mine.avatar_appearance?.prestige_level ?? 21}`
            : id,
        ),
      });
      if (error) throw error;
    }
    setWardrobeRefresh((value) => value + 1);
    setWardrobe((previous) =>
      previous?.me === me
        ? {
            ...previous,
            items: previous.items.map((item) =>
              pendingIds.includes(item.id) ? { ...item, pending: false } : item,
            ),
          }
        : previous,
    );
    ownAchievements.update((items) =>
      items.map((badge) => ({
        ...badge,
        pending: badge.pending && !ids.includes(badge.id),
        featured: showcaseId ? badge.id === showcaseId : badge.featured,
      })),
    );
    finishBadgeCelebration();
  }
  function finishBadgeCelebration() {
    if (celebration) {
      setData((current) =>
        current?.celebration?.id === celebration.id
          ? { ...current, celebration: null }
          : current,
      );
    }
  }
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
    prepareLevelUpSound();
    const { error } = await db.rpc("describe_solve", {
      source_id: source.id,
      new_id: detail.id,
      problem_name: detail.title,
      problem_url: detail.url,
      problem_topic: detail.topic,
      problem_difficulty: detail.difficulty,
    });
    if (error) throw error;
    // Naming one solve can update the source row or split it into two rows.
    const ids = [source.id, detail.id];
    const result = await db.from("logs").select("*").in("id", ids);
    if (result.error) {
      setRetry((n) => n + 1);
      return;
    }
    replaceLogs(ids, result.data);
  }
  async function persist(entry, remove = false) {
    const existing = data.logs.find((r) => r.id === entry.id);
    if (existing && existing.member_id !== me)
      throw new Error("Only the author can edit a log.");
    const { id, day, count, topic, difficulty } = entry;
    const fields = {
      day,
      count,
      topic,
      difficulty,
      url: entry.url.trim().replace(/[/]$/, ""),
      title: entry.title.trim(),
    };
    if (
      !remove &&
      fields.url &&
      data.logs.some(
        (l) => l.member_id === me && l.id !== id && l.url === fields.url,
      )
    )
      throw new Error("You already logged this problem.");
    if (!remove) prepareLevelUpSound();
    const res = remove
      ? await db.from("logs").delete().eq("id", id).select("id").single()
      : existing
        ? await db.from("logs").update(fields).eq("id", id).select().single()
        : await db
            .from("logs")
            .insert({ id, member_id: me, ...fields })
            .select()
            .single();
    if (res.error?.code === "23505" && !remove && !existing) {
      // A previous save can reach the database even if its response was lost.
      const saved = await db
        .from("logs")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (saved.error) throw saved.error;
      if (
        saved.data?.member_id === me &&
        Object.entries(fields).every(
          ([field, value]) => saved.data[field] === value,
        )
      ) {
        replaceLogs([id], [saved.data]);
        return;
      }
    }
    if (res.error) throw res.error;
    replaceLogs([id], remove ? [] : [res.data]);
  }
  const publicView = tab === "Overview" || tab === "Member profile";
  function history(limit, brief = false) {
    const rows = sortPracticeLogs(logs, { recent: brief }).slice(0, limit);
    return (
      <section className="panel">
        <div className={brief ? "panelhead panelhead-divided" : "panelhead"}>
          <h2>
            <BookOpen /> {brief ? "Recent practice" : "Practice entries"}
          </h2>
          {brief && own && (
            <Link className="textbtn" href="/?section=Practice%20log">
              View log <ChevronRight size={14} />
            </Link>
          )}
        </div>
        {!rows.length && (
          <p className="empty">
            Practice entries will appear here after the first solve.
          </p>
        )}
        {rows.map((l) => {
          const title =
            l.title ||
            (l.url && problemNameFromUrl(l.url)) ||
            l.count + " problem" + (l.count === 1 ? "" : "s") + " solved";
          return (
            <div className="history" key={l.id}>
              <span className="codeicon">
                <Code2 size={18} />
              </span>
              <div className="history-details">
                <strong>
                  {l.url ? (
                    <a href={l.url} rel="noopener noreferrer" target="_blank">
                      {title}
                    </a>
                  ) : (
                    title
                  )}
                </strong>
                <small>
                  {l.day}
                  {l.topic ? " · " + l.topic : ""}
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
          );
        })}
      </section>
    );
  }
  const activity = publicView && (
    <>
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
            "/?section=Leaderboard",
          ],
          [
            Target,
            "Weekly solves",
            total(logs.filter((l) => l.day >= week)),
            "this week",
            "mint",
          ],
        ].map(([Icon, label, n, unit, color, href]) => {
          const Card = href ? Link : "section";
          return (
            <Card
              className={href ? "stat stat-link" : "stat"}
              key={label}
              href={href}
            >
              <span className={"statIcon " + color}>
                <Icon size={19} />
              </span>
              <p>{label}</p>
              <strong>{n}</strong>
              <small>{unit}</small>
            </Card>
          );
        })}
      </div>
      <div className="dashboard-columns">
        <Chart
          day={day}
          logs={logs}
          compareLogs={own ? null : data.logs.filter((l) => l.member_id === me)}
        />
        {tab === "Overview" ? (
          <section
            className="panel"
            aria-labelledby="overview-leaderboard-title"
          >
            <div className="panelhead">
              <h2 id="overview-leaderboard-title">
                <Trophy /> Weekly leaderboard
              </h2>
              <Link className="textbtn" href="/?section=Leaderboard">
                View all <ChevronRight size={14} />
              </Link>
            </div>
            <Board list={weekly.slice(0, 5)} me={me} onPick={profile} />
          </section>
        ) : (
          <DifficultyChart logs={logs} solved={solves} />
        )}
      </div>
      {tab === "Overview" ? (
        <>
          <DailyTargets
            key={me + day}
            members={data.members}
            logs={data.logs.filter((log) => log.day === day)}
            targets={data.targets}
            me={me}
            onSave={saveDailyTarget}
            onLog={() => setEditor({ checklist: true })}
            onUncheck={uncheckDailyTarget}
          />
          <div className="dashboard-columns">
            {history(3, true)}
            <DifficultyChart logs={logs} solved={solves} />
          </div>
        </>
      ) : (
        history(4, true)
      )}
    </>
  );
  return (
    <div className="shell">
      <aside>
        <Logo />
        <div className="sidebody">
          <div className="navgroup">WORKSPACE</div>
          <nav aria-label="Main navigation">
            {tabs.map(([name, Icon]) => (
              <button
                className={
                  (section === name ? "selected " : "") +
                  (name === "My profile" ? "profile-nav" : "")
                }
                key={name}
                aria-current={tab === name ? "page" : undefined}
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
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <Link href="/?section=Overview">Workspace</Link>
            <ChevronRight size={13} aria-hidden="true" />
            {viewedMember && (
              <>
                <Link href="/?section=Leaderboard">Leaderboard</Link>
                <ChevronRight size={13} aria-hidden="true" />
              </>
            )}
            <span aria-current="page" title={pageTitle}>
              {pageTitle}
            </span>
          </nav>
          <div className="account">
            <Link
              className="profile-button"
              aria-label="My profile"
              title="My profile"
              href="/?section=My%20profile"
              aria-current={tab === "My profile" ? "page" : undefined}
            >
              <span aria-hidden="true">
                <Avatar name={mine.name} appearance={mine.avatar_appearance} />
              </span>
              <span className="profile-button-label">My profile</span>
            </Link>
            <button className="iconbtn" aria-label="Sign out" onClick={leave}>
              <LogOut size={16} />
            </button>
          </div>
        </header>
        <div className={showProfile ? "content profile-content" : "content"}>
          {error && !editor && (
            <div className="dashboard-refresh-error">
              <p role="alert">{error}</p>
              <button
                className="textbtn"
                type="button"
                onClick={() => refreshDashboard.current?.()}
              >
                Try again
              </button>
            </div>
          )}
          {showProfile ? (
            <MemberProfile
              key={tab + person.id}
              member={person}
              progress={profileProgress}
              collection={profileAchievements}
              own={own}
              settings={tab === "My profile"}
              celebration={own ? celebration : null}
              onSaveProfile={saveProfile}
              onSaveAvatar={updateAvatar}
              onFeature={featureBadge}
              onDialogChange={setProfileDialogOpen}
            >
              {viewedMember && activity}
            </MemberProfile>
          ) : (
            <div className="heading">
              <div className="heading-title">
                <div className="date">
                  <CalendarDays size={14} />
                  {new Date(day + "T12:00Z").toLocaleDateString("en-US", {
                    weekday: "long",
                    month: "long",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </div>
                <h1>{section}</h1>
              </div>
              <div className="heading-actions">
                <button className="primary" onClick={() => setEditor({})}>
                  <Plus size={18} /> Log practice
                </button>
              </div>
            </div>
          )}
          {tab === "Overview" && (
            <div className="dashboard-stack">
              <ProgressBanner
                label="Your level"
                progress={profileProgress}
                celebration={celebration}
              />
              {activity}
            </div>
          )}
          {tab === "Practice log" && history(logs.length || 1)}
          {tab === "Leaderboard" && (
            <div className="dashboard-stack">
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
                <Board list={board} me={me} onPick={profile} />
              </section>
              <section
                className="panel progress-row"
                aria-labelledby="weekly-quest-title"
              >
                <div className="progress-label panelhead">
                  <h2 id="weekly-quest-title">
                    <Target /> Weekly party quest
                  </h2>
                  <p>
                    <strong>
                      {weekGroup} of {groupTarget}
                    </strong>{" "}
                    solves
                    {weekGroup >= groupTarget && " · Quest complete"}
                  </p>
                </div>
                <progress
                  className="progress-meter"
                  aria-label="Weekly party quest progress"
                  max={groupTarget}
                  value={Math.min(weekGroup, groupTarget)}
                />
              </section>
              <PartyDailyTargets
                members={data.members}
                logs={data.logs.filter((log) => log.day === day)}
                targets={data.targets}
                me={me}
              />
            </div>
          )}
        </div>
      </main>
      <LevelUpNotice celebration={holdLevelNotice ? null : celebration} />
      {tryOn && tryOn.me === me && (
        <Wardrobe
          member={mine}
          initialItem={tryOn.item}
          onClose={() => setTryOn(null)}
          onSaved={(appearance) => {
            updateAvatar(appearance);
            setTryOn(null);
          }}
        />
      )}
      {showRewards &&
        wardrobeReady &&
        !ownAchievements.loading &&
        tryOn?.me !== me &&
        !editor &&
        !profileDialogOpen &&
        !questOpen && (
          <AchievementCelebration
            key={me}
            badges={pendingBadges}
            member={mine}
            cosmetics={rewardItems}
            onTry={(item) => setTryOn({ me, item })}
            levelUp={celebration}
            onDismiss={dismissBadges}
            onLater={(ids) => {
              setPostponedBadges((previous) => ({
                me,
                ids: [
                  ...(previous?.me === me ? previous.ids : []),
                  ...ids,
                  ...rewardItems.map((item) => item.id),
                ],
              }));
              finishBadgeCelebration();
            }}
          />
        )}
      {weekGroup >= groupTarget &&
        tryOn?.me !== me &&
        !editor &&
        !profileDialogOpen &&
        (questOpen || (!holdLevelNotice && !celebration)) && (
          <PartyQuestCelebration
            key={me + week}
            memberId={me}
            week={week}
            target={groupTarget}
            onOpenChange={setQuestOpen}
          />
        )}
      {editor && (
        <LogEditor
          row={editor.id ? editor : null}
          source={editor.source}
          checklist={editor.checklist}
          day={day}
          onClose={() => setEditor(null)}
          onSave={(entry) =>
            editor.source ? describe(entry, editor.source) : persist(entry)
          }
          onDelete={(entry) => persist(entry, true)}
        />
      )}
    </div>
  );
}
