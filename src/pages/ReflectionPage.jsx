import { useState } from 'react';
import Header from '../components/layout/Header.jsx';
import { Banner, Step } from '../components/games/RulesBits.jsx';
import SelfReflectionDiary from '../components/reflection/SelfReflectionDiary.jsx';
import { useApp } from '../context/AppContext.jsx';
import { todayKey } from '../firebase/punishment.js';
import { reflectionLogStatus } from '../firebase/reflection.js';
import { PADLET_URL, REFLECTION_POINTS_PER_DAY, REFLECTION_PROMPTS } from '../config/settings.js';
import { ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { DIARY_MOUSE_STICKERS } from '../assets/diary/index.js';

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

  const [activeTab, setActiveTab] = useState(initialTab); // 'group' | 'diary'
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');

  const today = todayKey();
  const padletUrl = reflectionConfig?.padletUrl || PADLET_URL;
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
        Share evening reflections with your team for +{ptsPerDay} PTS after Padlet review, or open your private personal Self-Reflection Diary — seen only by you.
      </Banner>

      {/* Window / Mode Switcher */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('group')}
          className={`border-[3px] border-ink rounded-2xl px-4 py-3 font-mono text-xs sm:text-sm font-extrabold uppercase transition cursor-pointer flex items-center justify-center gap-2 ${
            activeTab === 'group' ? 'bg-sun text-ink shadow-b6 -translate-y-0.5' : 'bg-white text-ink hover:bg-paper'
          }`}
        >
          <img src={ERASMUS_STICKERS.campfire} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
          <span className="whitespace-nowrap">Group Reflection (+{ptsPerDay} PTS)</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('diary')}
          className={`border-[3px] border-ink rounded-2xl px-4 py-3 font-mono text-xs sm:text-sm font-extrabold uppercase transition cursor-pointer flex items-center justify-center gap-2 ${
            activeTab === 'diary' ? 'bg-[#FF94B8] text-ink shadow-b6 -translate-y-0.5' : 'bg-white text-ink hover:bg-paper'
          }`}
        >
          <img src={DIARY_MOUSE_STICKERS[0].src} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
          <span className="whitespace-nowrap">Self-Reflection Diary (Private)</span>
        </button>
      </div>

      {activeTab === 'diary' ? (
        <SelfReflectionDiary userId={profile?.id || 'guest'} userName={profile?.name || ''} />
      ) : (
        <>
          {/* Explanation & Evening Rules (no leader needed) */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Step n="01" tag="When" title="Every evening" cls="bg-sun">
              <p className="text-sm font-medium">
                Daily group reflection takes place <b>every evening after sessions</b>. Your team gathers together at any cozy spot on campus.
              </p>
            </Step>
            <Step n="02" tag="One click" title="Any member can submit" cls="bg-neon">
              <p className="text-sm font-medium">
                No leader selection is needed — discuss tonight’s questions, post your team’s answers on Padlet, and <b>any one member</b> clicks the completion button once for the whole group.
              </p>
            </Step>
            <Step n="03" tag="Reward" title={`+${ptsPerDay} PTS after review`} cls="bg-[#B89CFF]">
              <p className="text-sm font-medium">
                The administrator will review your team’s Padlet board, and once everything is filled in, every member receives <b>+{ptsPerDay} PTS</b>!
              </p>
            </Step>
          </section>

          {/* Daily Prompts & Padlet Link */}
          <section className="box shadow-b8 overflow-hidden">
            <div className="bg-sun border-b-[3px] border-ink px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg sm:text-xl font-extrabold uppercase flex items-center gap-2">
                <img src={ERASMUS_STICKERS.campfire} alt="" className="w-7 h-7 object-contain shrink-0" draggable={false} />
                <span>Tonight’s group reflection questions</span>
              </h2>
              {padletUrl && (
                <a href={padletUrl} target="_blank" rel="noopener noreferrer" className="btn bg-ink text-sun text-xs">
                  Open Padlet board →
                </a>
              )}
            </div>
            <div className="p-4 sm:p-6 bg-paper flex flex-col gap-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {REFLECTION_PROMPTS.map((q, i) => (
                  <div key={q} className="border-[3px] border-ink rounded-xl bg-white p-4 shadow-b4 flex flex-col gap-1.5">
                    <span className="tag bg-cobalt text-white self-start">Question {String(i + 1).padStart(2, '0')}</span>
                    <p className="font-extrabold text-sm sm:text-base leading-snug">{q}</p>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <span className="font-mono text-xs text-mute">
                  Fill in your team’s answers on Padlet first — the admin checks Padlet before awarding +{ptsPerDay} PTS!
                </span>
                {padletUrl && (
                  <a href={padletUrl} target="_blank" rel="noopener noreferrer" className="btn bg-cobalt text-white text-xs">
                    Go to Padlet board →
                  </a>
                )}
              </div>
            </div>
          </section>

          {/* My Team Box */}
          <section className="box shadow-b8 overflow-hidden">
            <div className="bg-ink text-white px-4 sm:px-6 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
              <span>🪞 My reflection team</span>
              <span className="text-sun">{today}</span>
            </div>
            <div className="p-4 sm:p-6 bg-white flex flex-col gap-4">
              {!profile && (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-medium">Sign in to see your reflection team and mark today’s reflection as completed.</p>
                  <button className="btn bg-neon text-xs" onClick={() => openAccount(null)}>Sign in / Register</button>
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
                      <h3 className="text-2xl sm:text-3xl font-extrabold uppercase mt-1">{myTeam.name}</h3>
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
                      <span key={uid} className={`tag ${uid === profile.id ? 'bg-sun' : 'bg-paper'}`}>
                        {nameOf(uid)}{uid === profile.id ? ' (you)' : ''}
                      </span>
                    ))}
                  </div>

                  {/* Motivational status banner visible to ALL team members once ONE teammate clicks the button */}
                  {myTeamLog && (
                    <div className={`border-[3px] border-ink rounded-xl p-4 shadow-b4 flex flex-col gap-1 ${
                      myTeamStatus === 'approved' ? 'bg-neon' : 'bg-sun/60'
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
                  {ok && !myTeamLog && <p className="border-[3px] border-ink rounded-xl bg-neon px-4 py-3 font-bold shadow-b4">{ok}</p>}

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
            </div>
          </section>

          {/* All Reflection Teams Overview */}
          <section className="box shadow-b8 overflow-hidden">
            <div className="bg-sun border-b-[3px] border-ink px-4 sm:px-6 py-3 font-mono font-bold uppercase flex flex-wrap items-center justify-between gap-2">
              <span>👥 Reflection teams &amp; members ({teams.length})</span>
              <span className="text-xs">Today: {today}</span>
            </div>
            <div className="p-4 sm:p-6 bg-paper grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((t) => {
                const log = reflectionLogs.find((l) => l.teamId === t.id && l.day === today);
                const st = log ? reflectionLogStatus(log) : null;
                const isMine = myTeam?.id === t.id;
                return (
                  <div
                    key={t.id}
                    className={`border-[3px] border-ink rounded-xl p-4 shadow-b4 flex flex-col gap-2.5 ${isMine ? 'bg-sun/35' : 'bg-white'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-extrabold uppercase text-lg leading-tight break-words">{t.name}</h4>
                      <span className={`tag shrink-0 ${
                        st === 'approved' ? 'bg-neon text-ink' : st === 'pending' ? 'bg-sun text-ink' : 'bg-paper text-mute'
                      }`}>
                        {st === 'approved' ? 'DONE ✓' : st === 'pending' ? 'IN REVIEW' : 'WAITING'}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(t.memberIds || []).map((uid) => (
                        <span key={uid} className={`tag !text-[10px] ${uid === profile?.id ? 'bg-sun' : 'bg-paper'}`}>
                          {nameOf(uid)}
                        </span>
                      ))}
                      {(!t.memberIds || t.memberIds.length === 0) && (
                        <span className="font-mono text-xs text-mute">No members yet</span>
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
          </section>
        </>
      )}
    </div>
  );
}
