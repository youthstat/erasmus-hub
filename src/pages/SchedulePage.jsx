import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import {
  resolveScheduleSticker,
  resolveSlotCategory,
  scheduleSlotKey,
} from '../firebase/schedule.js';
import { normalizeUrl } from '../utils/mission.js';
import { SCHEDULE_STICKERS } from '../assets/schedule_stickers/index.js';
import {
  computeProjectDateRangeLabel,
  pickActiveScheduleDay,
} from '../utils/scheduleNow.js';

function CulturalNightSection({ dayId, slot, groups, profile, isAdmin, openAccount, createCulturalGroup, removeCulturalGroup, setError }) {
  const [countryName, setCountryName] = useState('');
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
        groupName: countryName,
        user: profile,
      });
      setCountryName('');
    } catch (err) {
      setError(err?.message || 'Could not add country.');
    } finally {
      setCreating(false);
    }
  };

  const handleRemove = async (groupId) => {
    setBusyGroupId(groupId);
    try {
      await removeCulturalGroup({ dayId, slotId: slot.id, groupId });
    } catch (err) {
      setError(err?.message || 'Could not remove country.');
    } finally {
      setBusyGroupId(null);
    }
  };

  return (
    <div
      className="mt-1.5 border-2 border-ink dark:border-line rounded-lg bg-paper dark:bg-[#232732] text-ink dark:text-fg p-2.5 flex flex-col gap-2"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <img src={SCHEDULE_STICKERS.theatre} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-extrabold uppercase text-ink dark:text-fg">
              Cultural Night · Countries
            </div>
            <div className="text-[10px] text-mute">
              Here you can write which country will present on this evening.
            </div>
          </div>
        </div>
        {!profile && (
          <button
            type="button"
            onClick={() => openAccount(null)}
            className="btn bg-sun text-ink !px-2 !py-0.5 text-[10px] shrink-0"
          >
            Sign in to add
          </button>
        )}
      </div>

      {groups.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {groups.map((g) => {
            const canRemove = isAdmin || (profile && g.createdBy === profile.id);
            const isBusy = busyGroupId === g.id;
            return (
              <div
                key={g.id}
                className="border-2 border-ink rounded-lg px-2.5 py-1.5 bg-paper inline-flex items-center gap-2"
              >
                <span className="font-extrabold text-[11px] sm:text-xs uppercase leading-tight break-words">
                  {g.name}
                </span>
                {canRemove && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleRemove(g.id)}
                    title="Remove country"
                    aria-label={`Remove ${g.name}`}
                    className="tag bg-white dark:bg-[#232732] text-hot hover:bg-hot hover:text-white cursor-pointer !text-[9px] !py-0 !px-1.5 disabled:opacity-50"
                  >
                    ✕
                  </button>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="border-2 border-dashed border-ink/35 dark:border-line/35 rounded-lg px-2.5 py-1.5 text-[11px] text-mute font-mono">
          No countries added yet — write which country will present below!
        </div>
      )}

      {profile && (
        <form onSubmit={handleCreate} className="flex flex-wrap sm:flex-nowrap items-center gap-1.5 pt-0.5">
          <input
            type="text"
            maxLength={60}
            value={countryName}
            onChange={(e) => setCountryName(e.target.value)}
            placeholder="Write country name (e.g. Ukraine, Spain)…"
            className="input !shadow-none flex-1 !py-1 !px-2.5 text-[11px] bg-[#fbf8f1] dark:bg-[#14171F] min-w-0"
          />
          <button
            type="submit"
            disabled={creating || countryName.trim().length < 2}
            className="btn bg-sun text-ink !px-2.5 !py-1 text-[11px] shrink-0 disabled:opacity-50"
          >
            {creating ? 'Adding…' : '+ Add country'}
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
  compact = false,
  profile,
  isAdmin,
  openAccount,
  createCulturalGroup,
  removeCulturalGroup,
  scheduleAttendance,
  submissions,
  selfCheckInSlot,
  submitActivityChallenge,
  setError,
}) {
  const cat = resolveSlotCategory(slot);
  const stickerSrc = resolveScheduleSticker(slot.stickerKey, cat.id);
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
      const res = await submitActivityChallenge({
        dayId,
        dayLabel,
        slot,
        proofType: pType,
        proofValue: value,
      });
      if (!res) throw new Error('Could not submit challenge.');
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
      className={`border-2 ${cat.border || 'border-ink dark:border-line'} rounded-xl ${compact ? 'py-1 px-1.5' : 'py-1 px-2 sm:py-1.5 sm:px-2.5'} transition-all ${cat.bg} ${cat.text || 'text-ink dark:text-fg'} ${
        isInteractive ? 'cursor-pointer hover:-translate-y-0.5 shadow-b2 hover:shadow-b4' : 'shadow-b2'
      }`}
    >
      {compact ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <div className="w-7 h-7 sm:w-8 sm:h-8 p-0.5 rounded-lg border-[1.5px] border-ink dark:border-line bg-paper flex items-center justify-center shrink-0 shadow-[1px_1px_0_#111]">
                <img src={stickerSrc} alt="" className="w-full h-full object-contain" draggable={false} />
              </div>

              <div className="min-w-0 flex-1">
                <h3 className={`font-sans font-extrabold text-[11.5px] leading-snug tracking-[-0.01em] ${cat.text || 'text-ink dark:text-fg'} break-words`}>
                  {slot.title}
                </h3>

                {(slot.optional || slot.location) && (
                  <div className={`flex flex-wrap items-center gap-x-1 font-sans text-[9.5px] font-semibold ${cat.sub || 'text-mute'} mt-0.5`}>
                    {slot.optional && (
                      <span className={`italic font-bold ${cat.optional || 'text-hot'}`}>*not mandatory</span>
                    )}
                    {slot.optional && slot.location && <span aria-hidden="true">·</span>}
                    {slot.location && <span>{slot.location}</span>}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0 self-center">
              <span className={`font-mono border-[1.5px] border-ink rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums shadow-[1px_1px_0_#111] whitespace-nowrap ${cat.badge || 'bg-paper text-ink'}`}>
                {slot.time || 'TBA'}
              </span>
              {slot.culturalNight && (
                <span
                  aria-hidden="true"
                  className="w-5 h-5 text-[10px] rounded-md border-[1.5px] border-ink dark:border-line bg-paper text-ink dark:text-fg flex items-center justify-center font-mono font-black shrink-0"
                >
                  {expanded ? '−' : '+'}
                </span>
              )}
            </div>
          </div>

          {(slot.culturalNight || hasAttendance || chal || (hasNotes && !expanded)) && (
            <div className="flex flex-wrap items-center gap-1">
              {hasAttendance && (
                attRec?.status === 'present' ? (
                  <span className="tag bg-neon text-ink !text-[8.5px] !py-0 !px-1">✓ PRESENT</span>
                ) : attRec?.status === 'late' ? (
                  <span className="tag bg-sun text-ink !text-[8.5px] !py-0 !px-1">⏰ LATE</span>
                ) : attRec?.status === 'absent' ? (
                  <span className="tag bg-hot text-white !text-[8.5px] !py-0 !px-1">✕ ABSENT</span>
                ) : (
                  <span className="tag bg-white text-ink !text-[8.5px] !py-0 !px-1">
                    📋 CHECK-IN +{attPts} PTS
                  </span>
                )
              )}
              {chal && (
                chalSub?.status === 'approved' ? (
                  <span className="tag bg-neon text-ink !text-[8.5px] !py-0 !px-1">✓ BONUS +{chalPts} PTS</span>
                ) : chalSub?.status === 'pending' ? (
                  <span className="tag bg-sun text-ink !text-[8.5px] !py-0 !px-1">⏳ BONUS IN REVIEW</span>
                ) : (
                  <span className="tag bg-[#E7FCFD] text-ink !text-[8.5px] !py-0 !px-1">★ BONUS +{chalPts} PTS</span>
                )
              )}
              {slot.culturalNight && (
                <span className={`font-sans text-[10px] font-semibold ${cat.sub || 'text-mute'}`}>
                  {groups.length > 0
                    ? `${groups.length} ${groups.length === 1 ? 'country' : 'countries'}: ${groups.map((g) => g.name).join(', ')}`
                    : 'Tap to add presenting country'}
                </span>
              )}
              {hasNotes && !expanded && (
                <span className={`font-sans text-[10px] font-bold ${cat.hint || 'text-cobalt'}`}>
                  Note · tap to read
                </span>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 sm:w-10 sm:h-10 p-0.5 rounded-lg border-[1.5px] border-ink dark:border-line bg-paper flex items-center justify-center shrink-0 shadow-[1px_1px_0_#111]">
              <img src={stickerSrc} alt="" className="w-full h-full object-contain" draggable={false} />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className={`font-sans font-extrabold text-[13px] sm:text-[13.5px] leading-snug tracking-[-0.01em] ${cat.text || 'text-ink dark:text-fg'} break-words`}>
                {slot.title}
              </h3>

              {(slot.optional || slot.location) && (
                <div className={`flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-sans text-[10px] font-semibold ${cat.sub || 'text-mute'} mt-0.5`}>
                  {slot.optional && (
                    <span className={`italic font-bold ${cat.optional || 'text-hot'}`}>*not mandatory</span>
                  )}
                  {slot.optional && slot.location && <span aria-hidden="true">·</span>}
                  {slot.location && <span>{slot.location}</span>}
                </div>
              )}

              {(slot.culturalNight || hasAttendance || chal || (hasNotes && !expanded)) && (
                <div className="flex flex-wrap items-center gap-1 mt-1">
                  {hasAttendance && (
                    attRec?.status === 'present' ? (
                      <span className="tag bg-neon text-ink !text-[8.5px] !py-0 !px-1">✓ PRESENT</span>
                    ) : attRec?.status === 'late' ? (
                      <span className="tag bg-sun text-ink !text-[8.5px] !py-0 !px-1">⏰ LATE</span>
                    ) : attRec?.status === 'absent' ? (
                      <span className="tag bg-hot text-white !text-[8.5px] !py-0 !px-1">✕ ABSENT</span>
                    ) : (
                      <span className="tag bg-white text-ink !text-[8.5px] !py-0 !px-1">
                        📋 CHECK-IN +{attPts} PTS
                      </span>
                    )
                  )}

                  {chal && (
                    chalSub?.status === 'approved' ? (
                      <span className="tag bg-neon text-ink !text-[8.5px] !py-0 !px-1">
                        ✓ BONUS +{chalPts} PTS
                      </span>
                    ) : chalSub?.status === 'pending' ? (
                      <span className="tag bg-sun text-ink !text-[8.5px] !py-0 !px-1">⏳ BONUS IN REVIEW</span>
                    ) : (
                      <span className="tag bg-[#E7FCFD] text-ink !text-[8.5px] !py-0 !px-1">
                        ★ BONUS +{chalPts} PTS
                      </span>
                    )
                  )}

                  {slot.culturalNight && (
                    <span className={`font-sans text-[10px] font-semibold ${cat.sub || 'text-mute'}`}>
                      {groups.length > 0
                        ? `${groups.length} ${groups.length === 1 ? 'country' : 'countries'}: ${groups.map((g) => g.name).join(', ')}`
                        : 'Tap to add presenting country'}
                    </span>
                  )}
                  {hasNotes && !expanded && (
                    <span className={`font-sans text-[10px] font-bold ${cat.hint || 'text-cobalt'}`}>
                      Organizer note · tap to read
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 self-center">
            <span className={`font-mono border-2 border-ink rounded-lg px-2.5 py-0.5 sm:px-3 sm:py-1 text-xs sm:text-[13px] font-extrabold tabular-nums shadow-[1.5px_1.5px_0_#111] whitespace-nowrap ${cat.badge || 'bg-paper text-ink'}`}>
              {slot.time || 'TBA'}
            </span>
            {slot.culturalNight && (
              <span
                aria-hidden="true"
                className="w-6 h-6 text-[11px] rounded-md border-[1.5px] border-ink dark:border-line bg-paper text-ink dark:text-fg flex items-center justify-center font-mono font-black shrink-0"
              >
                {expanded ? '−' : '+'}
              </span>
            )}
          </div>
        </div>
      )}

      {expanded && (
        <div
          className={`mt-2 pt-2 border-t-2 ${cat.divider || 'border-ink/15 dark:border-line/40'} flex flex-col gap-1.5 text-ink dark:text-fg`}
          onClick={(e) => e.stopPropagation()}
        >
          {hasNotes && (
            <div className="bg-paper text-ink dark:text-fg border-2 border-ink dark:border-line rounded-lg px-2.5 py-1.5 font-sans text-[11px] leading-snug font-medium whitespace-pre-line">
              <div className="font-mono text-[9px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF] mb-0.5">
                Organizer Note
              </div>
              {slot.notes}
            </div>
          )}

          {hasAttendance && (
            <div className="bg-paper text-ink dark:text-fg border-2 border-ink dark:border-line rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                  📋 Session Attendance (+{attPts} PTS)
                </span>
                {attRec?.status && (
                  <span className={`tag !text-[9px] !py-0 ${attRec.status === 'present' ? 'bg-neon text-ink' : attRec.status === 'late' ? 'bg-sun text-ink' : 'bg-hot text-white'}`}>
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
                    className="input !shadow-none !font-mono uppercase flex-1 !py-1 !px-2 text-[11px] bg-[#fbf8f1] dark:bg-[#14171F] text-ink dark:text-fg min-w-0"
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
            <div className="bg-paper dark:bg-[#232732] text-ink dark:text-fg border-2 border-ink dark:border-line rounded-lg p-2.5 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-extrabold uppercase text-[#15803D] dark:text-[#4ADE80]">
                  ★ Bonus Activity Challenge: {chal.title}
                </span>
                <span className="tag bg-sun text-ink !text-[9px] !py-0">+{chalPts} PTS</span>
              </div>
              {chal.prompt && (
                <p className="text-[11px] font-medium text-ink dark:text-fg leading-snug">{chal.prompt}</p>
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
                <p className="text-[11px] font-bold text-[#15803D] dark:text-[#4ADE80]">
                  ✓ Completed! +{chalSub.points || chalPts} PTS added to your score.
                </p>
              ) : chalSub?.status === 'pending' ? (
                <div className="bg-white dark:bg-[#1B1E26] text-ink dark:text-fg border border-ink/30 dark:border-line rounded-lg px-2.5 py-1.5 text-[11px] font-mono">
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
                        className="input !shadow-none flex-1 !py-1 !px-2 text-[11px] bg-white dark:bg-[#14171F] text-ink dark:text-fg min-w-0"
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
    removeCulturalGroup,
    selfCheckInSlot,
    submitActivityChallenge,
    setError,
  } = useApp();

  const days = useMemo(() => (Array.isArray(schedule?.days) ? schedule.days : []), [schedule]);
  const liveTodayDay = useMemo(() => pickActiveScheduleDay(schedule), [schedule]);
  const projectDateRange = useMemo(() => computeProjectDateRangeLabel(schedule), [schedule]);

  const initialDayId = liveTodayDay?.id || days[0]?.id || null;

  const [selectedDayId, setSelectedDayId] = useState(initialDayId);
  const [viewMode, setViewMode] = useState('window'); // 'window' | 'deck'
  const [slideDir, setSlideDir] = useState('right');
  const [expandedSlots, setExpandedSlots] = useState(() => new Set());
  const touchStartXRef = useRef(null);
  const railRef = useRef(null);
  const hasManualSelectRef = useRef(false);

  useEffect(() => {
    if (!days.length) return;
    if (!days.some((d) => d.id === selectedDayId)) {
      setSelectedDayId(liveTodayDay?.id || days[0].id);
      return;
    }
    if (!hasManualSelectRef.current && liveTodayDay?.id && selectedDayId !== liveTodayDay.id) {
      setSelectedDayId(liveTodayDay.id);
    }
  }, [days, selectedDayId, liveTodayDay]);

  const activeIdx = Math.max(0, days.findIndex((d) => d.id === selectedDayId));
  const activeDay = days[activeIdx] || null;
  const prevDay = activeIdx > 0 ? days[activeIdx - 1] : null;
  const nextDay = activeIdx < days.length - 1 ? days[activeIdx + 1] : null;

  const selectDayAt = (idx) => {
    if (idx < 0 || idx >= days.length) return;
    hasManualSelectRef.current = true;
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

  const [expandedDeckSlots, setExpandedDeckSlots] = useState(() => new Set());
  const toggleSlot = (slotKey) => {
    setExpandedSlots((prev) => {
      const next = new Set(prev);
      if (next.has(slotKey)) next.delete(slotKey);
      else next.add(slotKey);
      return next;
    });
  };

  const toggleDeckSlot = (slotKey) => {
    setExpandedDeckSlots((prev) => {
      const next = new Set(prev);
      if (next.has(slotKey)) next.delete(slotKey);
      else next.add(slotKey);
      return next;
    });
  };

  const isSlotOpen = (slot) => {
    const key = `${activeDay?.id || 'day'}:${slot.id}`;
    if (expandedSlots.has(key)) return !slot.culturalNight;
    return Boolean(slot.culturalNight);
  };

  const isDeckSlotOpen = (dayId, slot) => expandedDeckSlots.has(`${dayId}:${slot.id}`);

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

  const filteredSlots = (day) => (Array.isArray(day?.slots) ? day.slots : []);

  return (
    <div className={`${viewMode === 'deck' ? 'max-w-5xl' : 'max-w-3xl'} mx-auto px-3 sm:px-5 py-3 sm:py-4 flex flex-col gap-2.5`}>
      <Header back />

      {/* Top Banner */}
      <section className="box shadow-b6 overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-sun text-ink px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={SCHEDULE_STICKERS.calendarPalm}
              alt=""
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
              draggable={false}
            />
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-extrabold uppercase leading-none text-ink">
                {schedule?.programTitle || 'Schedule & Timeline'}
              </h1>
              <p className="font-mono text-[10px] text-ink/80 mt-0.5">
                {schedule?.subtitle || 'Interactive multi-day program'} · {days.length} {days.length === 1 ? 'day' : 'days'}
                {projectDateRange ? ` · ${projectDateRange}` : ''}
                {schedule?.projectLocation ? ` · 📍 ${schedule.projectLocation}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-0.5 shadow-b2">
              <button
                type="button"
                onClick={() => setViewMode('window')}
                className={`px-2 py-0.5 rounded-lg font-mono text-[10px] font-extrabold uppercase cursor-pointer transition ${
                  viewMode === 'window' ? 'bg-ink dark:bg-sun text-sun dark:text-ink' : 'text-ink dark:text-fg hover:bg-paper'
                }`}
              >
                Moving Window
              </button>
              <button
                type="button"
                onClick={() => setViewMode('deck')}
                className={`px-2.5 py-0.5 rounded-lg font-mono text-[10px] font-extrabold uppercase cursor-pointer transition ${
                  viewMode === 'deck' ? 'bg-ink dark:bg-sun text-sun dark:text-ink' : 'text-ink dark:text-fg hover:bg-paper'
                }`}
              >
                All Days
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
      </section>

      {/* Horizontal Sliding Day Selector Strip */}
      {days.length > 0 && viewMode === 'window' && (
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => selectDayAt(activeIdx - 1)}
            disabled={!prevDay}
            aria-label="Previous day"
            className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2 !py-1.5 text-xs shrink-0 disabled:opacity-35"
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
                  className={`min-w-[96px] sm:min-w-[114px] border-2 border-ink rounded-xl px-2 py-1 text-left transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-[#2475FF] text-white shadow-b4 -translate-y-0.5 ring-2 ring-ink dark:ring-white/80'
                      : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg hover:bg-[#2475FF]/15 dark:hover:bg-[#232732] shadow-b2'
                  }`}
                >
                  <img src={dSticker} alt="" className="w-5 h-5 object-contain shrink-0 bg-white rounded border border-ink/20 p-0.5" draggable={false} />
                  <div className="min-w-0 flex-1">
                    <div className={`flex items-center gap-1 font-mono text-[8.5px] font-extrabold uppercase ${isSelected ? 'text-white/85' : 'text-ink/75 dark:text-mute'}`}>
                      <span>{d.dayLabel}</span>
                      <span>·</span>
                      <span className="tabular-nums">{d.dateLabel}</span>
                    </div>
                    <div className={`font-extrabold text-[10px] uppercase truncate ${isSelected ? 'text-white' : 'text-ink dark:text-fg'}`}>
                      {d.title}
                    </div>
                    {(d.id === liveTodayDay?.id || d.isFeatured) && (
                      <div className={`font-mono text-[8px] font-extrabold uppercase ${isSelected ? 'text-sun' : 'text-cobalt dark:text-[#7AA2FF]'}`}>
                        {d.isFeatured ? 'Active now' : 'Today'}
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
            className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2 !py-1 text-xs shrink-0 disabled:opacity-35"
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
          className={`box shadow-b6 overflow-hidden bg-white dark:bg-[#1B1E26] ${
            slideDir === 'right' ? 'schedule-slide-right' : 'schedule-slide-left'
          }`}
        >
          {/* Day Window Title Bar */}
          <div className="bg-[#FFE200] text-ink border-b-[3px] border-ink px-3 sm:px-4 py-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-10 h-10 rounded-xl border-2 border-ink bg-white flex items-center justify-center shrink-0 shadow-b2">
                <img
                  src={resolveScheduleSticker(activeDay.stickerKey, 'session')}
                  alt=""
                  className="w-7 h-7 object-contain"
                  draggable={false}
                />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] font-extrabold uppercase text-ink/80">
                  <span>{activeDay.dayLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{activeDay.dateLabel}</span>
                  {(activeDay.id === liveTodayDay?.id || activeDay.isFeatured) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="bg-neon border border-ink rounded px-1.5 py-0 text-ink text-[8.5px]">TODAY</span>
                    </>
                  )}
                </div>
                <h2 className="font-sans text-sm sm:text-base font-extrabold uppercase leading-tight tracking-tight text-ink">
                  {activeDay.title}
                </h2>
                {activeDay.subtitle && (
                  <p className="font-sans text-[11px] font-semibold text-ink/85 mt-0.5">{activeDay.subtitle}</p>
                )}
              </div>
            </div>
          </div>

          {/* Hourly Activity Feed */}
          <div className="p-2 sm:p-3 bg-[#fbf8f1] dark:bg-[#14171F] flex flex-col gap-1.5">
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
              <div className="border-2 border-dashed border-ink/30 dark:border-line/35 rounded-xl bg-white dark:bg-[#1B1E26] p-4 text-center font-mono text-[11px] text-mute">
                No activities scheduled on {activeDay.dayLabel} ({activeDay.dateLabel}) yet.
              </div>
            )}
          </div>

          {/* Window Footer */}
          <div className="border-t-[3px] border-ink dark:border-line bg-white dark:bg-[#1B1E26] px-3.5 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-mute">
            <span>
              Tip: tap any card for notes or Cultural Night signup · swipe or use ◀ ▶ to move between days
            </span>
            <span className="tabular-nums font-bold text-ink dark:text-fg">
              Day {activeIdx + 1} of {days.length}
            </span>
          </div>
        </section>
      )}

      {/* VIEW MODE 2: All Project Days Overview Grid */}
      {viewMode === 'deck' && days.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
          {days.map((d, idx) => {
            const slots = filteredSlots(d);
            const isToday = d.id === liveTodayDay?.id || d.isFeatured;
            return (
              <section
                key={d.id}
                className="box shadow-b6 overflow-hidden bg-white dark:bg-[#1B1E26] flex flex-col"
              >
                <div className="bg-[#FFE200] text-ink border-b-[3px] border-ink px-2.5 py-2 flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-lg border-2 border-ink bg-white flex items-center justify-center shrink-0 shadow-[1px_1px_0_#111]">
                      <img
                        src={resolveScheduleSticker(d.stickerKey, 'session')}
                        alt=""
                        className="w-6 h-6 object-contain"
                        draggable={false}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 font-mono text-[9.5px] font-extrabold uppercase text-ink/80 tabular-nums">
                        <span>{d.dayLabel} · {d.dateLabel}</span>
                        {isToday && (
                          <span className="bg-neon border border-ink rounded px-1 py-0 text-ink text-[8px]">
                            TODAY
                          </span>
                        )}
                      </div>
                      <h2 className="font-sans font-extrabold text-xs uppercase leading-tight tracking-tight text-ink mt-0.5">
                        {d.title}
                      </h2>
                      {d.subtitle && (
                        <p className="font-sans text-[10px] font-semibold text-ink/80 leading-snug mt-0.5">
                          {d.subtitle}
                        </p>
                      )}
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

                <div className="p-2 bg-[#fbf8f1] dark:bg-[#14171F] flex flex-col gap-1.5">
                  {slots.length > 0 ? slots.map((s) => {
                    const slotKey = `${d.id}:${s.id}`;
                    return (
                      <SlotCard
                        key={s.id}
                        compact
                        dayId={d.id}
                        dayLabel={d.dayLabel}
                        slot={s}
                        expanded={isDeckSlotOpen(d.id, s)}
                        onToggle={() => toggleDeckSlot(slotKey)}
                        profile={profile}
                        isAdmin={isAdmin}
                        openAccount={openAccount}
                        createCulturalGroup={createCulturalGroup}
                        removeCulturalGroup={removeCulturalGroup}
                        scheduleAttendance={scheduleAttendance}
                        submissions={submissions}
                        selfCheckInSlot={selfCheckInSlot}
                        submitActivityChallenge={submitActivityChallenge}
                        setError={setError}
                      />
                    );
                  }) : (
                    <div className="p-3 text-center font-sans text-xs text-mute">
                      No activities yet.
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
