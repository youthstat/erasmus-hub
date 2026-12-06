import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import {
  SCHEDULE_CATEGORIES,
  resolveScheduleSticker,
  scheduleSlotKey,
} from '../firebase/schedule.js';
import { normalizeUrl } from '../utils/mission.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';
import { CUSTOM_STICKERS } from '../assets/custom_stickers/index.js';

function CulturalNightSection({ dayId, slot, groups, profile, isAdmin, openAccount, createCulturalGroup, joinCulturalGroup, leaveCulturalGroup, removeCulturalGroup, setError }) {
  const [groupName, setGroupName] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyGroupId, setBusyGroupId] = useState(null);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!profile) {
      openAccount(null);
      return;
    }
    setCreating(true);
    try {
      await createCulturalGroup({
        dayId,
        slotId: slot.id,
        groupName,
        user: profile,
      });
      setGroupName('');
    } catch (err) {
      setError(err?.message || 'Could not create cultural evening group.');
    } finally {
      setCreating(false);
    }
  };

  const handleJoin = async (groupId) => {
    if (!profile) {
      openAccount(null);
      return;
    }
    setBusyGroupId(groupId);
    try {
      await joinCulturalGroup({ dayId, slotId: slot.id, groupId, user: profile });
    } catch (err) {
      setError(err?.message || 'Could not join team.');
    } finally {
      setBusyGroupId(null);
    }
  };

  const handleLeave = async (groupId) => {
    if (!profile) return;
    setBusyGroupId(groupId);
    try {
      await leaveCulturalGroup({ dayId, slotId: slot.id, groupId, userId: profile.id });
    } catch (err) {
      setError(err?.message || 'Could not leave team.');
    } finally {
      setBusyGroupId(null);
    }
  };

  const handleAdminRemove = async (groupId) => {
    setBusyGroupId(groupId);
    try {
      await removeCulturalGroup({ dayId, slotId: slot.id, groupId });
    } catch (err) {
      setError(err?.message || 'Could not remove group.');
    } finally {
      setBusyGroupId(null);
    }
  };

  return (
    <div
      className="mt-1.5 border-2 border-ink rounded-lg bg-white p-2.5 flex flex-col gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <img src={CUSTOM_STICKERS.notifCultureNight} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-extrabold uppercase text-ink">
              Cultural Night Teams · Participants Choose Together
            </div>
            <div className="text-[10px] text-mute">
              Join a presenting pair or form your own crew for this evening.
            </div>
          </div>
        </div>
        {!profile && (
          <button
            type="button"
            onClick={() => openAccount(null)}
            className="btn bg-sun text-ink !px-2 !py-0.5 text-[10px] shrink-0"
          >
            Sign in to join
          </button>
        )}
      </div>

      {groups.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {groups.map((g) => {
            const members = Array.isArray(g.members) ? g.members : [];
            const isMember = Boolean(profile && members.some((m) => m.userId === profile.id));
            const isBusy = busyGroupId === g.id;
            return (
              <div
                key={g.id}
                className={`border-2 border-ink rounded-lg p-2 flex flex-col justify-between gap-1.5 ${
                  isMember ? 'bg-neon/35' : 'bg-paper'
                }`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0">
                    <div className="font-extrabold text-[11px] sm:text-xs uppercase leading-tight break-words">
                      {g.name}
                    </div>
                    <div className="font-mono text-[9px] text-mute mt-0.5">
                      {members.length} {members.length === 1 ? 'participant' : 'participants'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {profile && (
                      isMember ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleLeave(g.id)}
                          className="tag bg-white text-ink hover:bg-hot hover:text-white cursor-pointer !text-[9px] !py-0 !px-1.5 disabled:opacity-50"
                        >
                          {isBusy ? '…' : 'Leave'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleJoin(g.id)}
                          className="tag bg-sun text-ink hover:bg-neon cursor-pointer !text-[9px] !py-0 !px-1.5 disabled:opacity-50"
                        >
                          {isBusy ? '…' : '+ Join'}
                        </button>
                      )
                    )}
                    {isAdmin && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleAdminRemove(g.id)}
                        title="Remove group"
                        aria-label={`Remove ${g.name}`}
                        className="tag bg-white text-hot hover:bg-hot hover:text-white cursor-pointer !text-[9px] !py-0 !px-1.5"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </div>
                {members.length > 0 && (
                  <div className="text-[10px] font-medium text-ink/90 leading-snug">
                    {members.map((m) => (m.country ? `${m.userName} (${m.country})` : m.userName)).join(' · ')}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border-2 border-dashed border-ink/35 rounded-lg px-2.5 py-1.5 text-[11px] text-mute font-mono">
          No teams registered yet for this evening — be the first to form a pair or group below!
        </div>
      )}

      {profile && (
        <form onSubmit={handleCreate} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 pt-0.5">
          <input
            type="text"
            maxLength={60}
            value={groupName}
            onChange={(e) => setGroupName(e.target.value)}
            placeholder="New team or country pair (e.g. Ukraine & Spain)…"
            className="input !shadow-none flex-1 !py-1 !px-2.5 text-[11px] bg-[#fbf8f1] min-w-0"
          />
          <button
            type="submit"
            disabled={creating || groupName.trim().length < 2}
            className="btn bg-sun text-ink !px-2.5 !py-1 text-[11px] shrink-0 disabled:opacity-50"
          >
            {creating ? 'Creating…' : '+ Create group'}
          </button>
        </form>
      )}
    </div>
  );
}

function SlotCard({
  dayId,
  dayLabel,
  slot,
  expanded,
  onToggle,
  profile,
  isAdmin,
  openAccount,
  createCulturalGroup,
  joinCulturalGroup,
  leaveCulturalGroup,
  removeCulturalGroup,
  scheduleAttendance,
  submissions,
  selfCheckInSlot,
  submitActivityChallenge,
  setError,
}) {
  const cat = SCHEDULE_CATEGORIES[slot.category] || SCHEDULE_CATEGORIES.session;
  const stickerSrc = resolveScheduleSticker(slot.stickerKey, slot.category);
  const groups = Array.isArray(slot.culturalGroups) ? slot.culturalGroups : [];
  const hasNotes = Boolean(String(slot.notes || '').trim());
  const hasAttendance = Boolean(slot.attendanceEnabled);
  const chal = slot.challenge?.enabled ? slot.challenge : null;
  const isInteractive = hasNotes || slot.culturalNight || hasAttendance || Boolean(chal);

  const attKey = scheduleSlotKey(dayId, slot.id);
  const attRec = profile ? scheduleAttendance?.[attKey]?.[profile.id] || null : null;
  const attPts = Math.max(0, Math.round(Number(slot.attendancePts ?? 10) || 0));

  const chalPts = chal ? Math.max(1, Math.round(Number(chal.points) || 10)) : 0;
  const chalSub = profile && chal
    ? submissions.find((sub) => sub.id === `${profile.id}__act_${dayId}_${slot.id}`) || null
    : null;

  const [checkCode, setCheckCode] = useState('');
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkMsg, setCheckMsg] = useState(null);

  const [chalInput, setChalInput] = useState('');
  const [chalBusy, setChalBusy] = useState(false);
  const [chalMsg, setChalMsg] = useState(null);

  const handleCheckIn = async (e) => {
    e.preventDefault();
    if (!profile) {
      openAccount(null);
      return;
    }
    setCheckBusy(true);
    setCheckMsg(null);
    try {
      const res = await selfCheckInSlot({
        dayId,
        dayLabel,
        slotId: slot.id,
        slotTitle: slot.title,
        code: checkCode,
      });
      setCheckCode('');
      setCheckMsg({
        kind: 'ok',
        text: res?.rewardedNow
          ? `✓ Checked in! +${res.pts} PTS added!`
          : '✓ Checked in! You are marked Present.',
      });
    } catch (err) {
      setCheckMsg({ kind: 'err', text: err?.message || 'Check-in failed.' });
    } finally {
      setCheckBusy(false);
    }
  };

  const handleSubmitChallenge = async (e) => {
    e?.preventDefault?.();
    if (!profile) {
      openAccount(null);
      return;
    }
    if (!chal) return;
    setChalMsg(null);
    const pType = chal.proofType || 'comment';
    let value = '';
    if (pType === 'confirm') {
      value = 'Confirmed full participation';
    } else if (pType === 'link') {
      const norm = normalizeUrl(chalInput);
      if (!norm) {
        setChalMsg({ kind: 'err', text: 'Paste a valid link starting with https://.' });
        return;
      }
      value = norm;
    } else {
      const trimmed = chalInput.trim();
      if (trimmed.length < 4) {
        setChalMsg({ kind: 'err', text: 'Write at least 4 characters.' });
        return;
      }
      value = trimmed;
    }

    setChalBusy(true);
    try {
      await submitActivityChallenge({
        dayId,
        dayLabel,
        slot,
        proofType: pType,
        proofValue: value,
      });
      setChalInput('');
      setChalMsg({
        kind: 'ok',
        text: chal.autoClaim
          ? `✓ Completed! +${chalPts} PTS credited!`
          : '✓ Submitted to organizers! Points arrive after review.',
      });
    } catch (err) {
      setChalMsg({ kind: 'err', text: err?.message || 'Could not submit challenge.' });
    } finally {
      setChalBusy(false);
    }
  };

  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onClick={isInteractive ? onToggle : undefined}
      onKeyDown={isInteractive ? (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onToggle();
        }
      } : undefined}
      className={`border-2 border-ink rounded-xl p-2 sm:p-2.5 transition-all ${cat.bg} ${
        isInteractive ? 'cursor-pointer hover:-translate-y-0.5 shadow-b2 hover:shadow-b4' : 'shadow-b2'
      }`}
    >
      <div className="flex items-start gap-2 sm:gap-2.5">
        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border-2 border-ink bg-white flex items-center justify-center shrink-0">
          <img src={stickerSrc} alt="" className="w-6 h-6 object-contain" draggable={false} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-mono font-extrabold text-ink/80">
            <span className="bg-white border border-ink rounded px-1.5 py-0 text-ink tabular-nums">
              {slot.time || 'TBA'}
            </span>
            <span>{cat.label}</span>
            {slot.optional && (
              <>
                <span aria-hidden="true">·</span>
                <span className="italic text-hot font-bold">*not mandatory</span>
              </>
            )}
            {slot.location && (
              <>
                <span aria-hidden="true">·</span>
                <span>{slot.location}</span>
              </>
            )}
          </div>

          <h3 className="font-extrabold text-xs sm:text-sm leading-snug text-ink mt-0.5 break-words">
            {slot.title}
          </h3>

          {(slot.culturalNight || hasAttendance || chal || (hasNotes && !expanded)) && (
            <div className="flex flex-wrap items-center gap-1.5 mt-1">
              {hasAttendance && (
                attRec?.status === 'present' ? (
                  <span className="tag bg-neon text-ink !text-[9px] !py-0 !px-1.5">✓ PRESENT</span>
                ) : attRec?.status === 'late' ? (
                  <span className="tag bg-sun text-ink !text-[9px] !py-0 !px-1.5">⏰ LATE</span>
                ) : attRec?.status === 'absent' ? (
                  <span className="tag bg-hot text-white !text-[9px] !py-0 !px-1.5">✕ ABSENT</span>
                ) : (
                  <span className="tag bg-white text-ink !text-[9px] !py-0 !px-1.5">
                    📋 CHECK-IN +{attPts} PTS
                  </span>
                )
              )}

              {chal && (
                chalSub?.status === 'approved' ? (
                  <span className="tag bg-neon text-ink !text-[9px] !py-0 !px-1.5">
                    ✓ BONUS +{chalPts} PTS
                  </span>
                ) : chalSub?.status === 'pending' ? (
                  <span className="tag bg-sun text-ink !text-[9px] !py-0 !px-1.5">⏳ BONUS IN REVIEW</span>
                ) : (
                  <span className="tag bg-[#E7FCFD] text-ink !text-[9px] !py-0 !px-1.5">
                    ★ BONUS +{chalPts} PTS
                  </span>
                )
              )}

              {slot.culturalNight && (
                <span className="font-mono text-[9.5px] font-bold text-ink/80">
                  {groups.length > 0
                    ? `${groups.length} team${groups.length === 1 ? '' : 's'} signed up — tap to join or form yours`
                    : 'Open signup — tap to form a cultural evening team'}
                </span>
              )}
              {hasNotes && !expanded && (
                <span className="font-mono text-[9.5px] font-bold text-cobalt">
                  Organizer note available · tap to read
                </span>
              )}
            </div>
          )}
        </div>

        {isInteractive && (
          <span
            aria-hidden="true"
            className="w-6 h-6 rounded-md border-2 border-ink bg-white flex items-center justify-center font-mono text-[11px] font-black shrink-0"
          >
            {expanded ? '−' : '+'}
          </span>
        )}
      </div>

      {expanded && (
        <div
          className="mt-2 pt-2 border-t-2 border-ink/20 flex flex-col gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {hasNotes && (
            <div className="bg-white/90 border-2 border-ink rounded-lg px-2.5 py-1.5 text-[11px] sm:text-xs font-medium text-ink whitespace-pre-line">
              <div className="font-mono text-[9px] font-extrabold uppercase text-cobalt mb-0.5">
                Organizer Note
              </div>
              {slot.notes}
            </div>
          )}

          {hasAttendance && (
            <div className="bg-white border-2 border-ink rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-extrabold uppercase text-cobalt">
                  📋 Session Attendance (+{attPts} PTS)
                </span>
                {attRec?.status && (
                  <span className={`tag !text-[9px] !py-0 ${attRec.status === 'present' ? 'bg-neon' : attRec.status === 'late' ? 'bg-sun' : 'bg-hot text-white'}`}>
                    {attRec.status === 'present' ? '✓ PRESENT' : attRec.status === 'late' ? '⏰ LATE' : '✕ ABSENT'}
                  </span>
                )}
              </div>

              {!profile ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-mute">Sign in to check in and earn attendance rewards.</span>
                  <button
                    type="button"
                    onClick={() => openAccount(null)}
                    className="btn bg-sun text-ink !px-2.5 !py-0.5 text-[10px] shrink-0"
                  >
                    Sign in
                  </button>
                </div>
              ) : attRec?.status === 'present' ? (
                <p className="text-[11px] font-bold text-[#15803D]">
                  ✓ You are marked Present! {attRec.rewarded ? `+${attRec.pts || attPts} PTS credited.` : ''}
                </p>
              ) : slot.checkInCode ? (
                <form onSubmit={handleCheckIn} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                  <input
                    type="text"
                    maxLength={12}
                    value={checkCode}
                    onChange={(e) => { setCheckCode(e.target.value.toUpperCase()); setCheckMsg(null); }}
                    placeholder="Enter organizer check-in code…"
                    className="input !shadow-none !font-mono uppercase flex-1 !py-1 !px-2 text-[11px] bg-[#fbf8f1] min-w-0"
                  />
                  <button
                    type="submit"
                    disabled={checkBusy || !checkCode.trim()}
                    className="btn bg-neon text-ink !px-2.5 !py-1 text-[10.5px] shrink-0 disabled:opacity-50"
                  >
                    {checkBusy ? 'Checking…' : `✓ Check in (+${attPts} PTS)`}
                  </button>
                </form>
              ) : (
                <p className="font-mono text-[10.5px] text-mute">
                  Organizers mark attendance live on the Roll Call during this activity (+{attPts} PTS).
                </p>
              )}

              {checkMsg && (
                <p className={`font-mono text-[10.5px] font-bold ${checkMsg.kind === 'ok' ? 'text-[#15803D]' : 'text-hot'}`}>
                  {checkMsg.text}
                </p>
              )}
            </div>
          )}

          {chal && (
            <div className="bg-[#F4FCE3] border-2 border-ink rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-extrabold uppercase text-[#15803D]">
                  ★ Bonus Activity Challenge: {chal.title}
                </span>
                <span className="tag bg-sun !text-[9px] !py-0">+{chalPts} PTS</span>
              </div>
              {chal.prompt && (
                <p className="text-[11px] font-medium text-ink leading-snug">{chal.prompt}</p>
              )}

              {!profile ? (
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] text-mute">Sign in to complete this bonus challenge.</span>
                  <button
                    type="button"
                    onClick={() => openAccount(null)}
                    className="btn bg-sun text-ink !px-2.5 !py-0.5 text-[10px] shrink-0"
                  >
                    Sign in
                  </button>
                </div>
              ) : chalSub?.status === 'approved' ? (
                <p className="text-[11px] font-bold text-[#15803D]">
                  ✓ Completed! +{chalSub.points || chalPts} PTS added to your score.
                </p>
              ) : chalSub?.status === 'pending' ? (
                <div className="bg-white/90 border border-ink/30 rounded-lg px-2.5 py-1.5 text-[11px] font-mono">
                  ⏳ Sent for organizer review{chalSub.proofValue ? `: ${chalSub.proofValue}` : '.'}
                </div>
              ) : (
                <>
                  {chalSub?.status === 'rejected' && (
                    <p className="font-mono text-[10.5px] font-bold text-hot">
                      ✕ Organizers asked for an update — re-submit below.
                    </p>
                  )}

                  {chal.proofType === 'confirm' ? (
                    <button
                      type="button"
                      disabled={chalBusy}
                      onClick={() => handleSubmitChallenge()}
                      className="btn bg-neon text-ink !px-3 !py-1 text-[11px] self-start disabled:opacity-50"
                    >
                      {chalBusy ? 'Sending…' : `✓ I completed this (+${chalPts} PTS)`}
                    </button>
                  ) : (
                    <form onSubmit={handleSubmitChallenge} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                      <input
                        type={chal.proofType === 'link' ? 'url' : 'text'}
                        maxLength={280}
                        value={chalInput}
                        onChange={(e) => { setChalInput(e.target.value); setChalMsg(null); }}
                        placeholder={chal.proofType === 'link' ? 'https://drive.google.com/… or link' : 'Write your short answer…'}
                        className="input !shadow-none flex-1 !py-1 !px-2 text-[11px] bg-white min-w-0"
                      />
                      <button
                        type="submit"
                        disabled={chalBusy}
                        className="btn bg-neon text-ink !px-2.5 !py-1 text-[10.5px] shrink-0 disabled:opacity-50"
                      >
                        {chalBusy ? 'Sending…' : 'Send bonus →'}
                      </button>
                    </form>
                  )}
                </>
              )}

              {chalMsg && (
                <p className={`font-mono text-[10.5px] font-bold ${chalMsg.kind === 'ok' ? 'text-[#15803D]' : 'text-hot'}`}>
                  {chalMsg.text}
                </p>
              )}
            </div>
          )}

          {slot.culturalNight && (
            <CulturalNightSection
              dayId={dayId}
              slot={slot}
              groups={groups}
              profile={profile}
              isAdmin={isAdmin}
              openAccount={openAccount}
              createCulturalGroup={createCulturalGroup}
              joinCulturalGroup={joinCulturalGroup}
              leaveCulturalGroup={leaveCulturalGroup}
              removeCulturalGroup={removeCulturalGroup}
              setError={setError}
            />
          )}
        </div>
      )}
    </div>
  );
}

