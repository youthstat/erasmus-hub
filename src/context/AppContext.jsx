import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { signInAnonymously, onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db, firebaseConfigured } from '../firebase/config.js';
import * as api from '../firebase/services.js';
import * as games from '../firebase/games.js';
import * as chat from '../firebase/chat.js';
import * as rattie from '../firebase/rattie.js';
import * as reflection from '../firebase/reflection.js';
import * as punishment from '../firebase/punishment.js';
import * as mouseAvatar from '../firebase/mouseAvatar.js';
import * as announcementsApi from '../firebase/announcements.js';
import * as dailyVotingApi from '../firebase/dailyVoting.js';
import * as scheduleApi from '../firebase/schedule.js';
import * as mouseChallengesApi from '../firebase/mouseChallenges.js';
import * as secretDealApi from '../firebase/secretDeal.js';
import { coinsForPoints } from '../firebase/wallet.js';
import { subscribeTickets } from '../firebase/help.js';
import { ADMIN_PASSWORD, PADLET_URL, REFLECTION_POINTS_PER_DAY, SUPER_ADMIN_PASSWORD } from '../config/settings.js';
import { DEFAULT_WHEEL_PREFS, loadWheelPrefs, saveWheelPrefs } from '../utils/wheelItems.js';
import { setActiveProjectTimezone } from '../utils/kyivTime.js';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);
const today = () => new Date().toISOString().slice(0, 10);
const store = {
  get: () => { try { return localStorage.getItem('accountId'); } catch { return null; } },
  set: (v) => { try { v ? localStorage.setItem('accountId', v) : localStorage.removeItem('accountId'); } catch { /* ignore */ } },
};
const annReadStore = {
  key: (accId) => `hub_ann_read_${accId || 'guest'}`,
  get: (accId) => {
    try {
      const raw = localStorage.getItem(annReadStore.key(accId));
      if (raw !== null) return Number(raw) || 0;
      const fallback = Date.now() - 24 * 60 * 60 * 1000;
      localStorage.setItem(annReadStore.key(accId), String(fallback));
      return fallback;
    } catch {
      return Date.now() - 24 * 60 * 60 * 1000;
    }
  },
  set: (accId, ms) => {
    try { localStorage.setItem(annReadStore.key(accId), String(ms)); } catch { /* ignore */ }
  },
};
const annClearedStore = {
  key: (accId) => `hub_ann_cleared_${accId || 'guest'}`,
  get: (accId) => {
    try {
      const raw = localStorage.getItem(annClearedStore.key(accId));
      if (!raw) return { atMs: 0, ids: [] };
      const parsed = JSON.parse(raw);
      return {
        atMs: Number(parsed?.atMs) || 0,
        ids: Array.isArray(parsed?.ids) ? parsed.ids : [],
      };
    } catch {
      return { atMs: 0, ids: [] };
    }
  },
  set: (accId, state) => {
    try { localStorage.setItem(annClearedStore.key(accId), JSON.stringify(state)); } catch { /* ignore */ }
  },
};

