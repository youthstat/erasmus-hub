import { useState } from 'react';
import { Link } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { Banner } from '../components/games/RulesBits.jsx';
import TeamModal from '../components/oscar/TeamModal.jsx';
import NominateModal from '../components/oscar/NominateModal.jsx';
import { useApp } from '../context/AppContext.jsx';
import { useOscar } from '../hooks/useOscar.js';
import { OSCAR_STAGES, OSCAR_PRIZES } from '../config/settings.js';
import { ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { V2_STICKERS } from '../assets/v2_stickers/index.js';

export default function OscarPage() {
  const { profile, accountId, isAdmin, openAccount } = useApp();
  const { teams, myTeam, status, nameOf, hasVoted, questions, config } = useOscar();
  const [modal, setModal] = useState(null);                       // { type: 'team' | 'nominate', team }
  const canManage = myTeam && (isAdmin || myTeam.directorId === accountId || myTeam.createdBy === accountId);
  // once the admin closes crew intake or closes the voting, the crew block is hidden from participants; once a crew is sent, it is frozen
  const votingStarted = status !== 'draft';
  const hideCrew = (status === 'closed' || config.intake === 'closed') && !isAdmin;
  const frozen = !!myTeam?.nominated && !isAdmin;
  // crews may be sent to the voting while the admin keeps the intake open (also while the voting is open)
  const sentCount = teams.filter((t) => t.nominated).length;
  const full = config.expectedTeams > 0 && sentCount >= config.expectedTeams && !myTeam?.nominated;
  const locked = config.intake === 'closed' || full;
  const NOMINATED_MSG = 'You have already nominated your participants. The voting will open soon!';
  const lockReason = config.intake === 'closed' ? 'The organizers have closed the intake of crews.' : 'All expected crews have already been sent.';

  return (
    <>
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 flex flex-col gap-6">
        <Header back />
        <Banner title="Oscar Night: short film battle" cls="bg-sun text-ink" frames={['oscar1', 'oscar2', 'oscar3', 'oscar4']}>
          Form your production crew, shoot and edit your film, screen it at the red carpet gala — then everybody votes for the winners.
        </Banner>

        {/* prizes + stages */}
        <section className="grid grid-cols-3 gap-2 sm:gap-3">
          {OSCAR_PRIZES.map((p, i) => (
            <div key={p.label} className={`border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 p-2 sm:p-3 min-w-0 ${['bg-hot text-white', 'bg-cobalt text-white', 'bg-white dark:bg-[#1B1E26]'][i % 3]}`}>
              <div className="font-mono text-[9px] sm:text-[11px] font-bold uppercase leading-tight truncate">{p.label}</div>
              <div className="text-sm sm:text-xl font-extrabold leading-tight my-0.5">{p.value}</div>
              <div className="font-mono text-[9px] sm:text-[11px] leading-tight opacity-90">{p.note}</div>
            </div>
          ))}
        </section>

        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm sm:text-lg font-extrabold uppercase">The evening in {OSCAR_STAGES.length} stages</h2>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-2.5">
            {OSCAR_STAGES.map((s, i) => (
              <div key={s.title} className="border-[2.5px] sm:border-[3px] border-ink rounded-xl shadow-b4 bg-white dark:bg-[#1B1E26] p-2.5 sm:p-3 flex flex-col gap-1 min-w-0">
                <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase text-cobalt dark:text-[#7AA2FF]">
                  <span>Stage {String(i + 1).padStart(2, '0')}</span>
                  {i < OSCAR_STAGES.length - 1 && <span aria-hidden="true" className="font-extrabold text-ink dark:text-fg">→</span>}
                </div>
                <h3 className="text-xs sm:text-sm font-extrabold uppercase leading-tight">{s.title}</h3>
                <p className="text-[11px] sm:text-xs font-medium leading-snug">{s.text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* my crew: visible whenever crew intake is open and voting is not closed */}
        {hideCrew ? (
          <section className="box shadow-b6 p-3.5 sm:p-4 bg-ink dark:bg-[#0D0F14] text-white flex flex-col gap-1">
            <div className="font-mono text-[10px] font-bold uppercase text-sun">{status === 'open' ? 'Voting is open' : 'Voting is closed'}</div>
            <h2 className="text-base sm:text-lg font-extrabold uppercase flex items-center gap-2">
              <img src={V2_STICKERS.mouseClapper} alt="" className="w-5 h-5 object-contain shrink-0" draggable={false} />
              <span>Time to vote!</span>
            </h2>
            <p className="text-xs sm:text-sm font-bold text-neon">Who will be the winner?</p>
          </section>
        ) : (
        <section className="box shadow-b6 overflow-hidden">
          <div className="bg-ink dark:bg-[#0D0F14] text-white border-b-[3px] border-ink dark:border-line px-3.5 py-2 font-mono text-xs font-bold uppercase flex items-center justify-between gap-2">
            <span>{myTeam ? 'Your film crew' : 'Create your film crew'}</span>
            <span className="tag !text-[9px] bg-neon text-ink">INTAKE OPEN</span>
          </div>
          <div className="p-3.5 sm:p-4 bg-paper flex flex-col gap-3">
            {votingStarted && isAdmin && config.intake === 'closed' && <p className="border-[2.5px] border-ink rounded-xl bg-sun text-ink px-3 py-1.5 font-mono text-[11px] font-bold">Admin view — crew intake is closed for participants.</p>}
            {!profile && (
              <div className="flex flex-col gap-2.5 items-start">
                <p className="text-xs sm:text-sm font-medium">Sign in to create a crew or to see yours.</p>
                <button className="btn bg-neon text-ink !px-3 !py-1.5 text-xs" onClick={() => openAccount(null)}>Sign in / Register</button>
              </div>
            )}
            {profile && !myTeam && (
              <div className="flex flex-col gap-2.5 items-start">
                <p className="text-xs sm:text-sm font-medium">You are not in a crew yet. Press the button, fill in the form and press “Register crew” — all selected people will see the crew in their profile.</p>
                <button className="btn bg-sun text-ink !px-3 !py-1.5 text-xs flex items-center gap-2" onClick={() => setModal({ type: 'team', team: null })}>
                  <img src={ERASMUS_STICKERS.clapper} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
                  <span>Create film crew</span>
                </button>
              </div>
            )}
            {profile && myTeam && (
              <div className="flex flex-col gap-3">
                <div>
                  <div className="font-mono text-[11px] font-bold uppercase text-mute">Film / team</div>
                  <h2 className="text-base sm:text-xl font-extrabold uppercase break-words">{myTeam.title}</h2>
                  <div className="mt-1 font-mono text-xs"><b>Director:</b> {nameOf(myTeam.directorId)}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(myTeam.memberIds || []).map((u) => <span key={u} className={`tag !text-[10px] ${u === myTeam.directorId ? 'bg-sun text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'}`}>{nameOf(u)}{u === myTeam.directorId ? ' · DIR' : ''}</span>)}
                  </div>
                </div>
                <div className="border-[2.5px] border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-2">
                  <div className="font-mono text-[11px] font-bold uppercase">Voting nominations</div>
                  <p className="text-xs font-medium">
                    {frozen
                      ? `✓ ${NOMINATED_MSG}`
                      : myTeam.nominated
                        ? `✓ ${NOMINATED_MSG} (you can still change it as an admin).`
                        : 'When the film is ready, send your crew to the voting: choose who is nominated in which category. After you send it, nothing can be changed.'}
                    {!myTeam.nominated && locked && ` ${lockReason}`}
                    {!myTeam.nominated && !locked && config.expectedTeams > 0 && ` Crews sent: ${sentCount} of ${config.expectedTeams}.`}
                  </p>
                  {!frozen && (
                    <div className="flex flex-wrap gap-2">
                      <button className="btn bg-neon text-ink !px-3 !py-1.5 text-xs disabled:opacity-50 flex items-center gap-1.5" disabled={locked && !isAdmin} onClick={() => setModal({ type: 'nominate', team: myTeam })}>
                        <img src={ERASMUS_STICKERS.oscar} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
                        <span>{myTeam.nominated ? 'Change nominations' : 'Send to voting'}</span>
                      </button>
                      {canManage && <button className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-3 !py-1.5 text-xs" onClick={() => setModal({ type: 'team', team: myTeam })}>Edit crew</button>}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
        )}

        {/* voting */}
        <section className={`box shadow-b6 p-3.5 sm:p-4 flex flex-col gap-2 items-start ${status === 'open' ? 'bg-neon text-ink' : 'bg-white dark:bg-[#1B1E26]'}`}>
          <h2 className="text-sm sm:text-lg font-extrabold uppercase">The Oscar ballot</h2>
          {status === 'draft' && <p className="text-xs sm:text-sm font-bold">{myTeam?.nominated ? NOMINATED_MSG : 'The voting is not open yet. The organizers will open it after the screening.'}</p>}
          {status === 'closed' && <p className="text-xs sm:text-sm font-bold">The voting is closed. The winners will be announced at the gala.</p>}
          {status === 'open' && (hasVoted
            ? <p className="text-xs sm:text-sm font-bold">✓ You have already voted. Thank you for filling in the form!</p>
            : <><p className="text-xs sm:text-sm font-bold">The voting is open! Each participant has one ballot.</p><Link to="/oscar/vote" className="btn bg-ink text-neon !px-3 !py-1.5 text-xs">Open the ballot →</Link></>)}
          {isAdmin && status !== 'open' && <Link to="/oscar/vote" className="btn bg-sun text-ink !px-3 !py-1.5 text-xs">Preview the ballot (admin)</Link>}
        </section>

        {/* all crews */}
        <section className="flex flex-col gap-2.5">
          <h2 className="text-sm sm:text-lg font-extrabold uppercase">Registered crews · {teams.length}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
            {teams.map((t) => (
              <div key={t.id} className={`border-[2.5px] border-ink rounded-xl shadow-b4 p-2.5 sm:p-3 flex flex-col gap-1 min-w-0 ${t.id === myTeam?.id ? 'bg-sun/40 dark:bg-sun/20' : 'bg-white dark:bg-[#1B1E26]'}`}>
                {t.cover && <img src={t.cover} alt={t.title} className="w-full aspect-video object-cover border-[2.5px] border-ink rounded-lg" />}
                <div className="flex flex-wrap justify-between gap-1 items-start">
                  <h3 className="text-xs sm:text-sm font-extrabold uppercase break-words leading-tight">{t.title}</h3>
                  <span className={`tag !text-[9px] shrink-0 ${t.nominated ? 'bg-neon text-ink' : 'bg-paper text-ink dark:text-fg'}`}>{t.nominated ? 'IN VOTING' : 'IN PROGRESS'}</span>
                </div>
                <div className="font-mono text-[10px] sm:text-[11px]"><b>Dir:</b> {nameOf(t.directorId)} · {(t.memberIds || []).length} members</div>
                <div className="font-mono text-[10px] sm:text-[11px] text-mute break-words">{(t.memberIds || []).map(nameOf).join(', ')}</div>
              </div>
            ))}
            {teams.length === 0 && <p className="font-mono text-xs col-span-full">No crews yet. Be the first!</p>}
          </div>
        </section>
      </div>
      {modal?.type === 'team' && <TeamModal team={modal.team} onClose={() => setModal(null)} />}
      {modal?.type === 'nominate' && <NominateModal team={modal.team} questions={questions} onClose={() => setModal(null)} />}
    </>
  );
}
