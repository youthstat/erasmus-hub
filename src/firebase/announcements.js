import {
  collection, doc, addDoc, deleteDoc, onSnapshot, query, orderBy, limit, serverTimestamp,
} from 'firebase/firestore';
import { db } from './config.js';

const list = (s) => s.docs.map((d) => ({ id: d.id, ...d.data() }));
const noop = () => {};

export const subscribeAnnouncements = (cb, onErr = noop) =>
  onSnapshot(query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(50)), (s) => cb(list(s)), onErr);

export async function sendAnnouncement({ title = '', message = '', type = 'info', authorName = 'Organizers' }) {
  const cleanMsg = String(message || '').trim().slice(0, 800);
  const cleanTitle = String(title || '').trim().slice(0, 100);
  const cleanType = ['info', 'urgent', 'celebration'].includes(type) ? type : 'info';
  if (!cleanMsg) throw new Error('Enter a message for participants first.');

  const ref = await addDoc(collection(db, 'announcements'), {
    title: cleanTitle || (cleanType === 'urgent' ? 'Important Update' : cleanType === 'celebration' ? 'Great News!' : 'Message from Organizers'),
    message: cleanMsg,
    type: cleanType,
    authorName: String(authorName || 'Organizers').trim().slice(0, 40),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export const deleteAnnouncement = (id) => deleteDoc(doc(db, 'announcements', id));
