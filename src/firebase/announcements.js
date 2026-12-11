import {
  collection, doc, addDoc, updateDoc, deleteDoc, getDocs, writeBatch, onSnapshot, query, orderBy, limit, serverTimestamp,
} from 'firebase/firestore';
import { db } from './config.js';
import { getActiveProjectTimezone, kyivDateTimeToUtcMs } from '../utils/kyivTime.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};

export const NOTIFICATION_TYPES = [
  {
    id: 'starting_soon',
    label: 'Starting Soon',
    defaultTitle: 'Starting Soon',
    stickerKey: 'notifStartingSoon',
    bannerType: 'info',
    when: 'When an activity is about to start',
    defaultFields: ['activity', 'eventDate', 'eventTime', 'place'],
    activityLabel: 'Activity',
  },
  {
    id: 'whats_up_next',
    label: 'What’s Up Next',
    defaultTitle: 'What’s Up Next',
    stickerKey: 'notifWhatsUpNext',
    bannerType: 'info',
    when: 'Previewing the next session or activity',
    defaultFields: ['activity', 'extraText', 'eventDate', 'eventTime'],
    activityLabel: 'Activity',
  },
  {
    id: 'culture_night',
    label: 'Culture Night',
    defaultTitle: 'Culture Night',
    stickerKey: 'notifCultureNight',
    bannerType: 'celebration',
    when: 'Evening cultural programme details',
    defaultFields: ['activity', 'eventDate', 'eventTime', 'place', 'extraText'],
    activityLabel: 'Evening theme',
  },
  {
    id: 'heads_up',
    label: 'Heads Up',
    defaultTitle: 'Heads Up',
    stickerKey: 'notifHeadsUp',
    bannerType: 'info',
    when: 'Schedule or plan changes',
    defaultFields: ['activity', 'changeBefore', 'changeAfter', 'eventDate', 'eventTime'],
    activityLabel: 'Activity',
  },
  {
    id: 'custom',
    label: 'Custom Notice',
    defaultTitle: 'Important Notice',
    stickerKey: 'notifCustom',
    bannerType: 'info',
    when: 'Any other organizer announcement',
    defaultFields: ['extraText', 'eventDate', 'eventTime'],
    activityLabel: 'Activity or topic',
  },
];

export const OPTIONAL_NOTIFICATION_FIELDS = [
  { id: 'activity', label: 'Activity / Theme' },
  { id: 'place', label: 'Place' },
  { id: 'bring', label: 'What to bring' },
  { id: 'changeBefore', label: 'Was (before change)' },
  { id: 'changeAfter', label: 'Now (new plan)' },
  { id: 'extraText', label: 'Additional text' },
];

export const NOTIFICATION_ROUTE_OPTIONS = [
  { value: '', label: 'None (no navigation button)' },
  { value: '/schedule', label: 'Schedule & Timeline' },
  { value: '/secret-friend', label: 'Secret Friend' },
  { value: '/secret-deal', label: 'Secret Deal (Rattie Patty)' },
  { value: '/killer-game', label: 'Killer Game' },
  { value: '/oscar', label: 'Oscar Night' },
  { value: '/punishment', label: 'Punishment Box' },
  { value: '/mouse-run', label: 'Rattie 2048' },
  { value: '/gossips', label: 'Gossip Board' },
  { value: '/reflection', label: 'Daily Reflection' },
  { value: '/crocodile', label: 'Crocodile' },
  { value: '/erasmus-plus', label: 'Erasmus+ Games' },
  { value: '/daily-voting', label: 'Daily Voting' },
  { value: '/ask', label: 'Ask the Team (Help)' },
  { value: '/leaderboard', label: 'Leaderboard' },
  { value: '/mouse-avatar', label: 'Mouse Wardrobe' },
];

