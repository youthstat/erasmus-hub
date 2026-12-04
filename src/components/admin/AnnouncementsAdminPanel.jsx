import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import { useOscar } from '../../hooks/useOscar.js';
import { CUSTOM_STICKERS } from '../../assets/custom_stickers/index.js';
import NotificationTemplateCard from '../notifications/NotificationTemplateCard.jsx';
import {
  NOTIFICATION_TYPES,
  OPTIONAL_NOTIFICATION_FIELDS,
  cleanTemplateFields,
  formatAnnouncementText,
} from '../../firebase/announcements.js';
import { getKyivParts } from '../../utils/kyivTime.js';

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

  const [templateName, setTemplateName] = useState('');
  const [saveTplOpen, setSaveTplOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState('');
  const [err, setErr] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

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
    return {
      templateType,
      stickerKey: typeDef.stickerKey,
      rawTitle: title,
      title: headline,
      fields: clean,
      message: body,
    };
  }, [templateType, typeDef, title, fields]);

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
        deliveryMode,
        scheduleDate,
        scheduleTime,
        authorName: 'Organizers',
      });

      setFields((prev) => ({
        ...EMPTY_FIELDS(),
        eventDate: prev.eventDate,
      }));
      setFlash(
        res.status === 'scheduled'
          ? `Scheduled for ${scheduleDate} at ${scheduleTime} (Europe/Kyiv)!`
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
          <div className="font-mono text-xs font-extrabold uppercase text-ink">Saved Templates</div>
          <div className="flex flex-wrap gap-2">
            {notificationTemplates.map((tpl) => (
              <div key={tpl.id} className="inline-flex items-center border-2 border-ink rounded-xl bg-white overflow-hidden shadow-b2">
                <button
                  type="button"
                  onClick={() => applySavedTemplate(tpl)}
                  className="px-3 py-1.5 font-mono text-xs font-bold hover:bg-sun/50 cursor-pointer"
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
      <form onSubmit={handleSubmit} className="box p-4 sm:p-5 bg-white flex flex-col gap-4">
        <div className="flex items-center gap-3 border-b-2 border-ink pb-3">
          <img src={CUSTOM_STICKERS.announceMegaphone} alt="" className="w-8 h-8 object-contain shrink-0" draggable={false} />
          <div className="min-w-0">
            <h3 className="font-extrabold uppercase text-sm sm:text-base leading-tight">
              Universal Notification Composer
            </h3>
            <p className="font-mono text-[11px] text-mute">
              Pick a type, fill needed details (empty fields stay hidden), preview &amp; send now or schedule.
            </p>
          </div>
        </div>

        {/* 1. Notification Type Picker */}
        <div className="flex flex-col gap-1.5">
          <span className="font-mono text-xs font-extrabold uppercase">1. Notification Type *</span>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {NOTIFICATION_TYPES.map((t) => {
              const selected = templateType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectType(t.id)}
                  className={`border-2 border-ink rounded-xl p-2 flex flex-col items-center justify-center gap-1 text-center cursor-pointer transition ${
                    selected ? 'bg-sun shadow-b4 -translate-y-0.5' : 'bg-paper hover:bg-white'
                  }`}
                >
                  <img src={CUSTOM_STICKERS[t.stickerKey]} alt="" className="w-8 h-8 object-contain" draggable={false} />
                  <span className="font-mono text-[10px] font-extrabold uppercase leading-tight">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Editable Headline + Date / Time */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <label className="sm:col-span-6 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Headline *
            <input
              className="input !py-2 text-sm"
              required
              maxLength={100}
              value={title}
              onChange={(e) => { setTitle(e.target.value); setErr(''); }}
            />
          </label>
          <label className="sm:col-span-3 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Event Date *
            <input
              type="date"
              className="input !py-2 text-sm"
              value={fields.eventDate}
              onChange={(e) => setField('eventDate', e.target.value)}
            />
          </label>
          <label className="sm:col-span-3 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
            Event Time *
            <input
              type="time"
              className="input !py-2 text-sm"
              value={fields.eventTime}
              onChange={(e) => setField('eventTime', e.target.value)}
            />
          </label>
        </div>
        <p className="font-mono text-[11px] text-mute -mt-2">
          At least one of Date or Time is required.
        </p>

        {/* 3. Dynamic Type Fields + Optional Addable Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {activeFieldSet.has('activity') && (
            <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>{typeDef.activityLabel || 'Activity / Theme'}</span>
                {!typeDef.defaultFields.includes('activity') && (
                  <button type="button" onClick={() => removeOptionalField('activity')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-2 text-sm"
                maxLength={120}
                placeholder="e.g. City Quest / Folk Night"
                value={fields.activity}
                onChange={(e) => setField('activity', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('place') && (
            <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Place</span>
                {!typeDef.defaultFields.includes('place') && (
                  <button type="button" onClick={() => removeOptionalField('place')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-2 text-sm"
                maxLength={100}
                placeholder="e.g. Main Hall"
                value={fields.place}
                onChange={(e) => setField('place', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('bring') && (
            <label className="sm:col-span-2 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>What to bring (optional)</span>
                {!typeDef.defaultFields.includes('bring') && (
                  <button type="button" onClick={() => removeOptionalField('bring')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-2 text-sm"
                maxLength={160}
                placeholder="e.g. comfy shoes, charged phone"
                value={fields.bring}
                onChange={(e) => setField('bring', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('changeBefore') && (
            <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Was (before change)</span>
                {!typeDef.defaultFields.includes('changeBefore') && (
                  <button type="button" onClick={() => removeOptionalField('changeBefore')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-2 text-sm"
                maxLength={160}
                placeholder="e.g. Room 101 at 16:00"
                value={fields.changeBefore}
                onChange={(e) => setField('changeBefore', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('changeAfter') && (
            <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Now (new plan)</span>
                {!typeDef.defaultFields.includes('changeAfter') && (
                  <button type="button" onClick={() => removeOptionalField('changeAfter')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <input
                className="input !py-2 text-sm"
                maxLength={160}
                placeholder="e.g. Garden patio at 16:30"
                value={fields.changeAfter}
                onChange={(e) => setField('changeAfter', e.target.value)}
              />
            </label>
          )}

          {activeFieldSet.has('extraText') && (
            <label className="sm:col-span-2 flex flex-col gap-1 font-mono text-xs font-bold uppercase">
              <span className="flex items-center justify-between">
                <span>Description / Additional text</span>
                {!typeDef.defaultFields.includes('extraText') && (
                  <button type="button" onClick={() => removeOptionalField('extraText')} className="text-hot underline text-[10px]">remove</button>
                )}
              </span>
              <textarea
                rows={2}
                maxLength={800}
                className="input !py-2 text-sm font-sans resize-y"
                placeholder="Optional extra details…"
                value={fields.extraText}
                onChange={(e) => setField('extraText', e.target.value)}
              />
            </label>
          )}
        </div>

        {/* Add any optional field chips */}
        {unusedOptionalFields.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[11px] font-bold uppercase text-mute mr-1">+ Add field:</span>
            {unusedOptionalFields.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => addOptionalField(f.id)}
                className="tag bg-paper hover:bg-sun text-ink cursor-pointer"
              >
                + {f.label}
              </button>
            ))}
          </div>
        )}

        {/* 4. Recipients & Schedule */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t-2 border-ink/15">
          {/* Recipients */}
          <div className="flex flex-col gap-2">
            <span className="font-mono text-xs font-extrabold uppercase">2. Recipients</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                ['all', 'All participants'],
                ['group', 'Group / Team'],
                ['users', `Specific people (${selectedUserIds.length})`],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTargetType(id)}
                  className={`border-2 border-ink rounded-lg px-2.5 py-1 font-mono text-[11px] font-extrabold uppercase cursor-pointer ${
                    targetType === id ? 'bg-neon text-ink shadow-b2' : 'bg-white text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {targetType === 'group' && (
              recipientGroups.length > 0 ? (
                <select
                  className="input !py-2 text-xs font-mono"
                  value={activeGroup?.key || ''}
                  onChange={(e) => setSelectedGroupKey(e.target.value)}
                >
                  {recipientGroups.map((g) => (
                    <option key={g.key} value={g.key}>{g.label}</option>
                  ))}
                </select>
              ) : (
                <p className="font-mono text-xs text-mute">No groups or teams found yet.</p>
              )
            )}

            {targetType === 'users' && (
              <div className="border-2 border-ink rounded-xl bg-paper p-2 flex flex-col gap-2">
                <input
                  className="input !py-1.5 text-xs"
                  placeholder="Search participant…"
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <div className="max-h-36 overflow-y-auto divide-y divide-ink/10 bg-white rounded-lg border border-ink/20">
                  {filteredUsers.map((u) => {
                    const checked = selectedUserIds.includes(u.id);
                    return (
                      <label key={u.id} className="px-2.5 py-1.5 flex items-center justify-between gap-2 text-xs cursor-pointer hover:bg-sun/25">
                        <span className="truncate font-bold">{u.name} {u.country ? `(${u.country})` : ''}</span>
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-ink"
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
          <div className="flex flex-col gap-2">
            <span className="font-mono text-xs font-extrabold uppercase">3. Delivery Time (Europe/Kyiv)</span>
            <div className="flex flex-wrap gap-1.5">
              {[
                ['now', 'Send right now'],
                ['scheduled', 'Schedule date & time'],
              ].map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDeliveryMode(id)}
                  className={`border-2 border-ink rounded-lg px-2.5 py-1 font-mono text-[11px] font-extrabold uppercase cursor-pointer ${
                    deliveryMode === id ? 'bg-sun text-ink shadow-b2' : 'bg-white text-ink'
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
                  className="input !py-2 text-xs"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                />
                <input
                  type="time"
                  className="input !py-2 text-xs"
                  value={scheduleTime}
                  onChange={(e) => setScheduleTime(e.target.value)}
                />
              </div>
            )}
          </div>
        </div>

        {/* 5. Live Preview */}
        <div className="border-[3px] border-ink rounded-2xl bg-[#FFF7C2] p-3.5 flex flex-col gap-2">
          <div className="font-mono text-[10px] font-extrabold uppercase text-ink/70">
            Live Participant Preview
          </div>
          <NotificationTemplateCard item={previewItem} compact />
        </div>

        {err && <p className="font-mono text-xs font-bold text-hot">{err}</p>}
        {flash && (
          <div className="border-2 border-ink rounded-xl bg-neon px-3.5 py-2 font-mono text-xs font-bold text-ink">
            {flash}
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {saveTplOpen ? (
            <div className="flex flex-wrap items-center gap-2">
              <input
                className="input !py-1.5 text-xs w-44"
                placeholder="Template name…"
                value={templateName}
                onChange={(e) => setTemplateName(e.target.value)}
              />
              <button type="button" onClick={handleSaveTemplate} className="btn bg-neon text-ink !px-3 !py-1.5 text-xs">
                Save
              </button>
              <button type="button" onClick={() => setSaveTplOpen(false)} className="font-mono text-xs underline cursor-pointer">
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setSaveTplOpen(true)}
              className="btn bg-white text-ink text-xs"
            >
              Save as template
            </button>
          )}

          <button type="submit" disabled={busy} className="btn bg-sun text-ink text-xs sm:text-sm disabled:opacity-50">
            {busy ? 'Sending…' : deliveryMode === 'scheduled' ? 'Schedule notification →' : 'Send notification →'}
          </button>
        </div>
      </form>

      {/* Scheduled Queue */}
      {scheduledList.length > 0 && (
        <section className="box overflow-hidden bg-white">
          <div className="bg-cobalt text-white px-4 py-2.5 font-mono text-xs font-bold uppercase">
            Scheduled Notifications ({scheduledList.length})
          </div>
          <div className="divide-y-2 divide-ink/15">
            {scheduledList.map((a) => (
              <div key={a.id} className="p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="font-mono text-[11px] font-bold text-cobalt mb-1">
                    Scheduled for {a.scheduledForDate} at {a.scheduledForTime} (Europe/Kyiv)
                    {a.targetType !== 'all' && ` · Target: ${a.targetGroupName || `${(a.targetUserIds || []).length} people`}`}
                  </div>
                  <NotificationTemplateCard item={a} compact />
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => publishScheduledNow(a.id)}
                    className="btn bg-neon text-ink !px-2.5 !py-1 text-xs"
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
      <section className="box overflow-hidden bg-white">
        <div className="bg-ink text-white px-4 py-2.5 font-mono text-xs font-bold uppercase flex items-center justify-between">
          <span>Sent announcements ({sentList.length})</span>
        </div>
        <div className="divide-y-2 divide-ink/15">
          {sentList.map((a) => (
            <div key={a.id} className="p-3.5 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <NotificationTemplateCard item={a} compact />
                <div className="font-mono text-[11px] text-mute mt-1 flex flex-wrap gap-2">
                  <span>{fmtTime(a.createdAt)}</span>
                  {a.targetType && a.targetType !== 'all' && (
                    <span className="text-cobalt font-bold">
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
                    className="tag bg-white text-ink cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  aria-label="Delete announcement"
                  onClick={() => setConfirmDeleteId(a.id)}
                  className="tag bg-white text-ink hover:bg-hot hover:text-white cursor-pointer shrink-0"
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
