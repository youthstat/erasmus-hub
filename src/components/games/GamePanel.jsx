import { useState } from 'react';
import { Link } from 'react-router-dom';
import * as games from '../../firebase/games.js';
import { isJoined } from '../../firebase/games.js';
import { useGame } from '../../hooks/useGame.js';
import { useApp } from '../../context/AppContext.jsx';
import { KILL_MOODS, KILL_STORY_MAX, SF_PROFILE_BONUS } from '../../config/settings.js';
import { MOUSE_STICKERS } from '../../assets/mouse_stickers/index.js';

// Secret friend: two doors — the profile of my person, and my own profile (a detailed one gives points once)
function SfProfileCard({ me }) {
  const got = !!me?.profileBonus;
  return (
    <div className={`border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl shadow-b4 p-3.5 sm:p-4 flex flex-col items-start gap-2.5 sm:gap-3 ${got ? 'bg-white dark:bg-[#1B1E26]' : 'bg-sun text-ink'}`}>
      <div className="min-w-0 w-full">
        <div className="font-mono text-[10px] sm:text-xs font-bold uppercase">Your profile for your secret friend</div>
        <p className="font-bold text-xs sm:text-base leading-snug mt-0.5">{got ? `✓ Profile saved — +${SF_PROFILE_BONUS} PTS received.` : `Fill in your profile — get +${SF_PROFILE_BONUS} PTS.`}</p>
        <p className="text-[11px] sm:text-sm font-medium leading-snug mt-0.5">What you like, hobbies, allergies, a photo — plus your secret chat with the person giving you gifts.</p>
      </div>
      <Link to="/secret-friend/my-profile" className="btn bg-ink dark:bg-[#232732] text-white !px-3.5 !py-1.5 text-[11px] sm:text-xs self-start">{got ? 'Edit my profile' : 'Fill in my profile'} →</Link>
    </div>
  );
}

const COPY = {
  sf: {
    title: 'Secret friend',
    joinBtn: 'Join the Secret friend game',
    joined: 'You are in the game! Now find out whose secret friend you are.',
    getBtn: 'Show me who I am secret friend of',
    resultLabel: 'You are the secret friend of',
    hint: 'This is the person you secretly take care of. Do not tell anyone. You can always come back here and see this name again.',
  },
  kg: {
    title: 'Killer game',
    joinBtn: 'Join the Killer game',
    joined: 'You are in the game! Now find out who your victim is and which object you get.',
    getBtn: 'Show me my victim and object',
    resultLabel: 'Your victim (the person you must trick) is',
    hint: 'Do not show this to anyone. You can always come back here and see your current victim and object again.',
  },
};

