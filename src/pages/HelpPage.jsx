import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { AnimatedMouse, Banner, Card, List } from '../components/games/RulesBits.jsx';
import { useApp } from '../context/AppContext.jsx';
import { createTicket } from '../firebase/help.js';
import { CONTACTS, HELP_CATEGORIES, PRIORITIES, COMMON_RESOLUTIONS } from '../config/settings.js';
import { SPRITES } from '../components/mascot/sprites.js';

const L = ({ t, children }) => <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">{t}{children}</label>;
const EMPTY = () => ({ reason: '', comment: '', priority: 'normal', location: '', text: '', contact: '' });

export default function HelpPage() {
  const { profile, openAccount, hubSettings } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const contacts = hubSettings?.contacts || CONTACTS;
  const initialTopic = searchParams.get('topic') === 'facilitator' ? 'facilitator' : HELP_CATEGORIES[0].id;
  const [catId, setCatId] = useState(initialTopic);
  const [anon, setAnon] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [f, setF] = useState(EMPTY);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(null);                       // { caseNo, telegramSent, isFacilitator }

  useEffect(() => {
    if (searchParams.get('topic') === 'facilitator') {
      setCatId('facilitator');
      setAnon(false);
    }
  }, [searchParams]);

  const cat = HELP_CATEGORIES.find((c) => c.id === catId) || HELP_CATEGORIES[0];
  const isFacilitator = cat?.kind === 'facilitator';
  const absence = cat?.kind === 'absence';
  const mustName = absence;                                      // the organizers must know who is missing
  const anonymous = !mustName && anon;
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setMsg(''); };

  const selectCategory = (nextId) => {
    setCatId(nextId);
    setMsg('');
    if (nextId === 'facilitator') {
      setAnon(false);
      setSearchParams({ topic: 'facilitator' }, { replace: true });
    } else if (searchParams.get('topic')) {
      setSearchParams({}, { replace: true });
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    const who = profile?.name || guestName.trim();
    if (!anonymous && !who) return setMsg('Write your name, or send the message anonymously.');
    if (isFacilitator && !f.location.trim()) {
      return setMsg('Please write where you are right now so a facilitator can find you.');
    }
    const t = {
      category: cat.id,
      categoryTitle: cat.title,
      anonymous,
      priority: absence ? 'normal' : (isFacilitator ? 'urgent' : f.priority),
      location: absence ? '' : f.location.trim(),
      text: absence
        ? f.reason.trim()
        : (isFacilitator
          ? (f.text.trim() || 'Needs a facilitator to explain a task or activity.')
          : f.text.trim()),
      contact: anonymous ? '' : f.contact.trim(),
      absence: absence ? { reason: f.reason.trim(), comment: f.comment.trim() } : null,
    };
    if (!anonymous) Object.assign(t, { userId: profile?.id || null, userName: who });
    setBusy(true); setMsg('');
    try {
      const res = await createTicket(t, {
        webhookUrl: hubSettings?.notifyWebhookUrl,
        telegramBotToken: hubSettings?.telegramBotToken,
        telegramChatId: hubSettings?.telegramChatId,
      });
      const caseNo = typeof res === 'object' ? res.caseNo : res;
      const telegramSent = typeof res === 'object' ? Boolean(res.telegramSent) : false;
      setSent({ caseNo, telegramSent, isFacilitator });
      setF(EMPTY());
    } catch (err) {
      setMsg(err.message);
    }
    setBusy(false);
  };

  return (
    <>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 flex flex-col gap-5 sm:gap-8">
        <Header back />
        <Banner
          title="Ask the Team"
          cls="bg-cobalt text-white"
          frames={['rescue1', 'rescue3', 'rescue4', 'rescue6', 'rescue7', 'rescue8', 'rescue10', 'rescue5']}
        >
          A question, a problem or a notice for the organizers and facilitators — send it anonymously or with your name. If someone is in danger, call {contacts.emergencyNumber || '112'} first.
        </Banner>

        <section className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-start">
          <div className="lg:col-span-2 box shadow-b8 overflow-hidden">
            <div className={`px-4 py-2.5 sm:py-3 font-mono text-xs sm:text-sm font-bold uppercase flex items-center justify-between gap-2 border-b-[3px] border-ink dark:border-line ${
              isFacilitator ? 'bg-hot text-white' : 'bg-ink dark:bg-[#0D0F14] text-white'
            }`}>
              <span>{isFacilitator ? '🙋 Facilitator Help — Tell Us Where You Are' : 'Message to the organizers'}</span>
            </div>
            {sent ? (
              <div className="p-5 sm:p-6 bg-neon text-ink flex flex-col gap-3 items-start">
                <img
                  src={sent.isFacilitator ? SPRITES.rescue4.src : SPRITES.rescue10.src}
                  alt=""
                  draggable={false}
                  className="w-16 h-16 object-contain mascot-pop drop-shadow-[0_3px_0_rgba(17,17,17,0.22)]"
                />
                <h2 className="text-xl sm:text-2xl font-extrabold uppercase">
                  {sent.isFacilitator ? `Facilitator Pinged! Case #${sent.caseNo}` : `Sent! Case #${sent.caseNo}`}
                </h2>
                <p className="text-sm font-medium">
                  {sent.isFacilitator
                    ? (sent.telegramSent
                      ? 'Your location was sent to the facilitators — stay put, someone is on the way!'
                      : 'The organizers received your request in the live Help Desk and will send a facilitator to you shortly.')
                    : 'The on-duty team has received your message and will react as soon as possible.'}
                </p>
                <button className="btn bg-white text-ink text-xs" onClick={() => setSent(null)}>Send another message</button>
              </div>
            ) : (
              <form onSubmit={submit} className="p-3.5 sm:p-6 bg-paper flex flex-col gap-4 sm:gap-5">
                <div className="flex flex-col gap-2">
                  <span className="font-mono text-xs font-bold uppercase">Category *</span>
                  <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
                    {HELP_CATEGORIES.map((c) => {
                      const active = catId === c.id;
                      return (
                        <button
                          type="button"
                          key={c.id}
                          title={c.title}
                          aria-label={c.title}
                          onClick={() => selectCategory(c.id)}
                          className={`border-2 border-ink rounded-xl px-1 py-1.5 flex flex-col items-center justify-start text-center gap-1 min-w-0 transition-all cursor-pointer ${
                            active ? 'bg-sun text-ink shadow-b4 -translate-y-0.5 ring-2 ring-ink dark:ring-sun ring-offset-1 dark:ring-offset-[#14171F]' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg hover:bg-paper'
                          }`}
                        >
                          {c.sticker ? (
                            <img src={c.sticker} alt="" className="w-10 h-10 sm:w-11 sm:h-11 lg:w-12 lg:h-12 object-contain shrink-0" draggable={false} />
                          ) : (
                            <span className="text-xl leading-none">{c.icon}</span>
                          )}
                          <span
                            lang="en"
                            className="font-sans text-[10px] font-bold leading-[1.12] tracking-tight text-inherit whitespace-normal break-words hyphens-auto w-full"
                          >
                            {c.title}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {cat?.hint && (
                    <div className={`border-2 border-ink rounded-xl px-3 py-2 text-xs font-medium flex items-center gap-2 ${
                      isFacilitator ? 'bg-[#FFE600] text-ink' : 'bg-white dark:bg-[#1B1E26] text-ink dark:text-fg'
                    }`}>
                      {cat.sticker ? (
                        <img src={cat.sticker} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                      ) : (
                        <span className="text-lg leading-none shrink-0">🙋</span>
                      )}
                      <span>
                        <b className="font-extrabold uppercase text-[11px] mr-1.5">{cat.title}:</b>
                        {cat.hint}
                      </span>
                    </div>
                  )}
                </div>

                {/* name / anonymous */}
                <div className="border-[3px] border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-2">
                  {mustName ? (
                    <p className="font-mono text-xs font-bold">For absence notices your name is required — the organizers need to know who is missing.</p>
                  ) : (
                    <div className="flex gap-2 font-mono text-xs font-bold uppercase">
                      <button type="button" onClick={() => setAnon(true)} className={`flex-1 border-[3px] border-ink rounded-lg px-2 py-2 cursor-pointer ${anon ? 'bg-ink dark:bg-sun text-white dark:text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'}`}>🔒 Anonymous</button>
                      <button type="button" onClick={() => setAnon(false)} className={`flex-1 border-[3px] border-ink rounded-lg px-2 py-2 cursor-pointer ${!anon ? 'bg-ink dark:bg-sun text-white dark:text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'}`}>👤 With my name</button>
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
                ) : isFacilitator ? (
                  <div className="flex flex-col gap-4">
                    <L t="Where are you right now? (Room / Hall / Zone) *">
                      <input
                        className="input"
                        required
                        maxLength={80}
                        placeholder="e.g. Main hall by the stage, Room 204, Outside terrace…"
                        value={f.location}
                        onChange={set('location')}
                      />
                    </L>
                    <L t="Which activity / task do you need help with? (optional)">
                      <textarea
                        className="input"
                        rows={3}
                        maxLength={500}
                        placeholder="e.g. Don't understand the rules of Rattie's Secret Deal, or need help with today's session task"
                        value={f.text}
                        onChange={set('text')}
                      />
                    </L>
                    {!anonymous && <L t="Email or WhatsApp — optional"><input className="input" maxLength={60} placeholder="e.g. name@email.com or WhatsApp" value={f.contact} onChange={set('contact')} /></L>}
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <L t="Priority *"><select className="input" value={f.priority} onChange={set('priority')}>{PRIORITIES.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></L>
                    <L t="Current location / room number (optional)"><input className="input" maxLength={60} value={f.location} onChange={set('location')} /></L>
                    <L t="Describe the situation *"><textarea className="input" rows={5} required maxLength={1000} value={f.text} onChange={set('text')} /></L>
                    {!anonymous && <L t="Email or WhatsApp — optional"><input className="input" maxLength={60} placeholder="e.g. name@email.com or WhatsApp" value={f.contact} onChange={set('contact')} /></L>}
                  </div>
                )}

                {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
                <button type="submit" disabled={busy} className="btn bg-hot text-white self-start !px-3.5 !py-2 text-xs sm:text-sm disabled:opacity-50">
                  {busy ? '…' : isFacilitator ? '🙋 Call a Facilitator' : 'Send to the organizers'}
                </button>
              </form>
            )}
          </div>

          <aside className="flex flex-col gap-4">
            <Card title="Emergency & on-duty contacts" cls="bg-white dark:bg-[#1B1E26]">
              <div className="flex items-center gap-3 pb-1">
                <AnimatedMouse
                  frames={['rescue7', 'rescue8', 'rescue9', 'rescue10', 'rescue3', 'rescue4']}
                  speed={850}
                  className="w-14 h-14"
                />
                <span className="font-mono text-xs font-extrabold uppercase text-hot">On-call organizer support</span>
              </div>
              <div>
                <b>{contacts.dutyName || 'Duty coordinator (24/7)'}</b>
                {contacts.dutyPhone && (
                  <>
                    <br />
                    {/[0-9]/.test(contacts.dutyPhone) && !contacts.dutyPhone.includes('XX') ? (
                      <a href={`tel:${contacts.dutyPhone.replace(/\s+/g, '')}`} className="underline font-bold text-ink dark:text-fg">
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
                    Contact: {contacts.telegram}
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
            <Card title="Common requests" cls="bg-sun text-ink"><List mark="✓" items={COMMON_RESOLUTIONS} /></Card>
          </aside>
        </section>
      </div>
    </>
  );
}
