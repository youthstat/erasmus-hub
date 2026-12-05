import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import { Avatar, Win } from '../components/games/SfParts.jsx';
import { ChatFromFriend, ChatRules } from '../components/games/SecretChat.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useGame } from '../hooks/useGame.js';
import { isJoined, saveSfProfile } from '../firebase/games.js';
import { SF_PROFILE_FIELDS, SF_PROFILE_BONUS, SF_PROFILE_MAX } from '../config/settings.js';
import { HUB_STICKERS } from '../assets/stickers/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

// My own page for my secret friend + dedicated Secret friend chat tab.
export default function SfProfilePage() {
  const { profile, openAccount } = useApp();
  const { byId, countryOfId } = useGame('sf');
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(tabParam === 'chat' ? 'chat' : 'profile');
  const [form, setForm] = useState({ drinks: '', hobbies: '', wishlist: '', allergies: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [ok, setOk] = useState('');
  const loaded = useRef(false);

  useEffect(() => {
    if (tabParam === 'chat' || tabParam === 'profile') {
      setActiveTab(tabParam);
    }
  }, [tabParam]);

  const selectTab = (next) => {
    setActiveTab(next);
    setSearchParams(next === 'chat' ? { tab: 'chat' } : {});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const me = profile ? byId.get(profile.id) : null;

  useEffect(() => {
    if (me && !loaded.current) { loaded.current = true; setForm((f) => ({ ...f, ...(me.profile || {}) })); }
  }, [me]);

  const got = !!me?.profileBonus;
  const set = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setOk(''); setMsg(''); };
  const save = async () => {
    setBusy(true); setMsg(''); setOk('');
    try {
      const { bonus } = await saveSfProfile(profile.id, form);
      setOk(bonus ? `Saved! +${SF_PROFILE_BONUS} points added to your rating!` : 'Saved. Your secret friend sees it now.');
    } catch (err) { setMsg(err.message); }
    setBusy(false);
  };

  return (
    <>
      <Marquee className="bg-sun text-ink" items={['MY SECRET FRIEND PROFILE', 'FILL IT IN · PRESS SAVE', `GET +${SF_PROFILE_BONUS} POINTS ONCE`]} />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-4">
        <Header back />
        {!profile && <div className="box p-6 flex flex-col gap-3 items-start"><p className="font-medium">Sign in to fill in your profile.</p><button className="btn bg-neon" onClick={() => openAccount(null)}>Sign in / Register</button></div>}
        {profile && !isJoined(me) && <div className="box p-6 flex flex-col gap-3 items-start"><p className="font-medium">Join the Secret friend game first — then you can fill in your profile.</p><Link to="/secret-friend" className="btn bg-neon">← Secret friend page</Link></div>}
        {profile && isJoined(me) && (
          <>
            {/* Top Tabs: Profile | Secret friend chat */}
            <div className="flex items-stretch gap-2">
              <button
                type="button"
                onClick={() => selectTab('profile')}
                className={`shrink-0 border-[3px] border-ink rounded-xl px-3 sm:px-5 py-2 font-mono text-[11px] sm:text-sm font-extrabold uppercase whitespace-nowrap cursor-pointer transition text-center ${
                  activeTab === 'profile' ? 'bg-sun text-ink shadow-b4 -translate-y-0.5' : 'bg-white text-ink hover:bg-paper'
                }`}
              >
                Profile
              </button>
              <button
                type="button"
                onClick={() => selectTab('chat')}
                className={`flex-1 min-w-0 border-[3px] border-ink rounded-xl px-2.5 sm:px-4 py-2 font-mono text-[11px] sm:text-sm font-extrabold uppercase whitespace-nowrap cursor-pointer transition text-center ${
                  activeTab === 'chat' ? 'bg-[#FFF6D6] text-ink shadow-b4 -translate-y-0.5' : 'bg-white text-ink hover:bg-paper'
                }`}
              >
                Secret friend chat
              </button>
            </div>

            {activeTab === 'profile' ? (
              <div className="flex flex-col gap-4">
                <div className={`border-[3px] border-ink rounded-xl shadow-b6 p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 ${got ? 'bg-neon' : 'bg-sun'}`}>
                  <div>
                    <div className="font-mono text-[11px] font-bold uppercase">{got ? 'Profile saved' : 'Bonus'}</div>
                    <h1 className="text-base sm:text-xl font-extrabold uppercase leading-tight">{got ? `✓ You got +${SF_PROFILE_BONUS} points` : `Fill in your profile — get +${SF_PROFILE_BONUS} points`}</h1>
                    <p className="text-xs sm:text-sm font-bold mt-1 max-w-2xl">
                      {got
                        ? 'Thank you! Your secret friend can now surprise you the right way. You can still edit everything.'
                        : `Fill in your profile and press “Save profile” — you automatically get +${SF_PROFILE_BONUS} points once!`}
                    </p>
                  </div>
                </div>

                <Win title="VISIBLE ONLY TO YOUR SECRET FRIEND">
                  <div className="p-3.5 sm:p-5 bg-paper flex flex-col gap-3.5">
                    <div className="border-[3px] border-ink rounded-xl shadow-b4 bg-sun p-3 sm:p-4 flex flex-wrap items-center gap-3.5">
                      <Link to="/mouse-avatar" title="Customize my mouse" className="shrink-0 block hover:scale-105 transition-transform">
                        <Avatar user={profile} photoSprite={profile?.photoSprite} name={profile.name} />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-lg sm:text-xl font-extrabold uppercase leading-none break-words">{profile.name}</h2>
                        {countryOfId(profile.id) && <div className="font-mono text-xs sm:text-sm font-bold mt-1">from {countryOfId(profile.id)}</div>}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Link
                            to="/mouse-avatar"
                            title="Customize my mouse"
                            aria-label="Customize my mouse"
                            className="btn bg-[#DCD0FF] hover:bg-[#CEC0FF] text-ink !px-2.5 !py-1.5 text-[11px] sm:text-xs inline-flex items-center gap-1.5"
                          >
                            <img src={HUB_STICKERS.wardrobeBanner} alt="" className="w-4 h-4 sm:w-5 sm:h-5 object-contain shrink-0" draggable={false} />
                            <span>Customize mouse</span>
                          </Link>
                        </div>
                      </div>
                    </div>

                    {SF_PROFILE_FIELDS.map((f, i) => (
                      <div key={f.id} className={`border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 p-3 sm:p-3.5 flex flex-col gap-1.5 ${f.danger ? 'bg-hot/12' : 'bg-white'}`}>
                        <label className="font-mono text-[11px] sm:text-xs font-bold uppercase flex items-center gap-2" htmlFor={`sf-${f.id}`}>
                          <span className="shrink-0">{String(i + 1).padStart(2, '0')} //</span>
                          {f.sticker ? (
                            <img src={f.sticker} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
                          ) : (
                            <span aria-hidden="true">{f.icon}</span>
                          )}
                          <span>{f.title}</span>
                        </label>
                        <textarea id={`sf-${f.id}`} className="input !shadow-none text-xs sm:text-sm" rows={2} maxLength={SF_PROFILE_MAX} placeholder={f.ph} value={form[f.id] || ''} onChange={(e) => set(f.id, e.target.value)} />
                        <div className="font-mono text-[10px] text-mute text-right">{(form[f.id] || '').length} / {SF_PROFILE_MAX}</div>
                      </div>
                    ))}

                    {msg && <p className="font-mono text-sm font-bold text-hot">{msg}</p>}
                    {ok && <p className="border-[3px] border-ink rounded-xl bg-neon px-4 py-2.5 text-sm font-bold shadow-b4">{ok}</p>}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button className="btn bg-sun !px-3.5 !py-1.5 text-xs sm:text-sm disabled:opacity-50" disabled={busy} onClick={save}>{busy ? '…' : 'Save profile'}</button>
                        <Link to="/secret-friend" className="btn bg-white !px-3 !py-1.5 text-xs sm:text-sm">← Back</Link>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectTab('chat')}
                        className="btn bg-[#FFE875] hover:bg-[#FFD94A] text-ink !px-3 !py-1.5 text-xs inline-flex items-center gap-1.5"
                      >
                        <img src={V2_STICKERS.mouseLovechat} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
                        <span>Go to secret friend chat →</span>
                      </button>
                    </div>
                  </div>
                </Win>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                <ChatFromFriend />
                <ChatRules />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