export function formatDateDisplay(yyyyMmDd) {
  const m = String(yyyyMmDd || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return String(yyyyMmDd || '').trim();
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function cleanTemplateFields(raw = {}) {
  return {
    activity: String(raw.activity || '').trim().slice(0, 120),
    eventDate: String(raw.eventDate || '').trim().slice(0, 40),
    eventTime: String(raw.eventTime || '').trim().slice(0, 20),
    place: String(raw.place || '').trim().slice(0, 100),
    bring: String(raw.bring || '').trim().slice(0, 160),
    changeBefore: String(raw.changeBefore || '').trim().slice(0, 160),
    changeAfter: String(raw.changeAfter || '').trim().slice(0, 160),
    extraText: String(raw.extraText || '').trim().slice(0, 800),
  };
}

export function formatAnnouncementText({ title = '', fields = {} }) {
  const f = cleanTemplateFields(fields);
  const headline = f.activity ? `${title}: ${f.activity}` : title;
  const metaParts = [
    f.eventDate ? formatDateDisplay(f.eventDate) : '',
    f.eventTime || '',
    f.place || '',
  ].filter(Boolean);

  const lines = [];
  if (metaParts.length > 0) lines.push(metaParts.join(' · '));
  if (f.changeBefore || f.changeAfter) {
    lines.push(`Change: ${f.changeBefore ? `Was: ${f.changeBefore}` : ''}${f.changeBefore && f.changeAfter ? ' -> ' : ''}${f.changeAfter ? `Now: ${f.changeAfter}` : ''}`);
  }
  if (f.bring) lines.push(`Bring with you: ${f.bring}`);
  if (f.extraText) lines.push(f.extraText);
  return { headline, body: lines.join('\n') };
}

export function isAnnouncementVisibleToUser(ann, profileId) {
  if (!ann) return false;
  if (ann.status === 'scheduled') {
    if (typeof ann.scheduledForMs === 'number' && ann.scheduledForMs > Date.now()) return false;
  }
  const t = ann.targetType || 'all';
  if (t === 'all') return true;
  if (!profileId) return false;
  const ids = Array.isArray(ann.targetUserIds) ? ann.targetUserIds : [];
  return ids.includes(profileId);
}

export const subscribeAnnouncements = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(100)), (s) => cb(list(s)), onErr);

export const subscribeNotificationTemplates = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'notificationTemplates'), orderBy('createdAt', 'desc'), limit(50)), (s) => cb(list(s)), onErr);

export async function sendTemplatedAnnouncement({
  templateType = 'custom',
  title = '',
  fields = {},
  targetType = 'all',
  targetGroupName = '',
  targetUserIds = [],
  targetRoute = '',
  deliveryMode = 'now', // 'now' | 'scheduled'
  scheduleDate = '',
  scheduleTime = '',
  urgent = false,
  authorName = 'Organizers',
}) {
  const typeDef = NOTIFICATION_TYPES.find((t) => t.id === templateType) || NOTIFICATION_TYPES[4];
  const cleanTitle = String(title || '').trim().slice(0, 100);
  if (!cleanTitle) throw new Error('Headline is required.');

  const cleanFields = cleanTemplateFields(fields);
  if (!cleanFields.eventDate && !cleanFields.eventTime) {
    throw new Error('Specify at least a date or a time for this notification.');
  }

  let scheduledForMs = null;
  if (deliveryMode === 'scheduled') {
    scheduledForMs = kyivDateTimeToUtcMs(scheduleDate, scheduleTime || '09:00');
    if (!scheduledForMs) throw new Error(`Choose a valid scheduled date and time (${getActiveProjectTimezone()}).`);
    if (scheduledForMs <= Date.now() - 30000) {
      throw new Error('Scheduled send time must be in the future.');
    }
  }

  const cleanTargets = targetType === 'all' ? [] : [...new Set((targetUserIds || []).filter(Boolean))];
  if (targetType !== 'all' && cleanTargets.length === 0) {
    throw new Error('Select at least one recipient or group.');
  }

  const routeOpt = NOTIFICATION_ROUTE_OPTIONS.find((r) => r.value && r.value === targetRoute) || null;
  const { headline, body } = formatAnnouncementText({ title: cleanTitle, fields: cleanFields });
  const isUrgent = Boolean(urgent);

  const docData = {
    kind: 'template',
    templateType: typeDef.id,
    stickerKey: typeDef.stickerKey,
    type: isUrgent ? 'urgent' : typeDef.bannerType,
    urgent: isUrgent,
    title: headline,
    rawTitle: cleanTitle,
    fields: cleanFields,
    message: body || cleanTitle,
    targetType,
    targetGroupName: String(targetGroupName || '').trim().slice(0, 60),
    targetUserIds: cleanTargets,
    ...(routeOpt ? { targetRoute: routeOpt.value, targetRouteLabel: routeOpt.label } : {}),
    status: deliveryMode === 'scheduled' ? 'scheduled' : 'sent',
    scheduledForDate: deliveryMode === 'scheduled' ? scheduleDate : '',
    scheduledForTime: deliveryMode === 'scheduled' ? scheduleTime : '',
    scheduledForMs,
    authorName: String(authorName || 'Organizers').trim().slice(0, 40),
    createdAt: serverTimestamp(),
  };

  const ref = await addDoc(collection(db, 'announcements'), docData);
  return { id: ref.id, status: docData.status };
}

