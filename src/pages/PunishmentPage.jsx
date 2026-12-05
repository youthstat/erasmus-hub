import { useEffect, useRef, useState } from 'react';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import { Banner } from '../components/games/RulesBits.jsx';
import PunishmentBoxArt from '../components/punishment/PunishmentBoxArt.jsx';
import { useApp } from '../context/AppContext.jsx';
import { subscribePunishments, subscribeWrittenToday, writePunishment, drawPunishment } from '../firebase/punishment.js';
import { PUNISHMENT_COST, PUNISHMENT_REWARD, PUNISHMENT_MAX_LENGTH, PUNISHMENT_MIN_LENGTH, PUNISHMENT_DAILY_LIMIT } from '../config/settings.js';
import { ERASMUS_PROPS } from '../assets/erasmus/index.js';
import { CUSTOM_STICKERS } from '../assets/custom_stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

// The unfolded paper with the punishment (like the last frame of the storyboard)
function Note({ text }) {
  const size = text.length > 120 ? 'text-sm sm:text-lg' : text.length > 60 ? 'text-base sm:text-xl' : 'text-lg sm:text-3xl';
  return (
    <div className="note-unfold relative w-full max-w-lg mx-auto bg-[#fbf8f1] border-[3px] border-ink rounded-md shadow-b6">
      <div className="absolute inset-2 border-2 border-ink/40 rounded-sm pointer-events-none" />
      <div className="absolute inset-y-2 left-1/2 border-l-2 border-ink/15 pointer-events-none" />
      <div className="absolute inset-x-2 top-1/2 border-t-2 border-ink/10 pointer-events-none" />
      <div className="relative px-5 py-7 sm:px-8 sm:py-10 min-h-[10rem] sm:min-h-[11rem] flex items-center justify-center text-center">
        <p className={`${size} font-extrabold uppercase leading-snug -rotate-1 max-w-full`}>{text}</p>
      </div>
    </div>
  );
}

