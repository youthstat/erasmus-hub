import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { useOscar } from '../../hooks/useOscar.js';
import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';
import NotificationTemplateCard from '../notifications/NotificationTemplateCard.jsx';
import {
  NOTIFICATION_TYPES,
  NOTIFICATION_ROUTE_OPTIONS,
  OPTIONAL_NOTIFICATION_FIELDS,
  cleanTemplateFields,
  formatAnnouncementText,
} from '../../firebase/announcements.js';
import { getActiveProjectTimezone, getKyivParts } from '../../utils/kyivTime.js';

const fmtTime = (ts) => {
  const d = ts?.toDate?.();
  return d ? d.toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'just now';
};

const EMPTY_FIELDS = () => ({
  activity: '',
  eventDate: getKyivParts().dateKey,
  eventTime: '',
  place: '',
  bring: '',
  changeBefore: '',
  changeAfter: '',
  extraText: '',
});

export default function AnnouncementsAdminPanel({ onSent = null }) {
  const {
    users,
    reflectionConfig,
    allAnnouncements,
    notificationTemplates,
    sendTemplatedAnnouncement,
    publishScheduledNow,
    deleteAnnouncement,
    clearAllAnnouncementsHistory,
    saveNotificationTemplate,
    deleteNotificationTemplate,
  } = useApp();
  const { teams } = useOscar();

  const [templateType, setTemplateType] = useState('starting_soon');
  const [title, setTitle] = useState('Starting Soon');
  const [fields, setFields] = useState(EMPTY_FIELDS);
  const [extraFieldIds, setExtraFieldIds] = useState([]);

  const [targetType, setTargetType] = useState('all'); // 'all' | 'group' | 'users'
  const [selectedGroupKey, setSelectedGroupKey] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userSearch, setUserSearch] = useState('');

  const [deliveryMode, setDeliveryMode] = useState('now'); // 'now' | 'scheduled'
  const [scheduleDate, setScheduleDate] = useState(() => getKyivParts().dateKey);
  const [scheduleTime, setScheduleTime] = useState('18:00');
  const [targetRoute, setTargetRoute] = useState('');
  const [urgent, setUrgent] = useState(false);

  const [templateName, setTemplateName] = useState('');
  const [saveTplOpen, setSaveTplOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const typeDef = useMemo(
    () => NOTIFICATION_TYPES.find((t) => t.id === templateType) || NOTIFICATION_TYPES[0],
    [templateType],
  );

  const activeFieldSet = useMemo(
    () => new Set([...typeDef.defaultFields, ...extraFieldIds]),
    [typeDef, extraFieldIds],
  );

  // Build available recipient groups (Reflection teams + Countries + Oscar crews)
  const recipientGroups = useMemo(() => {
    const out = [];
    (reflectionConfig?.teams || []).forEach((t) => {
      if (Array.isArray(t.memberIds) && t.memberIds.length > 0) {
        out.push({ key: `refl:${t.id}`, label: `Reflection: ${t.name} (${t.memberIds.length})`, memberIds: t.memberIds });
      }
    });
    (teams || []).forEach((t) => {
      if (Array.isArray(t.memberIds) && t.memberIds.length > 0) {
        out.push({ key: `oscar:${t.id}`, label: `Oscar Crew: ${t.title} (${t.memberIds.length})`, memberIds: t.memberIds });
      }
    });
    const byCountry = new Map();
    users.forEach((u) => {
      const c = String(u.country || '').trim();
      if (!c) return;
      if (!byCountry.has(c)) byCountry.set(c, []);
      byCountry.get(c).push(u.id);
    });
    [...byCountry.entries()].sort((a, b) => a[0].localeCompare(b[0])).forEach(([country, memberIds]) => {
      out.push({ key: `country:${country}`, label: `Country: ${country} (${memberIds.length})`, memberIds });
    });
    return out;
  }, [reflectionConfig, teams, users]);

  const activeGroup = recipientGroups.find((g) => g.key === selectedGroupKey) || recipientGroups[0] || null;

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users
      .filter((u) => !u.isDemo)
      .filter((u) => !q || (u.name || '').toLowerCase().includes(q) || (u.country || '').toLowerCase().includes(q));
  }, [users, userSearch]);

  const selectType = (id) => {
    const next = NOTIFICATION_TYPES.find((t) => t.id === id) || NOTIFICATION_TYPES[0];
    setTemplateType(id);
    setTitle(next.defaultTitle);
    setErr('');
  };

  const setField = (k, val) => {
    setFields((prev) => ({ ...prev, [k]: val }));
    setErr('');
  };

  const addOptionalField = (fieldId) => {
    if (!extraFieldIds.includes(fieldId)) setExtraFieldIds((prev) => [...prev, fieldId]);
  };

  const removeOptionalField = (fieldId) => {
    setExtraFieldIds((prev) => prev.filter((x) => x !== fieldId));
    setField(fieldId, '');
  };

  const toggleUserTarget = (uid) => {
    setSelectedUserIds((prev) => (prev.includes(uid) ? prev.filter((x) => x !== uid) : [...prev, uid]));
    setErr('');
  };

  const applySavedTemplate = (tpl) => {
    setTemplateType(tpl.templateType || 'custom');
    setTitle(tpl.title || 'Notice');
    setFields({ ...EMPTY_FIELDS(), ...(tpl.fields || {}) });
    setExtraFieldIds(Array.isArray(tpl.extraFieldIds) ? tpl.extraFieldIds : []);
    setTargetRoute(tpl.targetRoute || '');
    setFlash(`Loaded template "${tpl.name}".`);
    setTimeout(() => setFlash(''), 2500);
  };

  const handleSaveTemplate = async () => {
    if (!templateName.trim()) return setErr('Enter a name to save this template.');
    try {
      await saveNotificationTemplate({
        name: templateName,
        templateType,
        title,
        fields,
        extraFieldIds,
        targetRoute,
      });
      setTemplateName('');
      setSaveTplOpen(false);
      setFlash('Template saved for quick reuse!');
      setTimeout(() => setFlash(''), 3000);
    } catch (e2) {
      setErr(e2?.message || 'Could not save template.');
    }
  };

  const previewItem = useMemo(() => {
    const clean = cleanTemplateFields(fields);
    const { headline, body } = formatAnnouncementText({ title, fields: clean });
    const routeOpt = NOTIFICATION_ROUTE_OPTIONS.find((r) => r.value && r.value === targetRoute) || null;
    return {
      templateType,
      stickerKey: typeDef.stickerKey,
      type: urgent ? 'urgent' : typeDef.bannerType,
      urgent,
      rawTitle: title,
      title: headline,
      fields: clean,
      message: body,
      ...(routeOpt ? { targetRoute: routeOpt.value, targetRouteLabel: routeOpt.label } : {}),
    };
  }, [templateType, typeDef, title, fields, targetRoute, urgent]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    setFlash('');
    try {
      const targetUserIds =
        targetType === 'group'
          ? (activeGroup?.memberIds || [])
          : targetType === 'users'
            ? selectedUserIds
            : [];

      const res = await sendTemplatedAnnouncement({
        templateType,
        title,
        fields,
        targetType,
        targetGroupName: targetType === 'group' ? (activeGroup?.label || '') : '',
        targetUserIds,
        targetRoute,
        deliveryMode,
        scheduleDate,
        scheduleTime,
        urgent,
        authorName: 'Organizers',
      });

      setFields((prev) => ({
        ...EMPTY_FIELDS(),
        eventDate: prev.eventDate,
      }));
      setTargetRoute('');
      setUrgent(false);
      setFlash(
        res.status === 'scheduled'
          ? `Scheduled for ${scheduleDate} at ${scheduleTime} (${getActiveProjectTimezone()})!`
          : 'Notification sent to selected participants!',
      );
      setTimeout(() => setFlash(''), 4500);
      if (onSent) onSent();
    } catch (e2) {
      setErr(e2?.message || 'Could not send notification.');
    } finally {
      setBusy(false);
    }
  };

  const scheduledList = allAnnouncements.filter((a) => a.status === 'scheduled');
  const sentList = allAnnouncements.filter((a) => a.status !== 'scheduled');

  const unusedOptionalFields = OPTIONAL_NOTIFICATION_FIELDS.filter((f) => !activeFieldSet.has(f.id));

  return (
    <div className="flex flex-col gap-5">
      {/* Saved Templates Bar */}
      {notificationTemplates.length > 0 && (
        <section className="box p-3.5 bg-paper flex flex-col gap-2">
          <div className="font-mono text-xs font-extrabold uppercase text-ink dark:text-fg">Saved Templates</div>
          <div className="flex flex-wrap gap-2">
            {notificationTemplates.map((tpl) => (
              <div key={tpl.id} className="inline-flex items-center border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] overflow-hidden shadow-b2">
                <button
                  type="button"
                  onClick={() => applySavedTemplate(tpl)}
                  className="px-3 py-1.5 font-mono text-xs font-bold hover:bg-sun/50 hover:text-ink cursor-pointer"
                >
                  {tpl.name}
                </button>
                <button
                  type="button"
                  onClick={() => deleteNotificationTemplate(tpl.id)}
                  aria-label={`Delete template ${tpl.name}`}
                  className="px-2 py-1.5 border-l-2 border-ink text-xs font-black text-hot hover:bg-hot hover:text-white cursor-pointer"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Main Composer */}
      <form onSubmit={handleSubmit} className="box p-3 sm:p-4 bg-white dark:bg-[#1B1E26] flex flex-col gap-3">
        <div className="flex items-center gap-2.5 border-b-2 border-ink dark:border-line/40 pb-2">
          <img src={CUSTOM_STICKERS.announceMegaphone} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
          <div className="min-w-0">
            <h3 className="font-extrabold uppercase text-xs sm:text-sm leading-tight">
              Universal Notification Composer
            </h3>
            <p className="font-mono text-[10px] text-mute">
              Pick a type, fill needed details (empty fields stay hidden), preview &amp; send or schedule.
            </p>
          </div>
        </div>

        {/* 1. Notification Type Picker */}
        <div className="flex flex-col gap-1">
          <span className="font-mono text-[10px] font-extrabold uppercase">1. Notification Type *</span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
            {NOTIFICATION_TYPES.map((t) => {
              const selected = templateType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectType(t.id)}
                  className={`border-2 border-ink rounded-lg p-1.5 flex flex-col items-center justify-center gap-0.5 text-center cursor-pointer transition ${
                    selected ? 'bg-sun text-ink shadow-b2 -translate-y-0.5' : 'bg-paper text-ink dark:text-fg hover:bg-white dark:hover:bg-[#232732]'
                  }`}
                >
                  <img src={CUSTOM_STICKERS[t.stickerKey]} alt="" className="w-6 h-6 object-contain" draggable={false} />
                  <span className="font-mono text-[9px] font-extrabold uppercase leading-tight">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Editable Headline + Date / Time */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <label className="sm:col-span-6 flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
            Headline *
            <input
              className="input !py-1 !px-2.5 text-xs"
              required
              maxLength={100}
              value={title}
              onChange={(e) => { setTitle(e.target.value); setErr(''); }}
            />
          </label>
          <label className="sm:col-span-3 flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
            Event Date *
            <input
              type="date"
              className="input !py-1 !px-2.5 text-xs"
              value={fields.eventDate}
              onChange={(e) => setField('eventDate', e.target.value)}
            />
          </label>
          <label className="sm:col-span-3 flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
            Event Time *
            <input
              type="time"
              className="input !py-1 !px-2.5 text-xs"
              value={fields.eventTime}
              onChange={(e) => setField('eventTime', e.target.value)}
            />
          </label>
        </div>
        <p className="font-mono text-[10px] text-mute -mt-2">
          At least one of Date or Time is required.
        </p>

        {/* 3. Dynamic Type Fields + Optional Addable Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {activeFieldSet.has('activity') && (
            <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>{typeDef.activityLabel || 'Activity / Theme'}</span>
                {!typeDef.defaultFields.includes('activity') && (
                  <button type="button" onClick={() => removeOptionalField('activity')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-1 !px-2.5 text-xs"
                maxLength={120}
                placeholder="e.g. City Quest / Folk Night"
                value={fields.activity}
                onChange={(e) => setField('activity', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('place') && (
            <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Place</span>
                {!typeDef.defaultFields.includes('place') && (
                  <button type="button" onClick={() => removeOptionalField('place')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-1 !px-2.5 text-xs"
                maxLength={100}
                placeholder="e.g. Main Hall"
                value={fields.place}
                onChange={(e) => setField('place', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('bring') && (
            <label className="sm:col-span-2 flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>What to bring (optional)</span>
                {!typeDef.defaultFields.includes('bring') && (
                  <button type="button" onClick={() => removeOptionalField('bring')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-1 !px-2.5 text-xs"
                maxLength={160}
                placeholder="e.g. comfy shoes, charged phone"
                value={fields.bring}
                onChange={(e) => setField('bring', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('changeBefore') && (
            <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Was (before change)</span>
                {!typeDef.defaultFields.includes('changeBefore') && (
                  <button type="button" onClick={() => removeOptionalField('changeBefore')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-1 !px-2.5 text-xs"
                maxLength={160}
                placeholder="e.g. Room 101 at 16:00"
                value={fields.changeBefore}
                onChange={(e) => setField('changeBefore', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('changeAfter') && (
            <label className="flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Now (new plan)</span>
                {!typeDef.defaultFields.includes('changeAfter') && (
                  <button type="button" onClick={() => removeOptionalField('changeAfter')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-1 !px-2.5 text-xs"
                maxLength={160}
                placeholder="e.g. Garden patio at 16:30"
                value={fields.changeAfter}
                onChange={(e) => setField('changeAfter', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('extraText') && (
            <label className="sm:col-span-2 flex flex-col gap-0.5 font-mono text-[10px] font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Description / Additional text</span>
                {!typeDef.defaultFields.includes('extraText') && (
                  <button type="button" onClick={() => removeOptionalField('extraText')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <textarea
                rows={2}
                maxLength={800}
                className="input !py-1.5 !px-2.5 text-xs font-sans resize-y"
                placeholder="Optional extra details…"
                value={fields.extraText}
                onChange={(e) => setField('extraText', e.target.value)}
              />
            </label>
          )}
        </div>

        {/* Add any optional field chips */}
        {unusedOptionalFields.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <span className="font-mono text-[10px] font-bold uppercase text-mute mr-1">+ Add field:</span>
            {unusedOptionalFields.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => addOptionalField(f.id)}
                className="tag !text-[10px] bg-paper hover:bg-sun text-ink dark:text-fg hover:text-ink cursor-pointer"
              >
                + {f.label}
              </button>
            ))}
          </div>
        )}

        {/* 4. Recipients & Schedule */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t-2 border-ink/15 dark:border-line/20">
          {/* Recipients */}
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] font-extrabold uppercase">2. Recipients</span>
            <div className="flex flex-wrap gap-1">
              {[
                ['all', 'All participants'],
                ['group', 'Group / Team'],
                ['users', `Specific people (${selectedUserIds.length})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTargetType(id)}
                  className={`border-2 border-ink rounded-lg px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer ${
                    targetType === id ? 'bg-neon text-ink shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {targetType === 'group' && (
              recipientGroups.length > 0 ? (
                <select
                  className="input !py-1 !px-2.5 text-xs font-mono"
                  value={activeGroup?.key || ''}
                  onChange={(e) => setSelectedGroupKey(e.target.value)}
                >
                  {recipientGroups.map((g) => (
                    <option key={g.key} value={g.key}>{g.label}</option>
                  ))}
                </select>
              ) : (
                <p className="font-mono text-[11px] text-mute">No groups or teams found yet.</p>
              )
            )}

            {targetType === 'users' && (
              <div className="border-2 border-ink rounded-xl bg-paper p-2 flex flex-col gap-1.5">
                <input
                  className="input !py-1 !px-2.5 text-xs"
                  placeholder="Search participant…"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <div className="max-h-32 overflow-y-auto divide-y divide-ink/10 dark:divide-line/20 bg-white dark:bg-[#1B1E26] rounded-lg border border-ink/20 dark:border-line/30">
                  {filteredUsers.map((u) => {
                    const checked = selectedUserIds.includes(u.id);
                    return (
                      <label key={u.id} className="px-2 py-1 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-sun/25">
                        <span className="truncate font-bold">{u.name} {u.country ? `(${u.country})` : ''}</span>
                        <input
                          type="checkbox"
                          className="w-3.5 h-3.5 accent-ink"
                          checked={checked}
                          onChange={() => toggleUserTarget(u.id)}
                        />
                      </label>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Delivery timing */}
          <div className="flex flex-col gap-1.5">
            <span className="font-mono text-[10px] font-extrabold uppercase">3. Delivery Time ({getActiveProjectTimezone()})</span>
            <div className="flex flex-wrap gap-1">
              {[
                ['now', 'Send right now'],
                ['scheduled', 'Schedule date & time'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDeliveryMode(id)}
                  className={`border-2 border-ink rounded-lg px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase cursor-pointer ${
                    deliveryMode === id ? 'bg-sun text-ink shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            {deliveryMode === 'scheduled' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  className="input !py-1 !px-2 text-xs"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                />
                <input
                  type="time"
                  className="input !py-1 !px-2 text-xs"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Optional Page Navigation Link */}
        <div className="flex flex-col gap-1 pt-2 border-t-2 border-ink/15">
          <label className="font-mono text-[10px] font-extrabold uppercase flex flex-col gap-0.5">
            <span>4. Link to Page / Section (Optional)</span>
            <select
              className="input !py-1 !px-2.5 text-xs font-mono"
              value={targetRoute}
              onChange={(e) => setTargetRoute(e.target.value)}
            >
              {NOTIFICATION_ROUTE_OPTIONS.map((opt) => (
                <option key={opt.value || 'none'} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </label>
        </div>

        {/* Urgent Pop-up Toggle */}
        <label className={`border-2 border-ink rounded-xl px-3 py-2 flex items-center gap-2.5 cursor-pointer transition ${
          urgent ? 'bg-hot text-white' : 'bg-paper text-ink dark:text-fg'
        }`}>
          <input
            type="checkbox"
            className="w-4 h-4 accent-ink shrink-0"
            checked={urgent}
            onChange={(e) => setUrgent(e.target.checked)}
          />
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-extrabold uppercase">
              Urgent pop-up on screen
            </div>
            <div className={`font-mono text-[9px] ${urgent ? 'text-white/90' : 'text-mute'}`}>
              Only check for truly urgent alerts. Normal notifications stay quietly under the bell until participants open them.
            </div>
          </div>
        </label>

        {/* 5. Live Preview */}
        <div className={`border-[2.5px] border-ink rounded-xl p-2.5 flex flex-col gap-1.5 ${urgent ? 'bg-hot/15 text-ink dark:text-fg' : 'bg-[#FFF7C2] text-ink'}`}>
          <div className={`font-mono text-[9px] font-extrabold uppercase flex items-center justify-between gap-2 ${urgent ? 'text-ink/70 dark:text-mute' : 'text-ink/70'}`}>
            <span>Live Participant Preview</span>
            {urgent && <span className="tag bg-hot text-white !text-[8px] !py-0">URGENT POP-UP</span>}
          </div>
          <NotificationTemplateCard item={previewItem} compact />
        </div>

        {err && <p className="font-mono text-xs font-bold text-hot">{err}</p>}
        {flash && (
          <div className="border-2 border-ink rounded-xl bg-neon px-3 py-1.5 font-mono text-xs font-bold text-ink">
            {flash}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          {saveTplOpen ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <input
                className="input !py-1 !px-2.5 text-xs w-40"
                placeholder="Template name…"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
              />
              <button type="button" onClick={handleSaveTemplate} className="btn bg-neon text-ink !px-2.5 !py-1 text-[11px]">
                Save
              </button>
              <button type="button" onClick={() => setSaveTplOpen(false)} className="font-mono text-[11px] underline cursor-pointer">
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSaveTplOpen(true)}
              className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-2.5 !py-1 text-[11px]"
            >
              Save as template
            </button>
          )}

          <button type="submit" disabled={busy} className="btn bg-sun text-ink !px-3.5 !py-1.5 text-xs disabled:opacity-50">
            {busy ? 'Sending…' : deliveryMode === 'scheduled' ? 'Schedule notification →' : 'Send notification →'}
          </button>
        </div>
      </form>

      {/* Scheduled Queue */}
      {scheduledList.length > 0 && (
        <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
          <div className="bg-cobalt text-white px-4 py-2.5 font-mono text-xs font-bold uppercase">
            Scheduled Notifications ({scheduledList.length})
          </div>
          <div className="divide-y-2 divide-ink/15 dark:divide-line/20">
            {scheduledList.map((a) => (
              <div key={a.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] font-bold text-cobalt dark:text-[#7AA2FF] mb-1">
                    Scheduled for {a.scheduledForDate} at {a.scheduledForTime} ({getActiveProjectTimezone()})
                    {a.targetType !== 'all' && ` · Target: ${a.targetGroupName || `${(a.targetUserIds || []).length} people`}`}
                  </div>
                  <NotificationTemplateCard item={a} compact />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setErr('');
                      try {
                        await publishScheduledNow(a.id);
                        setFlash('Scheduled notification sent now!');
                        setTimeout(() => setFlash(''), 4000);
                      } catch (e2) {
                        setErr(e2?.message || 'Could not publish scheduled notification.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="btn bg-neon text-ink !px-2.5 !py-1 text-xs disabled:opacity-50"
                  >
                    Send now
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteAnnouncement(a.id)}
                    className="tag bg-white text-hot cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Sent Announcements */}
      <section className="box overflow-hidden bg-white dark:bg-[#1B1E26]">
        <div className="bg-ink dark:bg-[#0D0F14] text-white border-b-[3px] border-ink dark:border-line px-4 py-2.5 font-mono text-xs font-bold uppercase flex flex-wrap items-center justify-between gap-2">
          <span>Sent announcements ({sentList.length})</span>
          {allAnnouncements.length > 0 && (
            confirmClearAll ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await clearAllAnnouncementsHistory();
                      setConfirmClearAll(false);
                      setFlash('Notification history cleared for all participants.');
                      setTimeout(() => setFlash(''), 3500);
                    } catch (e2) {
                      setErr(e2?.message || 'Could not clear announcements.');
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="tag bg-hot text-white cursor-pointer disabled:opacity-50"
                >
                  Confirm clear all
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmClearAll(false)}
                  className="tag bg-white text-ink cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="tag bg-white text-ink hover:bg-hot hover:text-white cursor-pointer"
              >
                Clear history
              </button>
            )
          )}
        </div>
        <div className="divide-y-2 divide-ink/15 dark:divide-line/20">
          {sentList.map((a) => (
            <div key={a.id} className="p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <NotificationTemplateCard item={a} compact />
                <div className="font-mono text-[11px] text-mute mt-1 flex flex-wrap gap-2">
                  <span>{fmtTime(a.createdAt)}</span>
                  {a.targetType && a.targetType !== 'all' && (
                    <span className="text-cobalt dark:text-[#7AA2FF] font-bold">
                      Sent to: {a.targetGroupName || `${(a.targetUserIds || []).length} participant(s)`}
                    </span>
                  )}
                </div>
              </div>
              {confirmDeleteId === a.id ? (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => { deleteAnnouncement(a.id); setConfirmDeleteId(null); }}
                    className="tag bg-hot text-white cursor-pointer"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="Delete announcement"
                  onClick={() => setConfirmDeleteId(a.id)}
                  className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-hot hover:text-white cursor-pointer shrink-0"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
          {sentList.length === 0 && (
            <p className="p-4 font-mono text-xs text-mute">No announcements sent yet.</p>
          )}
        </div>
      </section>
    </div>
  );
}