export default function GamePanel({ game }) {
  const c = COPY[game];
  const { isAdmin, profile, openAccount, homeHidden, setHomeHidden } = useApp();
  const { players, byId, playing, dead, nameOf, countryOfId, revealOpen } = useGame(game);
  const [item, setItem] = useState('');
  const [msg, setMsg] = useState('');
  const [notice, setNotice] = useState('');
  const [adminBanner, setAdminBanner] = useState('');
  const [adminBusy, setAdminBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [killOpen, setKillOpen] = useState(false);      // the short "how did it go" form before the next victim
  const [story, setStory] = useState('');
  const [mood, setMood] = useState('');

  const me = profile ? byId.get(profile.id) : null;
  const isDemoAccount = !!(profile?.isDemo || me?.isDemo);
  const enrolled = !!profile && (playing.some((u) => u.id === profile.id) || isDemoAccount);
  const joined = isJoined(me);
  const revealed = !!(me?.targetId && me.revealed !== false);
  const canReveal = revealOpen || isDemoAccount;
  const realPlayingIds = playing.filter((u) => !u.isDemo).map((u) => u.id);
  const pageHidden = Boolean(homeHidden?.[game === 'sf' ? 'secret-friend' : 'killer-game']);

  const toggleOpenForAll = async () => {
    setMsg('');
    setAdminBusy(true);
    try {
      const nextOpen = !revealOpen;
      await games.setGameRevealOpen(game, nextOpen, { userIds: realPlayingIds, nameOf, countryOfId });
      if (nextOpen && pageHidden && typeof setHomeHidden === 'function') {
        await setHomeHidden(game === 'sf' ? 'secret-friend' : 'killer-game', false);
      }
      const txt = nextOpen
        ? `${c.title} is now OPEN for all participants! Pre-calculated names can be revealed.`
        : `${c.title} reveal is now LOCKED for participants.`;
      setAdminBanner(txt);
      setTimeout(() => setAdminBanner((cur) => (cur === txt ? '' : cur)), 5000);
    } catch (err) {
      setMsg(err.message);
    } finally {
      setAdminBusy(false);
    }
  };
  const aliveCount = playing.filter((u) => !dead.has(u.id)).length;
  const joinedCount = players.filter(isJoined).length;

  const run = async (fn) => {
    setMsg('');
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      setMsg(err.message);
    }
    setBusy(false);
  };
  const join = (e) => { e.preventDefault(); run(() => games.joinGame(game, profile.id, item)); };
  const getName = () => run(async () => { await games.claimResult(game, profile.id, playing.map((u) => u.id), nameOf, countryOfId); setNotice(''); });
  const finishKill = () => run(async () => {
    const victim = nameOf(me.targetId);
    const hasStory = story.trim().length > 0 || !!mood;
    await games.killPlayer(me.targetId, profile.id, nameOf, hasStory ? { text: story, difficulty: mood } : null);
    setKillOpen(false); setStory(''); setMood('');
    setNotice(`${victim} is eliminated. Their contract is now yours — your next victim is shown below.`);
  });
  const toBoard = () => document.getElementById('board')?.scrollIntoView({ behavior: 'smooth' });

  const Err = () => msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>;

  // who is this person? name + country, and where to look them up
  const WhoIs = () => (
    <div className="mt-1 font-mono text-sm font-bold">
      {countryOfId(me.targetId) && <span>from {countryOfId(me.targetId)}</span>}
      <div className="font-normal text-xs mt-1 opacity-90">
        Do not know them yet?{' '}
        {game === 'kg'
          ? <button type="button" className="underline font-bold" onClick={toBoard}>See all players below</button>
          : <Link to="/leaderboard" className="underline font-bold">See all participants</Link>}
      </div>
    </div>
  );

  return (
    <section className="box shadow-b8 overflow-hidden" id="play">
      <div className="bg-ink dark:bg-[#0D0F14] text-white px-3.5 sm:px-5 py-2.5 sm:py-3 flex items-center justify-between gap-2 border-b-[3px] border-ink dark:border-line">
        <span className="min-w-0 break-words text-sm sm:text-lg font-extrabold uppercase leading-tight">{c.title} — {profile ? `playing as ${profile.name}` : 'sign in to play'}</span>
        <span className="font-mono text-[11px] sm:text-xs font-bold uppercase text-sun shrink-0 whitespace-nowrap">{joinedCount}/{playing.length} joined</span>
      </div>

      {isAdmin && (
        <div className={`border-b-[3px] border-ink dark:border-line px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 ${revealOpen && !pageHidden ? 'bg-[#E9FFE9]' : 'bg-[#FFF4B8]'}`}>
          <div className="min-w-0">
            <div className="font-mono text-[10px] sm:text-xs font-extrabold uppercase text-ink leading-snug">
              {revealOpen
                ? `🔓 Admin: ${c.title} reveal is OPEN for everyone`
                : `🔒 Admin: ${c.title} reveal is LOCKED for participants`}
              {pageHidden && ' · ⚠ Tab is hidden on Home'}
            </div>
            {adminBanner && (
              <div className="font-mono text-[10px] sm:text-xs font-bold text-[#146534] mt-0.5">
                ✓ {adminBanner}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={adminBusy}
              onClick={toggleOpenForAll}
              className={`btn !px-2.5 !py-1 text-[10px] sm:text-xs disabled:opacity-50 ${revealOpen ? 'bg-hot text-white' : 'bg-neon text-ink'}`}
            >
              {adminBusy
                ? '… Updating'
                : revealOpen
                  ? '🔒 Lock game reveal'
                  : `🔓 Open ${c.title} for everyone`}
            </button>
            <Link
              to={`/admin?w=${game}`}
              className="btn bg-white text-ink !px-2.5 !py-1 text-[10px] sm:text-xs"
            >
              ⚙ Manage
            </Link>
          </div>
        </div>
      )}

      <div className="p-3 sm:p-6 bg-paper">
        {!profile && (
          <div className="max-w-xl mx-auto text-center items-center flex flex-col gap-3">
            <p className="text-xs sm:text-base font-medium">To play you need your account. Sign in (or register once) — your name will be used automatically, nothing else to type.</p>
            <button className="btn bg-neon text-ink self-center !px-3.5 !py-1.5 text-xs" onClick={() => openAccount(null)}>Sign in / Register</button>
          </div>
        )}

        {profile && !enrolled && (
          <p className="max-w-xl mx-auto text-center font-mono text-sm">You are not enabled for this game. Ask the organizers to add you.</p>
        )}

        {/* killed */}
        {enrolled && game === 'kg' && me?.dead && (
          <div className="max-w-xl mx-auto text-center border-[3px] border-ink rounded-xl shadow-b6 p-6 bg-ink text-white">
            <div className="text-2xl sm:text-3xl font-extrabold uppercase line-through decoration-hot decoration-[5px] break-words">{profile.name}</div>
            <div className="mt-3 text-xl font-extrabold uppercase text-hot">You have been killed</div>
            <p className="mt-2 text-sm">Smile, admit defeat and congratulate your killer. Your contract and object have passed to them.</p>
          </div>
        )}

        {/* 1. join */}
        {enrolled && !me?.dead && !joined && (
          <form onSubmit={join} className="max-w-xl mx-auto flex flex-col gap-4">
            <p className="font-medium text-center">You are signed in as <b>{profile.name}</b>.</p>
            {game === 'kg' && (
              <label className="flex flex-col gap-1 font-mono text-xs font-bold uppercase">Your object (safe everyday item)
                <input className="input" required maxLength={40} placeholder="pen, fork, apple, badge…" value={item} onChange={(e) => setItem(e.target.value)} />
                <span className="normal-case font-normal text-mute">This object will be given to ANOTHER player to “kill” their victim with — objects are mixed randomly, you will never get your own, and it has nothing to do with the victim’s name. No knives or dangerous things!</span>
              </label>
            )}
            {game === 'sf' && <p className="border-[3px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] px-4 py-3 text-sm font-bold shadow-b2 text-center">After joining you can fill in your own profile for your secret friend (optional) — a detailed profile gives +{SF_PROFILE_BONUS} PTS.</p>}
            <Err />
            <button type="submit" disabled={busy} className="btn bg-neon text-ink self-center !px-3.5 !py-1.5 text-xs sm:text-sm disabled:opacity-50">{busy ? '…' : c.joinBtn}</button>
          </form>
        )}

        {/* 2. joined, nothing drawn/revealed yet */}
        {enrolled && !me?.dead && joined && !revealed && !(game === 'kg' && aliveCount <= 1 && playing.length > 1) && (
          <div className="max-w-xl mx-auto text-center items-center flex flex-col gap-3 sm:gap-4">
            <span className="tag bg-neon text-ink shadow-b4 -rotate-1 self-center text-xs sm:text-sm px-3 py-1">✓ {profile.name}</span>
            <h3 className="text-base sm:text-2xl font-extrabold uppercase leading-tight">{c.joined}</h3>
            {notice && <p className="font-bold text-xs sm:text-base">{notice}</p>}
            {game === 'sf' && <div className="w-full text-left"><SfProfileCard me={me} /></div>}
            <Err />
            {canReveal ? (
              <button className="btn bg-sun text-ink self-center !px-3.5 !py-1.5 text-[11px] sm:text-xs disabled:opacity-50" disabled={busy} onClick={getName}>
                {busy ? '…' : c.getBtn} →
              </button>
            ) : (
              <div className="w-full border-[2.5px] sm:border-[3px] border-ink dark:border-line rounded-xl bg-[#FFF4B8] px-3.5 py-2.5 shadow-b4 text-center">
                <div className="font-mono text-xs sm:text-sm font-extrabold uppercase text-ink">
                  🔒 Waiting for organizers to open {c.title}
                </div>
              </div>
            )}
          </div>
        )}

        {/* last survivor */}
        {enrolled && game === 'kg' && !me?.dead && joined && !revealed && aliveCount <= 1 && playing.length > 1 && (
          <div className="max-w-xl mx-auto text-center border-[3px] border-ink dark:border-line rounded-xl shadow-b6 p-6 bg-sun text-ink">
            <div className="text-2xl font-extrabold uppercase">🏆 You are the last survivor</div>
            <p className="mt-2 font-bold">You are the Master Killer! Tell the organizers.</p>
          </div>
        )}

        {/* 3. result */}
        {enrolled && !me?.dead && joined && revealed && (
          <div className="max-w-xl mx-auto flex flex-col gap-3.5">
            {notice && <p className="border-[3px] border-ink dark:border-line rounded-xl bg-neon text-ink px-4 py-3 font-bold shadow-b4 text-center">{notice}</p>}
            <div className="border-[3px] border-ink dark:border-line rounded-xl shadow-b6 p-5 sm:p-6 text-center relative bg-[#fbf8f1] text-ink">
              <div className={`absolute inset-2 border-2 rounded-lg pointer-events-none ${game === 'sf' ? 'border-[#DCD0FF]' : 'border-hot/35'}`} />
              <div className="relative">
                <img
                  src={game === 'sf' ? MOUSE_STICKERS.mouseLoveNote : MOUSE_STICKERS.mouseCool}
                  alt=""
                  className="w-12 h-12 object-contain mx-auto mb-1.5"
                  draggable={false}
                />
                <div className="font-mono text-[11px] font-bold uppercase opacity-75">{c.resultLabel}</div>
                <div className="text-2xl sm:text-3xl font-extrabold uppercase break-words mt-1">{nameOf(me.targetId)}</div>
                <WhoIs />
                {game === 'sf' && (
                  <div className="mt-3.5 pt-3 border-t-2 border-ink/15 flex flex-col items-center gap-2">
                    <div className="text-xs sm:text-sm font-medium text-ink/85">Open {nameOf(me.targetId)}’s dossier (wishlist, allergies &amp; secret chat).</div>
                    <Link to="/secret-friend/buddy" className="btn bg-[#DCD0FF] hover:bg-[#CEC0FF] text-ink !px-3 !py-1.5 text-xs self-center">
                      Open dossier →
                    </Link>
                  </div>
                )}
                {game === 'kg' && (
                  <div className="mt-3.5 pt-3 border-t-2 border-ink/15">
                    <div className="font-mono text-[11px] font-bold uppercase opacity-75">Object to use on your victim</div>
                    <div className="text-xl sm:text-3xl font-extrabold uppercase break-words text-hot mt-0.5">{me.itemText}</div>
                  </div>
                )}
              </div>
            </div>
            {game === 'kg' && !killOpen && (
              <div className="border-[3px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] p-3.5 sm:p-4 shadow-b4 flex flex-col gap-2.5">
                <p className="text-xs sm:text-sm font-bold">⚠ Press this button ONLY after you have really killed your victim — they must have touched the object themselves and admitted it.</p>
                <button className="btn bg-hot text-white !px-3.5 !py-1.5 text-xs self-start" onClick={() => { setMsg(''); setKillOpen(true); }}>I killed my victim</button>
              </div>
            )}
            {game === 'kg' && killOpen && (
              <div className="border-[3px] border-ink dark:border-line rounded-xl bg-white dark:bg-[#1B1E26] shadow-b6 overflow-hidden">
                <div className="bg-hot text-white px-4 py-3 font-mono text-xs font-bold uppercase">Victim: {nameOf(me.targetId)} · one last step</div>
                <div className="p-4 flex flex-col gap-3">
                  <h3 className="text-lg font-extrabold uppercase leading-tight">How did it go?</h3>
                  <p className="text-xs sm:text-sm font-medium">Optionally tell us how it went or pick a mouse mood, then press Confirm to get your next victim.</p>
                  <div className="flex flex-wrap gap-2">
                    {KILL_MOODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMood(mood === m.id ? '' : m.id)}
                        className={`tag text-xs sm:text-sm px-2.5 py-1 inline-flex items-center gap-1.5 cursor-pointer ${mood === m.id ? 'bg-neon text-ink ring-2 ring-ink dark:ring-sun' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg hover:bg-paper'}`}
                      >
                        {m.sticker && <img src={m.sticker} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />}
                        <span>{m.label}</span>
                      </button>
                    ))}
                  </div>
                  <textarea className="input !shadow-none" rows={3} maxLength={KILL_STORY_MAX} placeholder="Optional: the hardest or funniest moment…" value={story} onChange={(e) => setStory(e.target.value)} />
                  <div className="font-mono text-[11px] text-mute text-right">{story.length} / {KILL_STORY_MAX}</div>
                  <Err />
                  <div className="flex flex-wrap items-center gap-3">
                    <button className="btn bg-neon text-ink disabled:opacity-50" disabled={busy} onClick={finishKill}>{busy ? '…' : 'Confirm'}</button>
                    <button className="font-mono text-xs underline disabled:opacity-50" disabled={busy} onClick={() => setKillOpen(false)}>Cancel — I have not killed yet</button>
                  </div>
                  <p className="font-mono text-[11px] text-mute">If you write a story, it is shown on the board without your name. Leaving it empty is completely fine.</p>
                </div>
              </div>
            )}
            <p className="text-sm font-medium">{c.hint}</p>
            {game === 'sf' && <SfProfileCard me={me} />}
          </div>
        )}
      </div>
    </section>
  );
}
