import { collection, doc, deleteDoc, limit, onSnapshot, orderBy, query, runTransaction, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './config.js';
import { ADMIN_NOTIFY_EMAIL, HELP_NOTIFY_WEBHOOK_URL } from '../config/settings.js';
import { dispatchAdminAlert } from './notify.js';

/*
  helpTickets/{id}  questions / absence notices for the organizers (the admin page reads them)
    { caseNo, category, categoryTitle, anonymous, userId, userName (only when not anonymous), priority, location, text, contact,
      absence: { session, from, to, returnTime, reason, comment } | null, status: 'new' | 'done', createdAt }
  counters/help     { n }   -> sequential case numbers
*/
export const subscribeTickets = (cb, onErr) =>
  onSnapshot(query(collection(db, 'helpTickets'), orderBy('createdAt', 'desc'), limit(500)), (s) => cb(s.docs.map((d) => ({ id: d.id, ...d.data() }))), onErr);

export async function createTicket(t, notifyOptions = {}) {
  const ref = doc(collection(db, 'helpTickets'));
  const cRef = doc(db, 'counters', 'help');
  let caseNo = 0;
  await runTransaction(db, async (tx) => {
    const c = await tx.get(cRef);
    caseNo = (c.exists() ? c.data().n || 0 : 0) + 1;
    tx.set(cRef, { n: caseNo });
    tx.set(ref, { ...t, caseNo, status: 'new', createdAt: serverTimestamp() });
  });

  const isFacilitator = t.category === 'facilitator';
  const summaryMessage = t.absence
    ? `Reason: ${t.absence.reason}${t.absence.comment ? ` | Comment: ${t.absence.comment}` : ''}`
    : (isFacilitator
      ? `Location: ${t.location || 'Not specified'}${t.text ? ` | Question: ${t.text}` : ''}`
      : t.text);

  const who = t.anonymous ? 'Anonymous' : (t.userName || 'Participant');

  // External alert to Telegram Bot API and/or Google Apps Script / Cloudflare Worker
  const telegramSent = await dispatchAdminAlert(
    {
      event: isFacilitator ? 'facilitator_help' : 'help_ticket',
      title: isFacilitator
        ? `🙋 FACILITATOR NEEDED · Case #${caseNo}`
        : `🆘 Ask the Team · Case #${caseNo}`,
      caseNo,
      category: t.categoryTitle || t.category || 'Help request',
      priority: t.priority || (isFacilitator ? 'urgent' : 'normal'),
      from: who,
      location: t.location || '',
      contact: t.contact || '',
      message: summaryMessage || '',
      text: isFacilitator
        ? `🙋 FACILITATOR HELP NEEDED (#${caseNo})\n👤 From: ${who}\n📍 Where: ${t.location || 'Not specified'}${t.text ? `\n❓ Question: ${t.text}` : ''}${t.contact ? `\n📱 Contact: ${t.contact}` : ''}`
        : undefined,
      adminEmail: String(notifyOptions.notifyEmail || ADMIN_NOTIFY_EMAIL || '').trim(),
      createdAt: new Date().toISOString(),
    },
    notifyOptions,
  );

  return { caseNo, telegramSent };
}

export async function sendTestHelpNotification(configOrUrl) {
  const { sendTelegramTestDirect } = await import('./notify.js');
  const opts = typeof configOrUrl === 'object' && configOrUrl !== null
    ? configOrUrl
    : { webhookUrl: configOrUrl || HELP_NOTIFY_WEBHOOK_URL };

  return sendTelegramTestDirect(opts, {
    event: 'help_test',
    title: '🔔 Test Alert · Hub for Youth',
    caseNo: 'TEST',
    category: 'Ask the Team & Missions',
    priority: 'urgent',
    from: 'Admin Panel Check',
    location: 'Hub for Youth',
    contact: ADMIN_NOTIFY_EMAIL,
    message: 'If you see this message in Telegram, instant alerts for Facilitator Help, Ask the Team & Missions are working!',
    adminEmail: ADMIN_NOTIFY_EMAIL,
    createdAt: new Date().toISOString(),
  });
}

export const setTicketStatus = (id, status) => updateDoc(doc(db, 'helpTickets', id), { status });
export const removeTicket = (id) => deleteDoc(doc(db, 'helpTickets', id));