export function AppProvider({ children }) {
  const [uid, setUid] = useState(null);                 // technical anonymous login (database access)
  const [accountId, setAccountId] = useState(store.get); // participant account (a document in `users`)
  const [adminRole, setAdminRole] = useState(() => {
    if (sessionStorage.getItem('isAdmin') !== '1') return null;
    return sessionStorage.getItem('adminRole') === 'super' ? 'super' : 'admin';
  });
  const isAdmin = adminRole === 'super' || adminRole === 'admin';
  const isSuperAdmin = adminRole === 'super';
  const [modal, setModal] = useState(null);
  const [missions, setMissions] = useState([]);
  const [users, setUsers] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [pointsLog, setPointsLog] = useState([]);
  const [gossips, setGossips] = useState([]);
  const [heistTasks, setHeistTasks] = useState([]);
  const [heistConfig, setHeistConfig] = useState({ dailyCap: rattie.HEIST_DAILY_CAP });
  const [stealRequests, setStealRequests] = useState([]);
  const [myStealRequests, setMyStealRequests] = useState([]);
  const [myNotices, setMyNotices] = useState([]);
  const [mySfPlayer, setMySfPlayer] = useState(null);
  const [sfReceived, setSfReceived] = useState([]);
  const [sfWardMsgs, setSfWardMsgs] = useState([]);
  const [reflectionConfig, setReflectionConfig] = useState({ padletUrl: PADLET_URL, pointsPerDay: REFLECTION_POINTS_PER_DAY, teams: [] });
  const [reflectionLogs, setReflectionLogs] = useState([]);
  const [punishments, setPunishments] = useState([]);
  const [helpTickets, setHelpTickets] = useState([]);
  const [passwordResets, setPasswordResets] = useState([]);
  const [helpTicketAlert, setHelpTicketAlert] = useState(null);
  const seenHelpIdsRef = useRef(null);
  const [missionAlert, setMissionAlert] = useState(null);
  const seenSubIdsRef = useRef(null);
  const [passwordResetAlert, setPasswordResetAlert] = useState(null);
  const seenResetIdsRef = useRef(null);
  const [reflectionAlert, setReflectionAlert] = useState(null);
  const seenReflIdsRef = useRef(null);
  const [secretDealAlert, setSecretDealAlert] = useState(null);
  const seenSecretDealIdsRef = useRef(null);
  const [my2048Best, setMy2048Best] = useState(0);
  const [homeHidden, setHomeHiddenState] = useState({});   // sections the admin switched off for participants
  const [homeReady, setHomeReady] = useState(false);
  const [hubSettings, setHubSettings] = useState(api.DEFAULT_HUB_SETTINGS);
  const [allAnnouncements, setAllAnnouncements] = useState([]);
  const [notificationTemplates, setNotificationTemplates] = useState([]);
  const [annReadMs, setAnnReadMs] = useState(() => annReadStore.get(store.get()));
  const [annClearedState, setAnnClearedState] = useState(() => annClearedStore.get(store.get()));
  const [readAnnIds, setReadAnnIds] = useState(() => new Set());
  const [liveAnnouncementAlert, setLiveAnnouncementAlert] = useState(null);
  const seenVisibleAnnIdsRef = useRef(null);
  const seenNoticeIdsRef = useRef(null);
  const seenSfNotifIdsRef = useRef(null);
  const [dailyVotingConfig, setDailyVotingConfig] = useState(null);
  const [dailyVotes, setDailyVotes] = useState([]);
  const [myDailyVotes, setMyDailyVotes] = useState([]);
  const [dailyResults, setDailyResults] = useState([]);
  const [dailySuggestions, setDailySuggestions] = useState([]);
  const [schedule, setSchedule] = useState(() => scheduleApi.buildDefaultSchedule());
  const [scheduleAttendance, setScheduleAttendance] = useState({});
  const [mouseChallengesConfig, setMouseChallengesConfig] = useState({
    rewardPts: mouseChallengesApi.MOUSE_CHALLENGE_PTS,
    dailyMaxDraws: mouseChallengesApi.MOUSE_CHALLENGE_MAX_DAILY_DRAWS,
    tasks: mouseChallengesApi.SEED_MOUSE_CHALLENGES,
  });
  const [myMouseChallenge, setMyMouseChallenge] = useState(null);
  const [secretDealTasks, setSecretDealTasks] = useState([]);
  const [secretDeals, setSecretDeals] = useState([]);
  const [mySecretDeals, setMySecretDeals] = useState([]);
  const [incomingSecretDeals, setIncomingSecretDeals] = useState([]);
  const [wheelPrefs, setWheelPrefs] = useState(() => loadWheelPrefs(store.get()));
  const [theme, setThemeState] = useState(() => {
    try { return localStorage.getItem('hub_theme') === 'dark' ? 'dark' : 'light'; } catch { return 'light'; }
  });
  const [error, setErrorState] = useState('');

  useEffect(() => {
    const isDark = theme === 'dark';
    try {
      localStorage.setItem('hub_theme', theme);
    } catch { /* ignore storage errors */ }
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.style.colorScheme = theme;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) metaTheme.setAttribute('content', isDark ? '#111318' : '#FFE600');
    }
  }, [theme]);

  const setTheme = useCallback((next) => {
    setThemeState(next === 'dark' ? 'dark' : 'light');
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setError = useCallback((nextErr) => {
    if (typeof nextErr === 'function') {
      setErrorState(nextErr);
      return;
    }
    setErrorState(nextErr ? String(nextErr) : '');
  }, []);

  useEffect(() => {
    setAnnReadMs(annReadStore.get(accountId));
    setAnnClearedState(annClearedStore.get(accountId));
    setReadAnnIds(new Set());
    seenVisibleAnnIdsRef.current = null;
    seenNoticeIdsRef.current = null;
    seenSfNotifIdsRef.current = null;
    setLiveAnnouncementAlert(null);
    setWheelPrefs(loadWheelPrefs(accountId));
  }, [accountId]);

  const updateWheelPrefs = (patch) => {
    setWheelPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveWheelPrefs(accountId, next);
      return next;
    });
  };

  const resetWheelPrefs = () => {
    const next = { ...DEFAULT_WHEEL_PREFS };
    setWheelPrefs(next);
    saveWheelPrefs(accountId, next);
  };

  // 1. anonymous technical database sign-in
  useEffect(() => {
    if (!firebaseConfigured) return;
    const off = onAuthStateChanged(auth, (u) => (u ? setUid(u.uid) : signInAnonymously(auth).catch((e) => setError(e.message))));
    return off;
  }, []);

  // 2. live Firestore subscriptions
  useEffect(() => {
    if (!uid) return;
    const onErr = (e) => setError(e.message);
    rattie.ensureDefaultHeistTasks().catch(() => {});
    api.ensureDemoAccounts().catch(() => {});
    api.ensureOnboardingMissions().catch(() => {});
    mouseChallengesApi.ensureMouseChallengesSeeded().catch(() => {});
    secretDealApi.ensureSecretDealTasksSeeded().catch(() => {});
    const offs = [
      api.subscribeMissions(setMissions, onErr),
      api.subscribeUsers(setUsers, onErr),
      api.subscribePointsLog(setPointsLog, onErr),
      api.subscribeHomeConfig((h) => { setHomeHiddenState(h); setHomeReady(true); }, onErr),
      api.subscribeHubSettings(setHubSettings, onErr),
      rattie.subscribeHeistTasks(setHeistTasks, onErr),
      rattie.subscribeHeistConfig(setHeistConfig, onErr),
      reflection.subscribeReflectionConfig(setReflectionConfig, onErr),
      reflection.subscribeReflectionLogs((rows) => {
        setReflectionLogs(rows);
        if (!isAdmin) return;
        const prevSeen = seenReflIdsRef.current;
        if (!prevSeen) {
          seenReflIdsRef.current = new Set(rows.map((r) => r.id));
          return;
        }
        const newest = rows.find((r) => !prevSeen.has(r.id) && r.status === 'pending');
        rows.forEach((r) => prevSeen.add(r.id));
        if (newest) setReflectionAlert(newest);
      }, onErr),
      announcementsApi.subscribeAnnouncements(setAllAnnouncements, onErr),
      announcementsApi.subscribeNotificationTemplates(setNotificationTemplates, onErr),
      dailyVotingApi.subscribeDailyVotingConfig(setDailyVotingConfig, onErr),
      dailyVotingApi.subscribeDailyResults(setDailyResults, onErr),
      scheduleApi.subscribeSchedule((nextSchedule) => {
        setActiveProjectTimezone(nextSchedule?.projectTimezone, nextSchedule?.projectLocation);
        setSchedule(nextSchedule);
      }, onErr),
      scheduleApi.subscribeScheduleAttendance(setScheduleAttendance, onErr),
      mouseChallengesApi.subscribeMouseChallenges(setMouseChallengesConfig, onErr),
      secretDealApi.subscribeSecretDealTasks(setSecretDealTasks, onErr),
    ];
    if (isAdmin) {
      offs.push(
        api.subscribeAllSubmissions((rows) => {
          setSubmissions(rows);
          const prevSeen = seenSubIdsRef.current;
          if (!prevSeen) {
            seenSubIdsRef.current = new Set(rows.map((r) => r.id));
            return;
          }
          const newest = rows.find((r) => !prevSeen.has(r.id) && r.status === 'pending');
          rows.forEach((r) => prevSeen.add(r.id));
          if (newest) {
            setMissionAlert(newest);
            if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
              try {
                new window.Notification(`🎯 Mission · ${newest.missionTitle}`, {
                  body: `From ${newest.userName || 'Participant'}${newest.proofType === 'comment' ? `: ${newest.proofValue}` : ''}`,
                });
              } catch { /* ignore notification errors in restricted contexts */ }
            }
          }
        }, onErr),
      );
      offs.push(api.subscribeGossips(setGossips, onErr));
      offs.push(rattie.subscribeStealRequests(setStealRequests, onErr));
      offs.push(punishment.subscribePunishments(setPunishments, onErr));
      offs.push(
        api.subscribePasswordResets((rows) => {
          setPasswordResets(rows);
          const prevSeen = seenResetIdsRef.current;
          if (!prevSeen) {
            seenResetIdsRef.current = new Set(rows.map((r) => `${r.id}_${r.status}`));
            return;
          }
          const newest = rows.find((r) => r.status === 'pending' && !prevSeen.has(`${r.id}_${r.status}`));
          rows.forEach((r) => prevSeen.add(`${r.id}_${r.status}`));
          if (newest) setPasswordResetAlert(newest);
        }, onErr),
      );
      offs.push(
        subscribeTickets((rows) => {
          setHelpTickets(rows);
          const prevSeen = seenHelpIdsRef.current;
          if (!prevSeen) {
            seenHelpIdsRef.current = new Set(rows.map((r) => r.id));
            return;
          }
          const newest = rows.find((r) => !prevSeen.has(r.id) && r.status !== 'done');
          rows.forEach((r) => prevSeen.add(r.id));
          if (newest) {
            setHelpTicketAlert(newest);
            if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
              try {
                const who = newest.anonymous ? 'Anonymous' : (newest.userName || 'Participant');
                new window.Notification(`Ask the Team · Case #${newest.caseNo}`, {
                  body: `${newest.categoryTitle || 'Help'} from ${who}`,
                });
              } catch { /* ignore notification errors in restricted contexts */ }
            }
          }
        }, onErr),
      );
      offs.push(dailyVotingApi.subscribeDailyVotes(setDailyVotes, onErr));
      offs.push(dailyVotingApi.subscribeCategorySuggestions(setDailySuggestions, onErr));
      offs.push(
        secretDealApi.subscribeAllSecretDeals((rows) => {
          setSecretDeals(rows);
          const prevSeen = seenSecretDealIdsRef.current;
          const keyOf = (d) => `${d.id}_${d.status}`;
          if (!prevSeen) {
            seenSecretDealIdsRef.current = new Set(rows.map(keyOf));
            return;
          }
          const newest = rows.find(
            (d) =>
              !prevSeen.has(keyOf(d)) &&
              (d.status === 'reported' || (d.targetType !== 'participant' && (d.status === 'wait' || d.status === 'proof_pending'))),
          );
          rows.forEach((d) => prevSeen.add(keyOf(d)));
          if (newest) {
            setSecretDealAlert(newest);
            if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
              try {
                const titleText = newest.status === 'reported'
                  ? '⚑ Respect Concern Reported'
                  : newest.status === 'proof_pending'
                    ? '📝 Secret Deal Proof Notes'
                    : "🃏 New Rattie's Secret";
                const bodyText = newest.status === 'reported'
                  ? `${newest.reportedByName || 'Recipient'} reported ${newest.mode === 'secret_message' ? 'a Secret Message sender' : (newest.userName || 'Sender')}${newest.mode === 'secret_message' ? '' : ` (${newest.price || 0} PTS)`}`
                  : `${newest.userName || 'Participant'} · ${newest.taskTitle || 'Proposal'}`;
                new window.Notification(titleText, { body: bodyText });
              } catch { /* ignore notification errors */ }
            }
          }
        }, onErr),
      );
    } else if (accountId) {
      offs.push(api.subscribeMySubmissions(accountId, setSubmissions, onErr));
    } else {
      setSubmissions([]);
    }
    if (accountId) {
      offs.push(
        rattie.subscribeMyNotices(
          accountId,
          (rows) => {
            setMyNotices(rows);
            const prevSeen = seenNoticeIdsRef.current;
            if (!prevSeen) {
              seenNoticeIdsRef.current = new Set(rows.map((r) => r.id));
              return;
            }
            rows.forEach((r) => prevSeen.add(r.id));
          },
          onErr,
        ),
      );
      offs.push(rattie.subscribeMyStealRequests(accountId, setMyStealRequests, onErr));
      offs.push(games.subscribePlayer('sf', accountId, setMySfPlayer, onErr));
      offs.push(chat.subscribeReceived(accountId, setSfReceived, onErr));
      offs.push(dailyVotingApi.subscribeMyDailyVotes(accountId, setMyDailyVotes, onErr));
      offs.push(mouseChallengesApi.subscribeMyMouseChallengeState(accountId, setMyMouseChallenge, onErr));
      offs.push(secretDealApi.subscribeMySecretDeals(accountId, setMySecretDeals, onErr));
      offs.push(secretDealApi.subscribeIncomingSecretDeals(accountId, setIncomingSecretDeals, onErr));
      offs.push(
        onSnapshot(
          doc(db, 'game2048Scores', accountId),
          (snap) => setMy2048Best(snap.exists() ? Number(snap.data().bestScore) || 0 : 0),
          onErr,
        ),
      );
    } else {
      setMyNotices([]);
      setMyStealRequests([]);
      setMySfPlayer(null);
      setSfReceived([]);
      setMyDailyVotes([]);
      setMyMouseChallenge(null);
      setMySecretDeals([]);
      setIncomingSecretDeals([]);
      setMy2048Best(0);
    }
    if (!isAdmin) {
      setGossips([]);
      setStealRequests([]);
      setPunishments([]);
      setHelpTickets([]);
      setPasswordResets([]);
      setDailyVotes([]);
      setDailySuggestions([]);
      setSecretDeals([]);
      setHelpTicketAlert(null);
      seenHelpIdsRef.current = null;
      setMissionAlert(null);
      seenSubIdsRef.current = null;
      setPasswordResetAlert(null);
      seenResetIdsRef.current = null;
      setReflectionAlert(null);
      seenReflIdsRef.current = null;
      setSecretDealAlert(null);
      seenSecretDealIdsRef.current = null;
    }
    return () => offs.forEach((o) => o());
  }, [uid, isAdmin, accountId]);

  const announcements = useMemo(() => {
    const clearedIds = new Set(annClearedState?.ids || []);
    const clearedAtMs = Number(annClearedState?.atMs) || 0;
    return allAnnouncements.filter((a) => {
      if (!announcementsApi.isAnnouncementVisibleToUser(a, accountId)) return false;
      if (clearedIds.has(a.id)) return false;
      const ms = a.createdAt?.toMillis?.();
      if (clearedAtMs > 0 && ms && ms <= clearedAtMs) return false;
      return true;
    });
  }, [allAnnouncements, accountId, annClearedState]);

  useEffect(() => {
    const prevSeen = seenVisibleAnnIdsRef.current;
    if (!prevSeen) {
      seenVisibleAnnIdsRef.current = new Set(announcements.map((r) => r.id));
      return;
    }
    const newest = announcements.find((r) => !prevSeen.has(r.id));
    announcements.forEach((r) => prevSeen.add(r.id));
    const isUrgent = Boolean(newest && (newest.urgent === true || newest.type === 'urgent'));
    if (isUrgent) {
      setLiveAnnouncementAlert(newest);
      if (typeof window !== 'undefined' && 'Notification' in window && window.Notification.permission === 'granted') {
        try {
          new window.Notification(newest.title || 'HUB FOR YOUTH', { body: newest.message });
        } catch { /* ignore */ }
      }
    }
  }, [announcements]);

  const schedulerStateRef = useRef({ allAnnouncements });
  schedulerStateRef.current = { allAnnouncements };

  useEffect(() => {
    if (!uid || !isAdmin) return undefined;
    const tick = async () => {
      const s = schedulerStateRef.current;
      try {
        await announcementsApi.flushScheduledAnnouncements(s.allAnnouncements);
      } catch { /* ignore */ }
    };
    tick();
    const timer = setInterval(tick, 30000);
    return () => clearInterval(timer);
  }, [uid, isAdmin]);

  // Listen for messages sent by our Secret Friend ward (if we have drawn a target)
  const sfTargetId = mySfPlayer?.targetId || null;
  useEffect(() => {
    if (!uid || !accountId || !sfTargetId) {
      setSfWardMsgs([]);
      return undefined;
    }
    return chat.subscribeWardMessages(sfTargetId, setSfWardMsgs, (e) => setError(e.message));
  }, [uid, accountId, sfTargetId]);

  const profile = useMemo(() => users.find((u) => u.id === accountId) || null, [users, accountId]);
  const rank = profile ? users.findIndex((u) => u.id === profile.id) + 1 : 0;
  const wallet2048 = profile && typeof profile.game2048Points === 'number' ? profile.game2048Points : my2048Best;
  const visibleMissions = useMemo(() => (isAdmin ? missions : missions.filter((m) => m.active !== false)), [missions, isAdmin]);
  const activeHeistTasks = useMemo(() => heistTasks.filter((t) => t.active !== false), [heistTasks]);
  const openHelpCount = useMemo(() => helpTickets.filter((t) => t.status !== 'done').length, [helpTickets]);
  const pendingPasswordResetCount = useMemo(() => passwordResets.filter((r) => r.status === 'pending').length, [passwordResets]);
  const pendingReflectionCount = useMemo(() => reflectionLogs.filter((l) => l.status === 'pending').length, [reflectionLogs]);
  const activeSecretDealTasks = useMemo(() => secretDealTasks.filter((t) => t.active !== false), [secretDealTasks]);
  const pendingSecretDealsCount = useMemo(
    () =>
      secretDeals.filter(
        (d) =>
          d.status === 'reported' ||
          (d.issuedByAdmin && d.status === 'proof_pending') ||
          (d.targetType !== 'participant' &&
            (d.status === 'proof_pending' || d.status === 'wait' || (d.mode === 'challenge' && d.status === 'deal'))),
      ).length,
    [secretDeals],
  );
  const pendingCount =
    submissions.filter((s) => s.status === 'pending').length +
    stealRequests.filter((r) => r.status === 'pending').length +
    openHelpCount +
    pendingPasswordResetCount +
    pendingReflectionCount +
    pendingSecretDealsCount;

  // last point change of every participant (shown next to the score) + own history
  const lastChange = useMemo(() => {
    const map = {};
    for (const l of pointsLog) if (!map[l.userId]) map[l.userId] = l;     // log is newest-first
    return map;
  }, [pointsLog]);
  const myHistory = useMemo(() => pointsLog.filter((l) => l.userId === accountId).slice(0, 15), [pointsLog, accountId]);

  const unreadSfMessages = useMemo(() => {
    if (!accountId) return [];
    const targetName = sfTargetId ? (users.find((u) => u.id === sfTargetId)?.name || 'Your friend') : '';
    const fromFriend = sfReceived
      .filter((q) => !q.answer && !q.hiddenByWard)
      .map((q) => ({
        id: `f-${q.id}`,
        from: 'Your Secret Friend',
        icon: '🕵️',
        text: q.text,
        to: '/secret-friend/my-profile?tab=chat',
        ts: q.createdAt?.seconds || 0,
      }));
    const fromWard = sfWardMsgs
      .filter((m) => !m.answer && !m.hiddenByGiver)
      .map((m) => ({
        id: `w-${m.id}`,
        from: targetName,
        icon: '🎁',
        text: m.text,
        to: '/secret-friend/buddy?tab=chat',
        ts: m.createdAt?.seconds || 0,
      }));
    return [...fromFriend, ...fromWard].sort((a, b) => b.ts - a.ts);
  }, [accountId, sfTargetId, users, sfReceived, sfWardMsgs]);

  useEffect(() => {
    if (!accountId) return;
    const prevSeen = seenSfNotifIdsRef.current;
    if (!prevSeen) {
      seenSfNotifIdsRef.current = new Set(unreadSfMessages.map((m) => m.id));
      return;
    }
    unreadSfMessages.forEach((m) => prevSeen.add(m.id));
  }, [accountId, unreadSfMessages]);

  const unreadAnnouncements = useMemo(() => (
    announcements.filter((a) => {
      if (readAnnIds.has(a.id)) return false;
      const ms = a.createdAt?.toMillis?.();
      if (!ms) return true;
      return ms > annReadMs;
    })
  ), [announcements, readAnnIds, annReadMs]);

  const extraIncomingSecretCount = useMemo(() => {
    const noticeDealIds = new Set(myNotices.filter((n) => n.dealId).map((n) => n.dealId));
    return incomingSecretDeals.filter(
      (d) =>
        (d.status === 'wait' || d.status === 'unread' || (d.issuedByAdmin && d.status === 'deal')) &&
        !noticeDealIds.has(d.id),
    ).length;
  }, [incomingSecretDeals, myNotices]);

  const totalNotificationCount =
    unreadAnnouncements.length + unreadSfMessages.length + myNotices.length + extraIncomingSecretCount;

  const markAnnouncementsRead = () => {
    const newestMs = announcements.reduce((max, a) => {
      const ms = a.createdAt?.toMillis?.() || 0;
      return ms > max ? ms : max;
    }, annReadMs || 0);
    if (newestMs > 0) {
      annReadStore.set(accountId, newestMs);
      setAnnReadMs(newestMs);
    }
    setReadAnnIds(new Set(announcements.map((a) => a.id)));
    setLiveAnnouncementAlert(null);
  };

  const markOneAnnouncementRead = (id) => {
    if (!id) return;
    setReadAnnIds((prev) => new Set([...prev, id]));
  };

  const clearMyNotificationsHistory = async () => {
    const newestMs = announcements.reduce((max, a) => {
      const ms = a.createdAt?.toMillis?.() || 0;
      return ms > max ? ms : max;
    }, Date.now());
    const nextIds = [...new Set([...(annClearedState?.ids || []), ...announcements.map((a) => a.id)])];
    const nextCleared = { atMs: newestMs, ids: nextIds.slice(-300) };
    annClearedStore.set(accountId, nextCleared);
    setAnnClearedState(nextCleared);
    annReadStore.set(accountId, newestMs);
    setAnnReadMs(newestMs);
    setReadAnnIds(new Set());
    setLiveAnnouncementAlert(null);
    if (accountId) {
      await rattie.dismissAllMyNotices(accountId).catch(() => {});
    }
  };

  const clearAllAnnouncementsHistory = async () => {
    await announcementsApi.clearAllAnnouncements();
    setLiveAnnouncementAlert(null);
  };

  const submissionIdFor = (m) => `${accountId}_${m.id}_${m.recurrence === 'DAILY' ? today() : 'once'}`;
  const statusFor = (m) => submissions.find((s) => s.id === submissionIdFor(m))?.status || null;

  // --- modals ---
  const openAuth = () => setModal({ type: 'auth' });
  const openMission = (mission, opts = {}) => setModal({ type: 'mission', mission, returnToList: !!opts.returnToList });
  const openThanks = (info = null) => setModal({ type: 'thanks', info });
  const openAccount = (next) => setModal({ type: 'account', next });
  const openEditor = (mission = null) => setModal({ type: 'editor', mission });
  const openUserEditor = (user = null) => setModal({ type: 'userEditor', user });
  const openMissions = () => setModal({ type: 'missions' });
  const openNotifications = () => setModal({ type: 'notifications' });
  const openBroadcast = () => setModal({ type: 'broadcast' });
  const openWheelSettings = () => setModal({ type: 'wheelSettings' });
  const openParticipant360 = (userId) => userId && setModal({ type: 'participant360', userId });
  const closeModal = () => setModal(null);

  // --- participant account (errors thrown back to form) ---
  const registerAccount = async ({ userId, country, password }) => {
    await api.registerAccount(userId, country, password);
    store.set(userId); setAccountId(userId);
  };
  const registerSelfAccount = async (payload) => {
    const newId = await api.registerSelfAccount(payload, {
      webhookUrl: hubSettings?.notifyWebhookUrl,
      emailWebhookUrl: hubSettings?.resetEmailWebhookUrl,
    });
    store.set(newId); setAccountId(newId);
    return newId;
  };
  const loginAccount = async ({ userId, password }) => {
    await api.checkPassword(userId, password);
    store.set(userId); setAccountId(userId);
  };
  const loginByIdentifier = async ({ identifier, password }) => {
    const id = await api.loginByIdentifier(identifier, password);
    store.set(id); setAccountId(id);
    return id;
  };
  const sendEmailPasswordReset = (identifier) =>
    api.sendEmailPasswordReset(identifier, { emailWebhookUrl: hubSettings?.resetEmailWebhookUrl });
  const verifyResetToken = (token) => api.verifyResetToken(token);
  const confirmResetToken = (token, newPassword) => api.confirmResetToken(token, newPassword);
  const verifyResetOobCode = (oobCode) => api.verifyResetOobCode(oobCode);
  const confirmResetOobCode = (oobCode, newPassword) => api.confirmResetOobCode(oobCode, newPassword);
  const completePasswordReset = async ({ userId, newPassword }) => {
    await api.completePasswordReset({ userId, newPassword });
    store.set(userId); setAccountId(userId);
  };
  const requestEmailConfirmation = (newEmail) =>
    api.requestEmailConfirmation({ userId: accountId, newEmail }, { emailWebhookUrl: hubSettings?.resetEmailWebhookUrl });
  const confirmEmailCode = (code) =>
    api.confirmEmailCode({ userId: accountId, code });
  const cancelEmailConfirmation = () =>
    api.cancelEmailConfirmation(accountId);
  const updateParticipantProfile = (payload) =>
    api.updateParticipantProfile({ userId: accountId, ...payload });
  const logoutAccount = () => { store.set(null); setAccountId(null); setModal(null); };

  // --- admin ---
  const tryAdminLogin = (pw) => {
    if (pw === SUPER_ADMIN_PASSWORD) {
      sessionStorage.setItem('isAdmin', '1');
      sessionStorage.setItem('adminRole', 'super');
      setAdminRole('super');
      setModal(null);
      return true;
    }
    if (pw === ADMIN_PASSWORD) {
      sessionStorage.setItem('isAdmin', '1');
      sessionStorage.setItem('adminRole', 'admin');
      setAdminRole('admin');
      setModal(null);
      return true;
    }
    return false;
  };
  const logoutAdmin = () => {
    sessionStorage.removeItem('isAdmin');
    sessionStorage.removeItem('adminRole');
    setAdminRole(null);
  };

  // --- actions ---
  const run = async (fn) => { try { await fn(); } catch (e) { setError(e.message); } };
  const actions = {
    sendGossip: (text, showName, via) => api.sendGossip({ id: accountId, name: profile?.name || '' }, text, showName, via, { webhookUrl: hubSettings?.notifyWebhookUrl }),
    sendTelegramDigest: (opts = { includeGossips: true }) => api.sendAdminTelegramDigest(opts, hubSettings?.notifyWebhookUrl),
    giftPoints: (recipientId, amount, comment) => rattie.giftPoints(accountId, recipientId, amount, comment),
    submitStealRequest: (payload) => rattie.submitStealRequest({ ...payload, thiefId: accountId, thiefName: profile?.name || '' }, { webhookUrl: hubSettings?.notifyWebhookUrl }),
    approveStealRequest: (req) => run(() => rattie.approveStealRequest(req)),
    rejectStealRequest: (id) => run(() => rattie.rejectStealRequest(id)),
    saveHeistTask: (data, id) => run(() => rattie.saveHeistTask(data, id)),
    deleteHeistTask: (id) => run(() => rattie.removeHeistTask(id)),
    seedHeistTasks: () => run(() => rattie.seedHeistTasks()),
    saveHeistConfig: (patch) => run(() => rattie.setHeistConfig(patch)),
    dismissNotice: (id) => run(() => rattie.dismissNotice(id)),
    submitMission: async (m, proof) => {
      try {
        if (!accountId || !profile?.name) {
          throw new Error('Account profile is still loading — please try again.');
        }
        const pts = Number(m.points) || 0;
        return await api.sendSubmission(
          submissionIdFor(m),
          {
            missionId: m.id,
            missionTitle: m.title,
            points: pts,
            coins: coinsForPoints(pts, m.coins),
            userId: accountId,
            userName: profile.name,
            proofType: proof.type,
            proofValue: proof.value,
          },
          {
            autoClaim: Boolean(m.autoClaim),
            webhookUrl: hubSettings?.notifyWebhookUrl,
          },
        );
      } catch (e) {
        setError(e.message);
        return null;
      }
    },
    clearGossips: () => run(() => api.clearGossips()),
    deleteGossip: (id) => run(() => api.deleteGossip(id)),
    clearSubmissions: (missionId) => run(() => api.clearSubmissions(missionId)),
    approve: (s) => run(() => api.approveSubmission(s)),
    approveSubmissionDirect: (s) => api.approveSubmission(s),
    reject: (id) => run(() => api.rejectSubmission(id)),
    adjustPoints: (userId, delta, reason) => run(() => api.adjustPoints(userId, delta, reason)),
    adjustPointsBatch: (userIds, delta, reason) => run(() => api.adjustPointsBatch(userIds, delta, reason)),
    revertPointsLogEntry: (entry) => api.revertPointsLogEntry(entry),
    syncDemoAccounts: () => run(() => api.ensureDemoAccounts(true)),
    saveReflectionConfig: (patch) => reflection.saveReflectionConfig(patch),
    confirmReflectionDone: (payload) => reflection.confirmReflectionDone(payload, { webhookUrl: hubSettings?.notifyWebhookUrl }),
    approveReflectionLog: (log) => reflection.approveReflectionLog(log),
    resetReflectionLog: (log) => reflection.resetReflectionLog(log),
    requestPasswordReset: (payload) => api.requestPasswordReset(payload, { webhookUrl: hubSettings?.notifyWebhookUrl }),
    allowUserPasswordReset: (userId) => run(() => api.allowUserPasswordReset(userId)),
    saveMission: (data, id) => run(() => api.saveMission(data, id)),
    deleteMission: (id) => run(() => api.removeMission(id)),
    saveUser: (data, id) => run(() => api.saveUser(data, id)),
    setUserFromProject: (userId, fromProject) => run(() => api.setUserFromProject(userId, fromProject)),
    setLeaderboardBlur: (mode) => run(() => api.setLeaderboardBlur(accountId, mode)),
    resetAccount: (id) => run(() => api.resetAccount(id)),
    // removing a person also keeps the games consistent (contracts pass on / links are freed)
    removeUser: (id) => run(async () => {
      const nameOf = (x) => users.find((u) => u.id === x)?.name || 'Unknown';
      await games.detachUser('sf', id, nameOf).catch(() => {});
      await games.detachUser('kg', id, nameOf).catch(() => {});
      await api.removeUser(id);
    }),
    setHomeHidden: (id, hidden) => run(() => api.setHomeHidden(id, hidden)),
    setAllHomeHidden: (ids, hidden) => run(() => api.setAllHomeHidden(ids, hidden)),
    seedMissions: () => run(() => api.ensureOnboardingMissions(true)),
    saveMouseLook: (look) => mouseAvatar.saveMouseLook(accountId, look),
    buyMouseCostume: (opts) => mouseAvatar.buyMouseCostume({ userId: accountId, ...opts }),
    buyMouseBg: (opts) => mouseAvatar.buyMouseBg({ userId: accountId, ...opts }),
    saveHubSettings: (patch) => api.saveHubSettings(patch),
    sendAnnouncement: (payload) => announcementsApi.sendAnnouncement(payload),
    sendTemplatedAnnouncement: (payload) => announcementsApi.sendTemplatedAnnouncement(payload),
    publishScheduledNow: (id) => announcementsApi.publishScheduledNow(id),
    saveNotificationTemplate: (payload) => announcementsApi.saveNotificationTemplate(payload),
    deleteNotificationTemplate: (id) => run(() => announcementsApi.deleteNotificationTemplate(id)),
    deleteAnnouncement: (id) => run(() => announcementsApi.deleteAnnouncement(id)),
    saveDailyVotingConfig: (cfg) => dailyVotingApi.saveDailyVotingConfig(cfg),
    launchDailyVoting: (cfg) => dailyVotingApi.launchDailyVoting(cfg),
    stopDailyVoting: () => dailyVotingApi.stopDailyVoting(),
    reopenDailyVoting: () => dailyVotingApi.reopenDailyVoting(),
    pauseDailyVoting: () => dailyVotingApi.pauseDailyVoting(),
    resumeDailyVoting: () => dailyVotingApi.resumeDailyVoting(),
    endDailyVotingEarly: () => dailyVotingApi.endDailyVotingEarly(),
    setDailyVotingVisibility: (visible) => dailyVotingApi.setDailyVotingVisibility(visible),
    sendDailyVotingReminder: (opts) => dailyVotingApi.sendDailyVotingReminder(opts),
    submitDailyBallot: (payload) => dailyVotingApi.submitDailyBallot(payload),
    clearMyVoteForCategory: (payload) => dailyVotingApi.clearMyVoteForCategory(payload),
    submitCategorySuggestion: (payload) => dailyVotingApi.submitCategorySuggestion(payload),
    updateSuggestionStatus: (id, status) => dailyVotingApi.updateSuggestionStatus(id, status),
    tallySingleVotingDay: (cfg, day, allV) => dailyVotingApi.tallySingleVotingDay(cfg, day, users, allV),
    publishManualDailyResults: (payload) => dailyVotingApi.publishManualDailyResults(payload),
    saveScheduleConfig: (payload) => scheduleApi.saveScheduleConfig(payload),
    resetScheduleToTemplate: () => scheduleApi.resetScheduleToTemplate(),
    createCulturalGroup: (payload) => scheduleApi.createCulturalGroup(payload),
    joinCulturalGroup: (payload) => scheduleApi.joinCulturalGroup(payload),
    leaveCulturalGroup: (payload) => scheduleApi.leaveCulturalGroup(payload),
    removeCulturalGroup: (payload) => scheduleApi.removeCulturalGroup(payload),
    markSlotAttendance: (payload) => scheduleApi.markSlotAttendance(payload),
    markSlotAttendanceBatch: (payload) => scheduleApi.markSlotAttendanceBatch(payload),
    selfCheckInSlot: (payload) => scheduleApi.selfCheckInSlot({ ...payload, user: profile }),
    submitActivityChallenge: async ({ dayId, dayLabel, slot, proofType, proofValue }) => {
      if (!accountId || !profile?.name) {
        throw new Error('Sign in and wait for your profile to load before submitting.');
      }
      if (!slot?.challenge) {
        throw new Error('This activity does not have an active challenge.');
      }
      const pts = Number(slot.challenge.points) || 10;
      return api.sendSubmission(
        `${accountId}__act_${dayId}_${slot.id}`,
        {
          kind: 'activity_challenge',
          dayId,
          slotId: slot.id,
          missionId: `act_${dayId}_${slot.id}`,
          missionTitle: `📅 ${dayLabel ? `${dayLabel}: ` : ''}${slot.challenge.title || slot.title}`,
          points: pts,
          coins: coinsForPoints(pts, slot.challenge.coins),
          userId: accountId,
          userName: profile.name,
          proofType: proofType || slot.challenge.proofType || 'comment',
          proofValue: proofValue || 'Completed activity challenge',
        },
        {
          autoClaim: Boolean(slot.challenge.autoClaim),
          webhookUrl: hubSettings?.notifyWebhookUrl,
        },
      );
    },
    drawMouseChallenge: (isSkip = false) => mouseChallengesApi.drawMouseChallenge({ userId: accountId, isSkip }),
    submitMouseChallengeProof: (payload) => mouseChallengesApi.submitMouseChallengeProof({
      user: profile,
      ...payload,
      webhookUrl: hubSettings?.notifyWebhookUrl,
    }),
    saveMouseChallengeTask: (data, id) => mouseChallengesApi.saveMouseChallengeTask(data, id),
    deleteMouseChallengeTask: (id) => mouseChallengesApi.deleteMouseChallengeTask(id),
    resetMouseChallengesToSeed: () => mouseChallengesApi.resetMouseChallengesToSeed(),
    createSecretDeal: (payload) => secretDealApi.createSecretDeal({
      ...payload,
      userId: accountId,
      userName: profile?.name || 'Participant',
    }),
    sendSecretMessage: (payload) => secretDealApi.sendSecretMessage({
      ...payload,
      userId: accountId,
      userName: profile?.name || 'Participant',
    }),
    markSecretMessageRead: (messageId) => secretDealApi.markSecretMessageRead(messageId, accountId),
    sendAdminSecretDeal: (payload) => secretDealApi.sendAdminSecretDeal({
      ...payload,
      allUsers: users,
    }),
    respondSecretDeal: (dealId, payload) => secretDealApi.respondSecretDeal(dealId, payload),
    respondP2PSecretDeal: (dealId, payload) => secretDealApi.respondP2PSecretDeal(dealId, accountId, payload),
    finalizeP2PCounteroffer: (dealId, payload) => secretDealApi.finalizeP2PCounteroffer(dealId, accountId, payload),
    resolveReportedSecretDeal: (dealId, payload) => secretDealApi.resolveReportedSecretDeal(dealId, payload),
    respondSecretDealCounteroffer: (dealId, accept) => secretDealApi.respondCounteroffer(dealId, accountId, accept),
    submitSecretDealProof: (dealId, payload) => secretDealApi.submitSecretDealProof(dealId, accountId, payload),
    reviewSecretDealProof: (dealId, payload) => secretDealApi.reviewSecretDealProof(dealId, payload),
    resolveSecretDealChallenge: (dealId, payload) => secretDealApi.resolveChallengeDeal(dealId, payload),
    saveSecretDealTask: (data, id) => secretDealApi.saveSecretDealTask(data, id),
    deleteSecretDealTask: (id) => secretDealApi.deleteSecretDealTask(id),
    resetSecretDealTasksToSeed: () => secretDealApi.resetSecretDealTasksToSeed(),
  };

  return (
    <AppContext.Provider value={{
      uid, accountId, gossips, isAdmin, isSuperAdmin, homeHidden, homeReady, hubSettings, modal, users, profile, rank, wallet2048, lastChange, myHistory, pointsLog, submissions, pendingCount,
      mySfPlayer, unreadSfMessages, allAnnouncements, announcements, notificationTemplates, unreadAnnouncements, totalNotificationCount,
      liveAnnouncementAlert, dismissLiveAnnouncementAlert: () => setLiveAnnouncementAlert(null),
      markAnnouncementsRead, markOneAnnouncementRead, clearMyNotificationsHistory, clearAllAnnouncementsHistory,
      dailyVotingConfig, dailyVotes, myDailyVotes, dailyResults, dailySuggestions,
      schedule, scheduleAttendance,
      mouseChallengesConfig, myMouseChallenge,
      secretDealTasks: activeSecretDealTasks, allSecretDealTasks: secretDealTasks, secretDeals, mySecretDeals, incomingSecretDeals, pendingSecretDealsCount,
      secretDealAlert, dismissSecretDealAlert: () => setSecretDealAlert(null),
      punishments, helpTickets, openHelpCount, passwordResets, pendingPasswordResetCount, pendingReflectionCount,
      helpTicketAlert, dismissHelpAlert: () => setHelpTicketAlert(null),
      missionAlert, dismissMissionAlert: () => setMissionAlert(null),
      passwordResetAlert, dismissPasswordResetAlert: () => setPasswordResetAlert(null),
      reflectionAlert, dismissReflectionAlert: () => setReflectionAlert(null),
      reflectionConfig, reflectionLogs,
      missions: visibleMissions, allMissions: missions,
      heistTasks: activeHeistTasks, allHeistTasks: heistTasks, heistConfig, stealRequests, myStealRequests, myNotices,
      error, setError, firebaseConfigured, statusFor, openAuth, openMission, openThanks, openAccount, openEditor, openUserEditor,
      openMissions, openNotifications, openBroadcast, openWheelSettings, openParticipant360,
      wheelPrefs, updateWheelPrefs, resetWheelPrefs,
      theme, setTheme, toggleTheme,
      closeModal, tryAdminLogin, logoutAdmin, registerAccount, registerSelfAccount, loginAccount, loginByIdentifier, sendEmailPasswordReset, verifyResetToken, confirmResetToken, verifyResetOobCode, confirmResetOobCode, completePasswordReset, requestEmailConfirmation, confirmEmailCode, cancelEmailConfirmation, updateParticipantProfile, logoutAccount, ...actions,
    }}>
      {children}
    </AppContext.Provider>
  );
}
