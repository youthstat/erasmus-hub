import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { Banner, Step } from '../components/games/RulesBits.jsx';
import SelfReflectionDiary from '../components/reflection/SelfReflectionDiary.jsx';
import { useApp } from '../context/AppContext.jsx';
import { todayKey } from '../firebase/punishment.js';
import { reflectionLogStatus } from '../firebase/reflection.js';
import { PADLET_URL, REFLECTION_POINTS_PER_DAY, REFLECTION_PROMPTS } from '../config/settings.js';
import { ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { normalizeUrl, safeHttpUrl } from '../utils/mission.js';

export { PADLET_URL };

export default function ReflectionPage({ initialTab = 'group' }) {
  const {
    profile,
    users,
    openAccount,
    reflectionConfig,
    reflectionLogs,
    confirmReflectionDone,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const resolvedInitial = tabParam === 'diary' ? 'diary' : initialTab;
  const [activeTab, setActiveTab] = useState(resolvedInitial); // 'group' | 'diary'
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    if (tabParam === 'diary' || tabParam === 'group') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const selectTab = (next) => {
    setActiveTab(next);
    setSearchParams(next === 'diary' ? { tab: 'diary' } : {});
  };

  const today = todayKey();
  const rawPadletUrl = reflectionConfig?.padletUrl || PADLET_URL;
  const padletUrl = safeHttpUrl(rawPadletUrl) || normalizeUrl(rawPadletUrl);
  const ptsPerDay = Number(reflectionConfig?.pointsPerDay) || REFLECTION_POINTS_PER_DAY;
  const teams = reflectionConfig?.teams || [];
  const nameOf = (id) => users.find((u) => u.id === id)?.name || 'Unknown';

  const myTeam = profile ? teams.find((t) => Array.isArray(t.memberIds) && t.memberIds.includes(profile.id)) : null;
  const myTeamLog = myTeam ? reflectionLogs.find((l) => l.teamId === myTeam.id && l.day === today) : null;
  const myTeamStatus = myTeamLog ? reflectionLogStatus(myTeamLog) : null;

  const markDone = async () => {
    if (!myTeam || !profile) return;
    setBusy(true); setMsg(''); setOk('');
    try {
      const res = await confirmReflectionDone({
        teamId: myTeam.id,
        userId: profile.id,
        userName: profile.name,
      });
      setOk(
        `Thank you for completing today’s reflection! The administrator will check your Padlet board, and once everything is filled in, ${res.teamName} will receive +${res.points} PTS per member.`,
      );
    } catch (err) {
      setMsg(err.message || 'Could not submit today’s reflection.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
      <Header back />
      <Banner title="Reflection Space" cls="bg-cobalt text-white" frames={['reflect1', 'reflect2', 'reflect3', 'reflect4']}>
        Share evening reflections with your team for +{ptsPerDay} PTS after Padlet review, or open your private Diary — seen only by you.
      </Banner>

      {/* Window / Mode Switcher */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <button
          type="button"
          onClick={() => selectTab('group')}
          className={`min-w-0 w-full border-[3px] border-ink rounded-2xl px-2.5 sm:px-4 py-2.5 sm:py-3 font-mono text-[11px] sm:text-sm font-extrabold uppercase transition cursor-pointer flex items-center justify-center text-center leading-tight break-words ${
            activeTab === 'group' ? 'bg-sun text-ink shadow-b6 -translate-y-0.5' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg hover:bg-paper'
          }`}
        >
          <span>
            Group Reflection
            <br className="sm:hidden" /> (+{ptsPerDay} PTS)
          </span>
        </button>
        <button
          type="button"
          onClick={() => selectTab('diary')}
          className={`min-w-0 w-full border-[3px] border-ink rounded-2xl px-2.5 sm:px-4 py-2.5 sm:py-3 font-mono text-[11px] sm:text-sm font-extrabold uppercase transition cursor-pointer flex items-center justify-center text-center leading-tight break-words ${
            activeTab === 'diary' ? 'bg-[#DCD0FF] text-ink shadow-b6 -translate-y-0.5' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg hover:bg-paper'
          }`}
        >
          <span>
            Personal Self-Reflection
            <br className="sm:hidden" /> (Private)
          </span>
        </button>
      </div>

      {activeTab === 'diary' ? (
        <SelfReflectionDiary userId={profile?.id || 'guest'} userName={profile?.name || ''} />
      ) : (
        <>
          {/* Explanation & Evening Rules (no leader needed) */}
          <section className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
            <Step n="01" tag="When" title="Every evening" cls="bg-sun text-ink" nextArrow>
              <p>
                Daily group reflection takes place <b>every evening after sessions</b>. Your team gathers together at any cozy spot on campus.
              </p>
            </Step>
            <Step n="02" tag="One click" title="Any member can submit" cls="bg-neon text-ink" nextArrow>
              <p>
                No leader selection is needed — discuss tonight’s questions, post your team’s answers on Padlet, and <b>any one member</b> clicks the completion button once for the whole group.
              </p>
            </Step>
            <div className="col-span-2 md:col-span-1">
              <Step n="03" tag="Reward" title={`+${ptsPerDay} PTS per day`} cls="bg-[#B89CFF] text-ink">
                <p>
                  The administrator will review your team’s Padlet board, and once everything is filled in, every member receives <b>+{ptsPerDay} PTS</b>!
                </p>
              </Step>
            </div>
          </section>

          {/* Daily Prompts & Padlet Link */}
          <section className="box shadow-b8 overflow-hidden">
            <div className="bg-sun text-ink border-b-[3px] border-ink px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <h2 className="text-base sm:text-xl font-extrabold uppercase flex items-center gap-2">
                <img src={ERASMUS_STICKERS.campfire} alt="" className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" draggable={false} />
                <span>Tonight’s group reflection questions</span>
              </h2>
              {padletUrl && (
                <a href={padletUrl} target="_blank" rel="noopener noreferrer" className="btn bg-ink text-sun !px-3 !py-1.5 text-[11px] sm:text-xs">
                  Open Padlet board →
                </a>
              )}
            </div>
            <div className="p-3 sm:p-6 bg-paper flex flex-col gap-3 sm:gap-4">
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
                {REFLECTION_PROMPTS.map((q, i) => (
                  <div key={q} className="border-[2.5px] sm:border-[3px] border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-2.5 sm:p-4 shadow-b4 flex flex-col gap-1 sm:gap-1.5 min-w-0">
                    <span className="tag bg-cobalt text-white self-start !text-[9px] sm:!text-[11px]">Question {String(i + 1).padStart(2, '0')}</span>
                    <p className="font-extrabold text-xs sm:text-base leading-snug break-words">{q}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <span className="font-mono text-[11px] sm:text-xs text-mute">
                  Fill in your team’s answers on Padlet first — the admin checks Padlet before awarding +{ptsPerDay} PTS!
                </span>
                {padletUrl && (
                  <a href={padletUrl} target="_blank" rel="noopener noreferrer" className="btn bg-cobalt text-white !px-3 !py-1.5 text-[11px] sm:text-xs">
                    Go to Padlet board →
                  </a>
                )}
              </div>
            </div>
          </section>

          {/* My Team Box */}
          <section className="box shadow-b8 overflow-hidden">
            <div className="bg-ink dark:bg-[#0D0F14] border-b-[3px] border-ink dark:border-line text-white px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
              <span className="text-base sm:text-xl font-extrabold uppercase tracking-tight">🪞 My reflection team</span>
            </div>
            <div className="p-4 sm:p-6 bg-white dark:bg-[#1B1E26] flex flex-col gap-4">
              {!profile && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-medium">Sign in to see your reflection team and mark today’s reflection as completed.</p>
                  <button className="btn bg-neon text-ink text-xs" onClick={() => openAccount(null)}>Sign in / Register</button>
                </div>
              )}

              {profile && !myTeam && (
                <p className="font-mono text-sm text-mute">
                  You have not been assigned to a reflection team yet. Ask an organizer to put you in a team!
                </p>
              )}

              {profile && myTeam && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="tag bg-cobalt text-white">YOUR TEAM</span>
                      <h3 className="text-xl sm:text-2xl font-extrabold uppercase mt-1">{myTeam.name}</h3>
                    </div>
                    {myTeamStatus === 'approved' ? (
                      <span className="tag bg-neon text-ink text-sm px-3 py-1.5">✓ VERIFIED (+{myTeamLog?.points || ptsPerDay} PTS)</span>
                    ) : myTeamStatus === 'pending' ? (
                      <span className="tag bg-sun text-ink text-sm px-3 py-1.5">⏳ SENT FOR ADMIN PADLET REVIEW</span>
                    ) : (
                      <span className="tag bg-paper text-ink text-sm px-3 py-1.5">READY FOR TODAY’S REFLECTION</span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {(myTeam.memberIds || []).map((uid) => (
                      <span key={uid} className={`tag ${uid === profile.id ? 'bg-sun text-ink' : 'bg-paper text-ink dark:text-fg'}`}>
                        {nameOf(uid)}{uid === profile.id ? ' (you)' : ''}
                      </span>
                    ))}
                  </div>

                  {/* Motivational status banner visible to ALL team members once ONE teammate clicks the button */}
                  {myTeamLog && (
                    <div className={`border-[3px] border-ink rounded-xl p-4 shadow-b4 flex flex-col gap-1 text-ink ${
                      myTeamStatus === 'approved' ? 'bg-neon' : 'bg-sun/85'
                    }`}>
                      <div className="font-extrabold text-sm sm:text-base uppercase">
                        {myTeamStatus === 'approved'
                          ? '🎉 Thank you for completing today’s reflection!'
                          : '💛 Thank you for completing today’s reflection!'}
                      </div>
                      <p className="text-xs sm:text-sm font-medium text-ink">
                        {myTeamStatus === 'approved'
                          ? `Your Padlet has been checked and every member received +${myTeamLog.points || ptsPerDay} PTS. Great honest conversation today!`
                          : `Submitted by ${myTeamLog.confirmedByName}. Every honest pause helps your team grow — the administrator will review your Padlet board, and once everything is filled in, your team will receive +${ptsPerDay} PTS!`}
                      </p>
                    </div>
                  )}

                  {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
                  {ok && !myTeamLog && <p className="border-[3px] border-ink rounded-xl bg-neon text-ink px-4 py-3 font-bold shadow-b4">{ok}</p>}

                  {!myTeamLog && (
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 border-ink/15">
                      <p className="text-xs sm:text-sm font-medium text-mute">
                        Finished discussing and filling in your Padlet board? One person in your team clicks this button to notify the admin!
                      </p>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={markDone}
                        className="btn bg-neon text-ink disabled:opacity-50"
                      >
                        {busy ? 'Sending…' : `✓ Reflection happened today`}
                      </button>
                    </div>
                  )}
                </>
              )}
              <div className="flex justify-end pt-1">
                <span className="font-mono text-[9px] sm:text-[10px] font-semibold text-ink/55 dark:text-mute leading-none">{today}</span>
              </div>
            </div>
          </section>

          {/* All Reflection Teams Overview */}
          <section className="box shadow-b8 overflow-hidden">
            <div className="bg-sun text-ink border-b-[3px] border-ink px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
              <span className="text-base sm:text-xl font-extrabold uppercase tracking-tight">👥 Reflection teams &amp; members</span>
            </div>
            <div className="p-3 sm:p-6 bg-paper grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
              {teams.map((t) => {
                const log = reflectionLogs.find((l) => l.teamId === t.id && l.day === today);
                const st = log ? reflectionLogStatus(log) : null;
                const isMine = myTeam?.id === t.id;
                return (
                  <div
                    key={t.id}
                    className={`border-[2.5px] sm:border-[3px] border-ink rounded-xl p-2.5 sm:p-4 shadow-b4 flex flex-col gap-2 min-w-0 ${isMine ? 'bg-sun/35 dark:bg-sun/20' : 'bg-white dark:bg-[#1B1E26]'}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-1.5">
                      <h4 className="font-extrabold uppercase text-sm sm:text-lg leading-tight break-words">{t.name}</h4>
                      <span className={`tag !text-[9px] sm:!text-[11px] shrink-0 ${
                        st === 'approved' ? 'bg-neon text-ink' : st === 'pending' ? 'bg-sun text-ink' : 'bg-paper text-mute'
                      }`}>
                        {st === 'approved' ? 'DONE ✓' : st === 'pending' ? 'IN REVIEW' : 'WAITING'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {(t.memberIds || []).map((uid) => (
                        <span key={uid} className={`tag !text-[9px] sm:!text-[10px] ${uid === profile?.id ? 'bg-sun text-ink' : 'bg-paper text-ink dark:text-fg'}`}>
                          {nameOf(uid)}
                        </span>
                      ))}
                      {(!t.memberIds || t.memberIds.length === 0) && (
                        <span className="font-mono text-[10px] sm:text-xs text-mute">No members yet</span>
                      )}
                    </div>
                  </div>
                );
              })}
              {teams.length === 0 && (
                <p className="font-mono text-sm text-mute col-span-full">
                  Reflection teams have not been created by organizers yet.
                </p>
              )}
            </div>
            <div className="px-3 sm:px-6 pb-3 bg-paper flex justify-end">
              <span className="font-mono text-[9px] sm:text-[10px] font-semibold text-ink/55 dark:text-mute leading-none">Today: {today}</span>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
