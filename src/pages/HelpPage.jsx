import { useState } from 'react';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import { Banner, Card, List } from '../components/games/RulesBits.jsx';
import { useApp } from '../context/AppContext.jsx';
import { createTicket } from '../firebase/help.js';
import { CONTACTS, HELP_CATEGORIES, PRIORITIES, COMMON_RESOLUTIONS } from '../config/settings.js';
import { ERASMUS_STICKERS } from '../assets/erasmus/index.js';

const L = ({ t, children }) => <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">{t}{children}</label>;
const EMPTY = () => ({ reason: '', comment: '', priority: 'normal', location: '', text: '', contact: '' });

export default function HelpPage() {
  const { profile, openAccount, hubSettings } = useApp();
  const contacts = hubSettings?.contacts || CONTACTS;
  const [catId, setCatId] = useState(HELP_CATEGORIES[0].id);
  const [anon, setAnon] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [f, setF] = useState(EMPTY);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);                       // case number

  const cat = HELP_CATEGORIES.find((c) => c.id === catId);
  const absence = cat.kind === 'absence';
  const mustName = absence;                                      // the organizers must know who is missing
  const anonymous = !mustName && anon;
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setMsg(''); };

  const submit = async (e) => {
    e.preventDefault();
    const who = profile?.name || guestName.trim();
    if (!anonymous && !who) return setMsg('Write your name, or send the message anonymously.');
    const t = {
      category: cat.id, categoryTitle: cat.title, anonymous: anonymous,
      priority: absence ? 'normal' : f.priority, location: absence ? '' : f.location.trim(),
      text: absence ? f.reason.trim() : f.text.trim(), contact: anonymous ? '' : f.contact.trim(),
      absence: absence ? { reason: f.reason.trim(), comment: f.comment.trim() } : null,
    };
    if (!anonymous) Object.assign(t, { userId: profile?.id || null, userName: who });
    setBusy(true); setMsg('');
    try {
      setSent(await createTicket(t, { webhookUrl: hubSettings?.notifyWebhookUrl }));
      setF(EMPTY());
    } catch (err) {
      setMsg(err.message);
    }
    setBusy(false);
  };

  return (
    <>
      <Marquee className="bg-hot text-white" items={['ASK THE TEAM', 'ORGANIZERS & FACILITATORS ARE ON CALL', `EMERGENCY: ${contacts.emergencyNumber || '112'}`]} />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col gap-5 sm:gap-8">
        <Header back />
        <Banner title="Ask the Team" cls="bg-cobalt text-white">
          A question, a problem or a notice for the organizers and facilitators — send it anonymously or with your name. If someone is in danger, call {contacts.emergencyNumber || '112'} first.
        </Banner>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-2 box shadow-b8 overflow-hidden">
            <div className="bg-ink text-white px-4 py-2.5 sm:py-3 font-mono text-xs sm:text-sm font-bold uppercase">Message to the organizers</div>
            {sent ? (
              <div className="p-5 sm:p-6 bg-neon flex flex-col gap-3 items-start">
                <div className="text-4xl">✅</div>
                <h2 className="text-xl sm:text-2xl font-extrabold uppercase">Sent! Case #{sent}</h2>
                <p className="text-sm font-medium">The on-duty team has received your message and will react as soon as possible.</p>
                <button className="btn bg-white text-xs" onClick={() => setSent(null)}>Send another message</button>
              </div>
            ) : (
              <form onSubmit={submit} className="p-3.5 sm:p-6 bg-paper flex flex-col gap-4 sm:gap-5">
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-xs font-bold uppercase">Category *</span>
                  <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
                    {HELP_CATEGORIES.map((c, idx) => {
                      const active = catId === c.id;
                      const len = HELP_CATEGORIES.length;
                      const rem = len % 3;
                      const spanCls =
                        rem === 2 && idx === len - 2
                          ? 'col-span-2 col-start-2'
                          : rem === 2 && idx === len - 1
                            ? 'col-span-2 col-start-4'
                            : rem === 1 && idx === len - 1
                              ? 'col-span-2 col-start-3'
                              : 'col-span-2';
                      return (
                        <button
                          type="button"
                          key={c.id}
                          title={c.title}
                          aria-label={c.title}
                          onClick={() => { setCatId(c.id); setMsg(''); }}
                          className={`${spanCls} border-2 sm:border-[2.5px] border-ink rounded-xl px-1.5 py-2 sm:px-2.5 sm:py-2.5 flex flex-col items-center justify-start text-center gap-1 min-w-0 transition-all cursor-pointer ${
                            active ? 'bg-sun shadow-b4 -translate-y-0.5 ring-2 ring-ink ring-offset-1' : 'bg-white hover:bg-paper'
                          }`}
                        >
                          {c.sticker ? (
                            <img src={c.sticker} alt="" className="w-7 h-7 sm:w-9 sm:h-9 object-contain shrink-0" draggable={false} />
                          ) : (
                            <span className="text-base leading-none">{c.icon}</span>
                          )}
                          <span className="font-sans text-[9.5px] sm:text-[11px] font-bold leading-[1.15] tracking-tight text-ink whitespace-normal w-full">
                            {c.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {cat?.hint && (
                    <div className="border-2 border-ink rounded-xl bg-white px-3 py-2 text-xs font-medium text-ink flex items-center gap-2">
                      {cat.sticker && (
                        <img src={cat.sticker} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                      )}
                      <span>
                        <b className="font-extrabold uppercase text-[11px] mr-1.5">{cat.title}:</b>
                        {cat.hint}
                      </span>
                    </div>
                  )}
                </div>

                {/* name / anonymous */}
                <div className="border-[3px] border-ink rounded-xl bg-white p-3 flex flex-col gap-2">
                  {mustName ? (
                    <p className="font-mono text-xs font-bold">For absence notices your name is required — the organizers need to know who is missing.</p>
                  ) : (
                    <div className="flex gap-2 font-mono text-xs font-bold uppercase">
                      <button type="button" onClick={() => setAnon(true)} className={`flex-1 border-[3px] border-ink rounded-lg px-2 py-2 ${anon ? 'bg-ink text-white' : 'bg-white'}`}>🔒 Anonymous</button>
                      <button type="button" onClick={() => setAnon(false)} className={`flex-1 border-[3px] border-ink rounded-lg px-2 py-2 ${!anon ? 'bg-ink text-white' : 'bg-white'}`}>👤 With my name</button>
                    </div>
                  )}
                  {!anonymous && (profile
                    ? <p className="font-mono text-xs">Sending as <b>{profile.name}</b></p>
                    : <div className="flex flex-col gap-2"><input className="input !py-2 !shadow-none" placeholder="Your name *" maxLength={60} value={guestName} onChange={(e) => setGuestName(e.target.value)} />
                        <button type="button" className="font-mono text-xs underline text-left" onClick={() => openAccount(null)}>or sign in</button></div>)}
                  {anonymous && <p className="font-mono text-xs">No name or contact is stored with this message.</p>}
                </div>

                {absence ? (
                  <div className="flex flex-col gap-4">
                    <L t="Reason *"><textarea className="input" rows={3} required maxLength={400} placeholder="Why will you be late or absent?" value={f.reason} onChange={set('reason')} /></L>
                    <L t="Comment (optional)"><input className="input" maxLength={200} placeholder="e.g. I will join the next activity" value={f.comment} onChange={set('comment')} /></L>
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <L t="Priority *"><select className="input" value={f.priority} onChange={set('priority')}>{PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></L>
                    <L t="Current location / room number (optional)"><input className="input" maxLength={60} value={f.location} onChange={set('location')} /></L>
                    <L t="Describe the situation *"><textarea className="input" rows={5} required maxLength={1000} value={f.text} onChange={set('text')} /></L>
                    {!anonymous && <L t="Contact (Telegram / WhatsApp) — optional"><input className="input" maxLength={60} value={f.contact} onChange={set('contact')} /></L>}
                  </div>
                )}

                {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
                <button type="submit" disabled={busy} className="btn bg-hot text-white self-start !px-3.5 !py-2 text-xs sm:text-sm disabled:opacity-50">{busy ? '…' : 'Send to the organizers →'}</button>
              </form>
            )}
          </div>

          <aside className="flex flex-col gap-4">
            <Card title="Emergency & on-duty contacts" cls="bg-white">
              <div className="flex items-center gap-3 pb-1">
                <img src={ERASMUS_STICKERS.firstaid} alt="" className="w-10 h-10 object-contain shrink-0" draggable={false} />
                <img src={ERASMUS_STICKERS.lifebuoy} alt="" className="w-10 h-10 object-contain shrink-0" draggable={false} />
                <span className="font-mono text-xs font-extrabold uppercase text-hot">On-call organizer support</span>
              </div>
              <div>
                <b>{contacts.dutyName || 'Duty coordinator (24/7)'}</b>
                {contacts.dutyPhone && (
                  <>
                    <br />
                    {/[0-9]/.test(contacts.dutyPhone) && !contacts.dutyPhone.includes('XX') ? (
                      <a href={`tel:${contacts.dutyPhone.replace(/\s+/g, '')}`} className="underline font-bold text-ink">
                        {contacts.dutyPhone}
                      </a>
                    ) : (
                      <span>{contacts.dutyPhone}</span>
                    )}
                  </>
                )}
                {contacts.telegram && (
                  <>
                    <br />
                    Telegram: {contacts.telegram}
                  </>
                )}
              </div>
              {contacts.medicalRoom && (
                <div><b>Medical room / first aid</b><br />{contacts.medicalRoom}</div>
              )}
              {contacts.infoDesk && (
                <div><b>Info desk</b><br />{contacts.infoDesk}</div>
              )}
              {contacts.emergencyNumber && (
                <div className="text-3xl font-extrabold text-hot">{contacts.emergencyNumber}</div>
              )}
            </Card>
            <Card title="Common requests" cls="bg-sun"><List mark="✓" items={COMMON_RESOLUTIONS} /></Card>
          </aside>
        </section>
      </div>
    </>
  );
}