export default function PunishmentPage() {
  const { profile, openAccount } = useApp();
  const [papers, setPapers] = useState([]);
  const [text, setText] = useState('');
  const [fold, setFold] = useState(false);               // the writing paper folds up
  const [lid, setLid] = useState(0);
  const [flight, setFlight] = useState(null);
  const [flightKey, setFlightKey] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [thud, setThud] = useState(0);
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState(false);
  const [note, setNote] = useState(null);                // { id, text } the paper that is open now
  const [today, setToday] = useState(0);              // written today (limit per day)
  const [msg, setMsg] = useState('');
  const [okMsg, setOkMsg] = useState('');
  const timers = useRef([]);
  const noteRef = useRef(null);
  const { setError } = useApp();

  useEffect(() => subscribePunishments(setPapers, (e) => setError(e.message)), [setError]);
  useEffect(() => (profile ? subscribeWrittenToday(profile.id, setToday, (e) => setError(e.message)) : (setToday(0), undefined)), [profile?.id, setError]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms, fn) => { timers.current.push(setTimeout(fn, ms)); };

  const inBox = papers.filter((p) => !p.drawn).length;
  const mine = profile ? papers.filter((p) => p.userId === profile.id).length : 0;
  const taken = profile ? papers.filter((p) => p.drawnBy === profile.id).sort((a, b) => (b.drawnAt?.seconds || 0) - (a.drawnAt?.seconds || 0)) : [];
  const score = profile?.score ?? 0;

  const openLid = (t0 = 0) => { later(t0, () => setLid(1)); later(t0 + 110, () => setLid(2)); later(t0 + 220, () => setLid(3)); return t0 + 330; };
  const closeLid = (t0 = 0) => {
    later(t0, () => setLid(2)); later(t0 + 110, () => setLid(1)); later(t0 + 220, () => { setLid(0); setPulse((p) => p + 1); setThud((t) => t + 1); });
    return t0 + 330;
  };

  /* ---- write: the paper folds, flies into the box, the lid closes ---- */
  const write = async (e) => {
    e.preventDefault();
    if (!profile) return openAccount(null);
    setMsg(''); setOkMsg('');
    if (text.trim().length < PUNISHMENT_MIN_LENGTH) return setMsg(`Write at least ${PUNISHMENT_MIN_LENGTH} characters.`);
    if (today >= PUNISHMENT_DAILY_LIMIT) return setMsg(`You can write only ${PUNISHMENT_DAILY_LIMIT} punishments a day. Come back tomorrow!`);
    setBusy(true);
    try { await writePunishment(profile, text); } catch (err) { setMsg(err.message); setBusy(false); return; }
    setFold(true);
    later(800, () => { setFold(false); setText(''); });
    const t = openLid(500);
    later(t, () => { setFlight('in'); setFlightKey((k) => k + 1); });
    later(t + 950, () => setFlight(null));
    const end = closeLid(t + 950);
    later(end + 150, () => { setBusy(false); setOkMsg(`Thrown into the box! +${PUNISHMENT_REWARD} ${PUNISHMENT_REWARD === 1 ? 'point' : 'points'} (+${PUNISHMENT_REWARD * 100} Outfit Coins) added!`); });
  };

  /* ---- draw: warning first, then the lid opens and one paper comes out and unfolds ---- */
  const askDraw = () => {
    setMsg(''); setOkMsg('');
    if (!profile) return openAccount(null);
    if (busy) return;
    if (!inBox) return setMsg('The box is empty. Write the first punishment!');
    setWarn(true);
  };
  const confirmDraw = async () => {
    setWarn(false); setBusy(true); setNote(null);
    let got;
    try { got = await drawPunishment(profile); } catch (err) { setMsg(err.message); setBusy(false); return; }
    const t = openLid(0);
    later(t, () => { setFlight('out'); setFlightKey((k) => k + 1); });
    later(t + 900, () => { setFlight(null); setNote(got); setBusy(false); setTimeout(() => noteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); });
  };
  const closeNote = (then) => {
    setNote(null); setBusy(true);
    const end = closeLid(0);
    later(end + 150, () => { setBusy(false); if (then) then(); });
  };

  return (
    <>
      <Marquee className="bg-hot text-white" items={['PUNISHMENT BOX', 'WRITE · THROW · DRAW', `EVERY DRAW COSTS ${PUNISHMENT_COST} POINTS`]} />
      <div className="max-w-6xl mx-auto px-3 sm:px-6 lg:px-8 py-5 flex flex-col gap-6">
        <Header back />
        <Banner title="Punishment box" cls="bg-[#FF94B8] text-ink" frames={['guilty1', 'guilty2', 'guilty3', 'guilty4']}>
          Write a punishment on a paper and throw it into the box. Dare to press the box — and you will pull out a paper written by somebody else.
        </Banner>

        <section className="grid grid-cols-3 gap-2 sm:gap-3">
          <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 bg-neon p-2 sm:p-3"><div className="font-mono text-[9px] sm:text-[11px] font-bold uppercase">Write one</div><div className="text-sm sm:text-xl font-extrabold my-0.5">+{PUNISHMENT_REWARD} {PUNISHMENT_REWARD === 1 ? 'PT' : 'PTS'}</div><div className="font-mono text-[9px] sm:text-[11px] leading-tight">max {PUNISHMENT_DAILY_LIMIT}/day</div></div>
          <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 bg-hot text-white p-2 sm:p-3"><div className="font-mono text-[9px] sm:text-[11px] font-bold uppercase">Draw one</div><div className="text-sm sm:text-xl font-extrabold my-0.5">−{PUNISHMENT_COST} PTS</div><div className="font-mono text-[9px] sm:text-[11px] leading-tight">per paper</div></div>
          <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 bg-white p-2 sm:p-3"><div className="font-mono text-[9px] sm:text-[11px] font-bold uppercase">Anonymous</div><div className="text-sm sm:text-xl font-extrabold my-0.5">Secret</div><div className="font-mono text-[9px] sm:text-[11px] leading-tight">hidden author</div></div>
        </section>

        {!profile && (
          <div className="box p-3.5 sm:p-4 flex flex-col gap-2.5 items-start">
            <p className="text-xs sm:text-sm font-medium">Sign in to write punishments and to draw them — your rating is changed automatically.</p>
            <button className="btn bg-neon !px-3 !py-1.5 text-xs" onClick={() => openAccount(null)}>Sign in / Register</button>
          </div>
        )}

        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-start">
          {/* write */}
          <form onSubmit={write} className="flex flex-col gap-2.5">
            <h2 className="text-sm sm:text-base font-extrabold uppercase">1 · Write a punishment</h2>
            <div className={`relative bg-[#fbf8f1] border-[2.5px] sm:border-[3px] border-ink rounded-md shadow-b4 p-2.5 sm:p-3.5 -rotate-1 origin-center ${fold ? 'note-fold' : ''}`}>
              <div className="absolute inset-1.5 border-2 border-ink/30 rounded-sm pointer-events-none" />
              <textarea className="relative w-full bg-transparent font-extrabold uppercase text-xs sm:text-sm leading-snug resize-none focus:outline-none placeholder:text-[11px] placeholder:font-semibold placeholder:normal-case placeholder:text-ink/40 p-1.5 sm:p-2"
                rows={3} maxLength={PUNISHMENT_MAX_LENGTH} disabled={busy || !profile} value={text}
                placeholder="e.g. Sing the chorus of any song in the middle of the room"
                onChange={(e) => { setText(e.target.value); setMsg(''); setOkMsg(''); }} />
              <div className="relative text-right font-mono text-[10px] text-mute px-2">{text.length} / {PUNISHMENT_MAX_LENGTH}</div>
            </div>
            <p className="text-[11px] sm:text-xs font-medium">Keep it funny and kind: something that can be done right here, in front of everybody. No humiliation, nothing dangerous.</p>
            {msg && <p className="font-mono text-xs font-bold text-hot">{msg}</p>}
            {okMsg && <p className="border-[2.5px] border-ink rounded-xl bg-neon px-3 py-2 text-xs font-bold shadow-b4">✓ {okMsg}</p>}
            <button type="submit" disabled={busy || !profile || !text.trim() || today >= PUNISHMENT_DAILY_LIMIT} className="btn bg-neon !px-3 !py-1.5 text-xs self-start disabled:opacity-50 inline-flex items-center gap-1.5">
              <img src={CUSTOM_STICKERS.badgeEnvelope} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
              <span>Fold &amp; throw into the box (+{PUNISHMENT_REWARD})</span>
            </button>
            {profile && <p className="font-mono text-[11px] font-bold">Written today: {Math.min(today, PUNISHMENT_DAILY_LIMIT)} of {PUNISHMENT_DAILY_LIMIT}{today >= PUNISHMENT_DAILY_LIMIT ? ' — the limit is reached, come back tomorrow' : ''} · in total: {mine}</p>}
          </form>

          {/* box */}
          <div className="flex flex-col gap-1.5 sm:gap-2 items-stretch">
            <h2 className="text-sm sm:text-base font-extrabold uppercase">2 · Draw a punishment</h2>
            <div key={thud} className={thud ? 'pb-thud' : ''}>
              <PunishmentBoxArt lid={lid} flight={flight} flightKey={flightKey} pulse={pulse} onClick={askDraw} disabled={busy} />
            </div>
            <div className="text-center font-mono text-xs font-bold">{inBox} {inBox === 1 ? 'paper' : 'papers'} in the box</div>
            <button className="btn bg-hot text-white !px-3 !py-1.5 text-xs self-center disabled:opacity-50" disabled={busy || (!!profile && !inBox)} onClick={askDraw}>
              <img src={ERASMUS_PROPS.dice} alt="" className="w-4 h-4 object-contain" draggable={false} />
              <span>Get a punishment (−{PUNISHMENT_COST} PTS)</span>
            </button>
            <p className="text-center text-[11px] text-mute font-mono">You can also press the box itself.</p>
          </div>
        </section>

        {/* the open paper */}
        {note && (
          <section ref={noteRef} className="flex flex-col gap-4 items-center">
            <div className="font-mono text-xs font-bold uppercase text-hot">Your punishment</div>
            <Note text={note.text} />
            <div className="flex flex-wrap justify-center gap-2.5">
              <button className="btn bg-white !px-3.5 !py-1.5 text-xs sm:text-sm" disabled={busy} onClick={() => closeNote()}>Close the paper</button>
              <button className="btn bg-hot text-white !px-3.5 !py-1.5 text-xs sm:text-sm" disabled={busy} onClick={() => closeNote(() => setWarn(true))}>Take another (−{PUNISHMENT_COST} PTS)</button>
            </div>
          </section>
        )}

        {profile && taken.length > 0 && (
          <section className="box overflow-hidden">
            <div className="bg-paper border-b-[3px] border-ink px-4 py-3 font-mono font-bold uppercase">Punishments you have drawn · {taken.length}</div>
            <ul className="divide-y-2 divide-ink/15">
              {taken.map((p) => <li key={p.id} className="px-4 py-3 font-bold uppercase text-xs sm:text-sm leading-snug">{p.text}</li>)}
            </ul>
          </section>
        )}
      </div>
      <Marquee className="bg-sun text-ink" items={['WRITE SOMETHING FUNNY', 'ONE PAPER AT A TIME', 'FACE YOUR PUNISHMENT']} />

      {/* big red warning */}
      {warn && (
        <div role="alertdialog" aria-modal="true" className="fixed inset-0 z-50 bg-ink/80 flex items-center justify-center p-4" onClick={() => setWarn(false)}>
          <div className="max-w-lg w-full border-4 border-ink rounded-2xl bg-hot text-white shadow-b8 p-6 sm:p-8 text-center" onClick={(e) => e.stopPropagation()}>
            <img src={V2_STICKERS.uiWarning} alt="" className="w-12 h-12 mx-auto object-contain" draggable={false} />
            <h2 className="text-2xl sm:text-4xl font-extrabold uppercase leading-none mt-2">Warning!</h2>
            <p className="text-xl sm:text-3xl font-extrabold uppercase mt-2.5">−{PUNISHMENT_COST} points</p>
            <p className="mt-2.5 text-sm sm:text-base font-bold">Taking a punishment takes {PUNISHMENT_COST} points from your rating. You pay even if you do not like the paper. This cannot be undone.</p>
            <p className="mt-2 font-mono text-sm font-bold">Your rating: {score} → {score - PUNISHMENT_COST} PTS</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2.5">
              <button className="btn bg-white text-ink !px-3.5 !py-1.5 text-xs sm:text-sm" onClick={() => setWarn(false)}>Cancel</button>
              <button className="btn bg-ink text-white !px-3.5 !py-1.5 text-xs sm:text-sm" onClick={confirmDraw}>I understand — take it (−{PUNISHMENT_COST})</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
