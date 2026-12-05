import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import { Avatar, Win, FieldCard } from '../components/games/SfParts.jsx';
import { ChatToWard, ChatRules } from '../components/games/SecretChat.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useGame } from '../hooks/useGame.js';
import { isJoined } from '../firebase/games.js';
import { SF_PROFILE_FIELDS } from '../config/settings.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

// The profile of the person I am secret friend of + dedicated Secret friend chat tab.
export default function SfBuddyPage() {
  const { profile, openAccount, users } = useApp();
  const { byId, nameOf, countryOfId } = useGame('sf');
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(tabParam === 'chat' ? 'chat' : 'profile');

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
  const hasRevealedTarget = !!(isJoined(me) && me.targetId && me.revealed !== false);
  const ward = hasRevealedTarget ? byId.get(me.targetId) : null;
  const wardUser = hasRevealedTarget ? users.find((u) => u.id === me.targetId) : null;
  const wp = ward?.profile || {};
  const name = hasRevealedTarget ? nameOf(me.targetId) : '';
  const legacy = ward && (ward.likes || ward.dislikes);

  return (
    <>
      <Marquee className="bg-sun text-ink" items={['SECRET FRIEND PROFILE', 'CHECK PREFERENCES', 'NEVER REVEAL WHO YOU ARE']} />
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col gap-4">
        <Header back />
        {!profile && (
          <div className="box p-6 flex flex-col gap-3 items-start"><p className="font-medium">Sign in to open the profile of your secret friend.</p><button className="btn bg-sun text-ink" onClick={() => openAccount(null)}>Sign in / Register</button></div>
        )}
        {profile && !hasRevealedTarget && (
          <div className="box p-6 flex flex-col gap-3 items-start"><p className="font-medium">You have not revealed your secret friend yet. Join the game and press “Show me who I am secret friend of”.</p><Link to="/secret-friend" className="btn bg-sun text-ink">← Secret friend page</Link></div>
        )}
        {profile && hasRevealedTarget && (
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
                <Win title={`${name}’s preferences`}>
                  <div className="p-3.5 sm:p-5 bg-paper flex flex-col gap-4">
                    <div className="border-[3px] border-ink rounded-xl shadow-b4 bg-sun p-3 sm:p-4 flex flex-wrap items-center gap-3.5">
                      <Avatar user={wardUser} photo={wp.photo} photoSprite={wp.photoSprite || wardUser?.photoSprite} name={name} />
                      <div className="min-w-0">
                        <span className="tag bg-ink text-white !text-[10px]">YOU ARE THEIR SECRET FRIEND</span>
                        <h1 className="text-lg sm:text-2xl font-extrabold uppercase leading-none break-words mt-1.5">{name}</h1>
                        {countryOfId(me.targetId) && <div className="font-mono text-xs font-bold mt-1">from {countryOfId(me.targetId)}</div>}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {SF_PROFILE_FIELDS.map((f) => <FieldCard key={f.id} f={f} value={wp[f.id]} empty={`${name} has not written this yet — ask in the chat.`} />)}
                      {legacy && (
                        <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 bg-white p-3 sm:p-3.5 md:col-span-2 flex flex-col gap-1">
                          <div className="font-mono text-[11px] font-bold uppercase">Earlier wishes</div>
                          {ward.likes && <div className="text-xs sm:text-sm font-medium"><b>Likes:</b> {ward.likes}</div>}
                          {ward.dislikes && <div className="text-xs sm:text-sm font-medium"><b>Does not like:</b> {ward.dislikes}</div>}
                        </div>
                      )}
                    </div>
                  </div>
                </Win>

                <div className="border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 bg-hot text-white p-3 sm:p-3.5 flex gap-2.5 items-center">
                  <img src={V2_STICKERS.uiLock} alt="" className="w-6 h-6 object-contain shrink-0" draggable={false} />
                  <p className="text-xs sm:text-sm font-bold leading-snug">Iron rule: never reveal who you are before the final gala — not in person, not in messages. Check allergies before you give any food.</p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <Link to="/secret-friend" className="btn bg-white !px-3 !py-1.5 text-xs">← Back</Link>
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
            ) : (
              <div className="flex flex-col gap-4">
                <ChatToWard me={me} wardName={name} />
                <ChatRules />
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}