export default function SchedulePage() {
  const {
    schedule,
    scheduleAttendance,
    submissions,
    profile,
    isAdmin,
    openAccount,
    createCulturalGroup,
    joinCulturalGroup,
    leaveCulturalGroup,
    removeCulturalGroup,
    selfCheckInSlot,
    submitActivityChallenge,
    setError,
  } = useApp();

  const days = useMemo(() => (Array.isArray(schedule?.days) ? schedule.days : []), [schedule]);

  const initialDayId = useMemo(() => {
    const featured = days.find((d) => d.isFeatured);
    return featured?.id || days[0]?.id || null;
  }, [days]);

  const [selectedDayId, setSelectedDayId] = useState(initialDayId);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [viewMode, setViewMode] = useState('window'); // 'window' | 'deck'
  const [slideDir, setSlideDir] = useState('right');
  const [expandedSlots, setExpandedSlots] = useState(() => new Set());
  const touchStartXRef = useRef(null);
  const railRef = useRef(null);

  useEffect(() => {
    if (!days.length) return;
    if (!days.some((d) => d.id === selectedDayId)) {
      const featured = days.find((d) => d.isFeatured);
      setSelectedDayId(featured?.id || days[0].id);
    }
  }, [days, selectedDayId]);

  const activeIdx = Math.max(0, days.findIndex((d) => d.id === selectedDayId));
  const activeDay = days[activeIdx] || null;
  const prevDay = activeIdx > 0 ? days[activeIdx - 1] : null;
  const nextDay = activeIdx < days.length - 1 ? days[activeIdx + 1] : null;

  const selectDayAt = (idx) => {
    if (idx < 0 || idx >= days.length) return;
    setSlideDir(idx >= activeIdx ? 'right' : 'left');
    setSelectedDayId(days[idx].id);
  };

  useEffect(() => {
    if (viewMode !== 'window') return undefined;
    const onKey = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'ArrowLeft' && activeIdx > 0) selectDayAt(activeIdx - 1);
      if (e.key === 'ArrowRight' && activeIdx < days.length - 1) selectDayAt(activeIdx + 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode, activeIdx, days.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSlot = (slotKey, defaultOpen = false) => {
    setExpandedSlots((prev) => {
      const next = new Set(prev);
      const currentlyOpen = prev.has(slotKey) ? true : defaultOpen;
      if (next.has(slotKey)) {
        next.delete(slotKey);
      } else if (currentlyOpen && !prev.has(slotKey)) {
        // Track explicit toggle cleanly
        next.add(slotKey);
      } else {
        next.add(slotKey);
      }
      return next;
    });
  };

  const isSlotOpen = (slot) => {
    const key = `${activeDay?.id || 'day'}:${slot.id}`;
    if (expandedSlots.has(key)) return !slot.culturalNight;
    return Boolean(slot.culturalNight);
  };

  const handleTouchStart = (e) => {
    touchStartXRef.current = e.touches?.[0]?.clientX ?? null;
  };
  const handleTouchEnd = (e) => {
    const startX = touchStartXRef.current;
    touchStartXRef.current = null;
    if (startX === null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    if (typeof endX !== 'number') return;
    const dx = endX - startX;
    if (Math.abs(dx) < 55) return;
    if (dx < 0 && nextDay) selectDayAt(activeIdx + 1);
    if (dx > 0 && prevDay) selectDayAt(activeIdx - 1);
  };

  const filteredSlots = (day) => {
    const slots = Array.isArray(day?.slots) ? day.slots : [];
    if (categoryFilter === 'all') return slots;
    return slots.filter((s) => s.category === categoryFilter);
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-5 lg:px-6 py-4 sm:py-6 flex flex-col gap-3.5">
      <Header back />

      {/* Top Banner */}
      <section className="box shadow-b6 overflow-hidden bg-white">
        <div className="bg-sun border-b-[3px] border-ink px-3.5 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={V2_STICKERS.mouseCalendar}
              alt=""
              className="w-10 h-10 sm:w-11 sm:h-11 object-contain shrink-0"
              draggable={false}
            />
            <div className="min-w-0">
              <h1 className="text-lg sm:text-2xl font-extrabold uppercase leading-none text-ink">
                {schedule?.programTitle || 'Schedule & Timeline'}
              </h1>
              <p className="font-mono text-[11px] text-ink/80 mt-1">
                {schedule?.subtitle || 'Interactive multi-day program'} · {days.length} {days.length === 1 ? 'day' : 'days'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex border-2 border-ink rounded-xl bg-white p-0.5 shadow-b2">
              <button
                type="button"
                onClick={() => setViewMode('window')}
                className={`px-2 py-0.5 rounded-lg font-mono text-[10px] font-extrabold uppercase cursor-pointer transition ${
                  viewMode === 'window' ? 'bg-ink text-sun' : 'text-ink hover:bg-paper'
                }`}
              >
                Moving Window
              </button>
              <button
                type="button"
                onClick={() => setViewMode('deck')}
                className={`px-2 py-0.5 rounded-lg font-mono text-[10px] font-extrabold uppercase cursor-pointer transition ${
                  viewMode === 'deck' ? 'bg-ink text-sun' : 'text-ink hover:bg-paper'
                }`}
              >
                All Days Deck
              </button>
            </div>

            {isAdmin && (
              <Link
                to="/admin?w=schedule"
                className="btn bg-ink text-sun !px-2.5 !py-1 text-[11px] whitespace-nowrap"
              >
                Edit schedule →
              </Link>
            )}
          </div>
        </div>

        {/* Category Filter Legend */}
        <div className="px-3.5 sm:px-5 py-2.5 bg-paper flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`border-2 border-ink rounded-lg px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer transition ${
              categoryFilter === 'all' ? 'bg-ink text-white shadow-b2' : 'bg-white text-ink hover:bg-sun/35'
            }`}
          >
            All blocks
          </button>
          {Object.values(SCHEDULE_CATEGORIES).map((cat) => {
            const active = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(active ? 'all' : cat.id)}
                className={`border-2 border-ink rounded-lg px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer transition inline-flex items-center gap-1 ${
                  active ? `${cat.chip} shadow-b2 ring-2 ring-ink` : `${cat.bg} text-ink opacity-90 hover:opacity-100`
                }`}
              >
                <img
                  src={resolveScheduleSticker(cat.stickerKey, cat.id)}
                  alt=""
                  className="w-3.5 h-3.5 object-contain shrink-0"
                  draggable={false}
                />
                <span className="whitespace-nowrap">{cat.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Horizontal Sliding Day Selector Strip */}
      {days.length > 0 && viewMode === 'window' && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => selectDayAt(activeIdx - 1)}
            disabled={!prevDay}
            aria-label="Previous day"
            className="btn bg-white text-ink !px-2 !py-1.5 text-xs shrink-0 disabled:opacity-35"
          >
            ◀
          </button>

          <div
            ref={railRef}
            className="flex-1 flex items-stretch gap-2 overflow-x-auto no-scrollbar py-0.5 px-0.5"
          >
            {days.map((d, idx) => {
              const isSelected = d.id === activeDay?.id;
              const dSticker = resolveScheduleSticker(d.stickerKey, 'session');
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => selectDayAt(idx)}
                  className={`min-w-[112px] sm:min-w-[132px] border-2 border-ink rounded-xl px-2.5 py-1.5 text-left transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#FFE200] shadow-b4 -translate-y-0.5 ring-2 ring-ink'
                      : 'bg-white hover:bg-sun/35 shadow-b2'
                  }`}
                >
                  <img src={dSticker} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 font-mono text-[9px] font-extrabold uppercase text-ink/75">
                      <span>{d.dayLabel}</span>
                      <span>·</span>
                      <span className="tabular-nums">{d.dateLabel}</span>
                    </div>
                    <div className="font-extrabold text-[11px] uppercase truncate text-ink">
                      {d.title}
                    </div>
                    {d.isFeatured && (
                      <div className="font-mono text-[8.5px] font-extrabold uppercase text-cobalt">
                        Active now
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => selectDayAt(activeIdx + 1)}
            disabled={!nextDay}
            aria-label="Next day"
            className="btn bg-white text-ink !px-2 !py-1.5 text-xs shrink-0 disabled:opacity-35"
          >
            ▶
          </button>
        </div>
      )}

      {/* VIEW MODE 1: Interactive Single Moving Day Window */}
      {viewMode === 'window' && activeDay && (
        <section
          key={activeDay.id}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          className={`box shadow-b6 overflow-hidden bg-white ${
            slideDir === 'right' ? 'schedule-slide-right' : 'schedule-slide-left'
          }`}
        >
          {/* Day Window Title Bar */}
          <div className="bg-[#FFE200] border-b-[3px] border-ink px-3.5 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg border-2 border-ink bg-white flex items-center justify-center shrink-0 shadow-b2">
                <img
                  src={resolveScheduleSticker(activeDay.stickerKey, 'session')}
                  alt=""
                  className="w-7 h-7 object-contain"
                  draggable={false}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-extrabold uppercase text-ink/80">
                  <span>{activeDay.dayLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activeDay.dateLabel}</span>
                  {activeDay.isFeatured && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="bg-neon border border-ink rounded px-1.5 py-0 text-ink text-[9px]">TODAY</span>
                    </>
                  )}
                </div>
                <h2 className="text-base sm:text-xl font-extrabold uppercase leading-tight text-ink">
                  {activeDay.title}
                </h2>
                {activeDay.subtitle && (
                  <p className="text-[11px] font-medium text-ink/80 mt-0.5">{activeDay.subtitle}</p>
                )}
              </div>
            </div>

            {/* Day Window Mover Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!prevDay}
                onClick={() => selectDayAt(activeIdx - 1)}
                className="btn bg-white text-ink !px-2.5 !py-1 text-[11px] disabled:opacity-40 whitespace-nowrap"
              >
                ◀ {prevDay ? prevDay.dateLabel : 'Start'}
              </button>
              <button
                type="button"
                disabled={!nextDay}
                onClick={() => selectDayAt(activeIdx + 1)}
                className="btn bg-ink text-sun !px-2.5 !py-1 text-[11px] disabled:opacity-40 whitespace-nowrap"
              >
                {nextDay ? nextDay.dateLabel : 'End'} ▶
              </button>
            </div>
          </div>

          {/* Hourly Activity Feed */}
          <div className="p-2.5 sm:p-4 bg-[#fbf8f1] flex flex-col gap-2">
            {filteredSlots(activeDay).length > 0 ? (
              filteredSlots(activeDay).map((slot) => {
                const slotKey = `${activeDay.id}:${slot.id}`;
                return (
                  <SlotCard
                    key={slot.id}
                    dayId={activeDay.id}
                    dayLabel={activeDay.dayLabel}
                    slot={slot}
                    expanded={isSlotOpen(slot)}
                    onToggle={() => toggleSlot(slotKey, Boolean(slot.culturalNight))}
                    profile={profile}
                    isAdmin={isAdmin}
                    openAccount={openAccount}
                    createCulturalGroup={createCulturalGroup}
                    joinCulturalGroup={joinCulturalGroup}
                    leaveCulturalGroup={leaveCulturalGroup}
                    removeCulturalGroup={removeCulturalGroup}
                    scheduleAttendance={scheduleAttendance}
                    submissions={submissions}
                    selfCheckInSlot={selfCheckInSlot}
                    submitActivityChallenge={submitActivityChallenge}
                    setError={setError}
                  />
                );
              })
            ) : (
              <div className="border-2 border-dashed border-ink/30 rounded-xl bg-white p-4 text-center font-mono text-[11px] text-mute">
                No activities match this filter on {activeDay.dayLabel} ({activeDay.dateLabel}).
              </div>
            )}
          </div>

          {/* Window Footer */}
          <div className="border-t-[3px] border-ink bg-white px-3.5 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-mute">
            <span>
              Tip: tap any card for notes or Cultural Night signup · swipe or use ◀ ▶ to move between days
            </span>
            <span className="tabular-nums font-bold text-ink">
              Day {activeIdx + 1} of {days.length}
            </span>
          </div>
        </section>
      )}

      {/* VIEW MODE 2: All Days Sliding Deck */}
      {viewMode === 'deck' && days.length > 0 && (
        <div className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-3">
          {days.map((d, idx) => {
            const slots = filteredSlots(d);
            return (
              <section
                key={d.id}
                className="snap-start shrink-0 w-[80vw] sm:w-[300px] box shadow-b6 overflow-hidden bg-white flex flex-col"
              >
                <div className="bg-[#FFE200] border-b-[3px] border-ink px-3 py-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={resolveScheduleSticker(d.stickerKey, 'session')}
                      alt=""
                      className="w-6 h-6 object-contain shrink-0"
                      draggable={false}
                    />
                    <div className="min-w-0">
                      <div className="font-mono text-[9px] font-extrabold uppercase text-ink/75 tabular-nums">
                        {d.dayLabel} · {d.dateLabel}
                      </div>
                      <h2 className="font-extrabold text-xs uppercase truncate text-ink">
                        {d.title}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      selectDayAt(idx);
                      setViewMode('window');
                    }}
                    className="tag bg-ink text-sun cursor-pointer shrink-0 !text-[9px] !py-0.5 !px-1.5"
                  >
                    Open →
                  </button>
                </div>

                <div className="p-2 bg-[#fbf8f1] flex-1 flex flex-col gap-1.5 max-h-[60vh] overflow-y-auto">
                  {slots.length > 0 ? slots.map((s) => {
                    const cat = SCHEDULE_CATEGORIES[s.category] || SCHEDULE_CATEGORIES.session;
                    const groups = Array.isArray(s.culturalGroups) ? s.culturalGroups : [];
                    return (
                      <div key={s.id} className={`border-2 border-ink rounded-lg p-2 ${cat.bg}`}>
                        <div className="flex items-center justify-between gap-1.5 font-mono text-[9px] font-extrabold text-ink/80">
                          <span className="bg-white border border-ink rounded px-1 py-0 tabular-nums text-ink">
                            {s.time}
                          </span>
                          <span className="flex items-center gap-1">
                            {s.attendanceEnabled && <span title="Attendance enabled">📋</span>}
                            {s.challenge?.enabled && <span className="text-[#15803D]" title="Bonus challenge">★ +{s.challenge.points || 10}</span>}
                            {s.culturalNight && (
                              <span className="text-cobalt">
                                {groups.length} team{groups.length === 1 ? '' : 's'}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="font-extrabold text-[11px] mt-1 leading-snug text-ink">
                          {s.title}
                        </div>
                        {s.notes && (
                          <div className="text-[10px] text-ink/80 mt-0.5 line-clamp-2">
                            {s.notes}
                          </div>
                        )}
                      </div>
                    );
                  }) : (
                    <div className="p-3 text-center font-mono text-[11px] text-mute">
                      No matching slots.
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