// Keep backwards-compatible signature if anything still calls sendAnnouncement
export async function sendAnnouncement({ title = '', message = '', type = 'info', authorName = 'Organizers' }) {
  const cleanMsg = String(message || '').trim().slice(0, 800);
  const cleanTitle = String(title || '').trim().slice(0, 100);
  const cleanType = ['info', 'urgent', 'celebration'].includes(type) ? type : 'info';
  if (!cleanMsg) throw new Error('Enter a message for participants first.');

  const ref = await addDoc(collection(db, 'announcements'), {
    kind: 'legacy',
    stickerKey: 'announceMegaphone',
    title: cleanTitle || (cleanType === 'urgent' ? 'Important Update' : cleanType === 'celebration' ? 'Great News!' : 'Message from Organizers'),
    message: cleanMsg,
    type: cleanType,
    urgent: cleanType === 'urgent',
    targetType: 'all',
    status: 'sent',
    authorName: String(authorName || 'Organizers').trim().slice(0, 40),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

const flushingIds = new Set();
export async function flushScheduledAnnouncements(announcements = []) {
  const nowMs = Date.now();
  const due = announcements.filter(
    (a) => a.status === 'scheduled' && typeof a.scheduledForMs === 'number' && a.scheduledForMs <= nowMs,
  );
  for (const item of due) {
    if (flushingIds.has(item.id)) continue;
    flushingIds.add(item.id);
    try {
      await updateDoc(doc(db, 'announcements', item.id), {
        status: 'sent',
        createdAt: serverTimestamp(),
        sentAt: serverTimestamp(),
      });
    } catch {
      /* ignore transient */
    } finally {
      flushingIds.delete(item.id);
    }
  }
}

export const publishScheduledNow = (id) =>
  updateDoc(doc(db, 'announcements', id), {
    status: 'sent',
    createdAt: serverTimestamp(),
    sentAt: serverTimestamp(),
  });

export const deleteAnnouncement = (id) => deleteDoc(doc(db, 'announcements', id));

export async function clearAllAnnouncements() {
  const snap = await getDocs(collection(db, 'announcements'));
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
  return snap.docs.length;
}

export async function saveNotificationTemplate({ name, templateType, title, fields, extraFieldIds = [], targetRoute = '' }) {
  const cleanName = String(name || '').trim().slice(0, 60);
  if (!cleanName) throw new Error('Enter a template name.');
  const routeOpt = NOTIFICATION_ROUTE_OPTIONS.find((r) => r.value && r.value === targetRoute) || null;
  await addDoc(collection(db, 'notificationTemplates'), {
    name: cleanName,
    templateType: String(templateType || 'custom'),
    title: String(title || '').trim().slice(0, 100),
    fields: cleanTemplateFields(fields),
    extraFieldIds: [...new Set(extraFieldIds || [])],
    targetRoute: routeOpt ? routeOpt.value : '',
    createdAt: serverTimestamp(),
  });
}

export const deleteNotificationTemplate = (id) => deleteDoc(doc(db, 'notificationTemplates', id));
