import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Header from '../components/layout/Header.jsx';
import { useApp } from '../context/AppContext.jsx';
import { DEAL_STICKERS } from '../assets/deal_stickers/index.js';
import {
  SECRET_DEAL_COUNTER_MAX_PRICE,
  SECRET_DEAL_DAILY_LIMIT,
  SECRET_DEAL_MAX_PRICE,
  SECRET_DEAL_MIN_PRICE,
  SECRET_DEAL_MODES,
  SECRET_DEAL_STATUS,
  todayDealKey,
} from '../firebase/secretDeal.js';
import { fileToCover } from '../utils/image.js';
import { formatScore } from '../utils/format.js';
import { safeHttpUrl } from '../utils/mission.js';

const ADMIN_TARGET_VALUE = '__ADMIN__';

const STATUS_BADGE = {
  wait: 'bg-sun text-ink',
  p2p_counter: 'bg-[#FFB703] text-ink',
  raised: 'bg-[#FFB703] text-ink',
  deal: 'bg-cobalt text-white',
  proof_pending: 'bg-[#B89CFF] text-ink',
  reported: 'bg-hot text-white',
  no: 'bg-paper text-ink dark:text-fg',
  fold: 'bg-paper text-mute',
  done: 'bg-ink text-white',
  unread: 'bg-[#FF94B8] text-ink',
  read: 'bg-paper text-ink dark:text-fg',
};

const ADMIN_MODE_KEYS = ['custom', 'barter', 'earn', 'challenge'];
const P2P_MODE_KEYS = ['custom', 'barter'];

export default function SecretDealPage() {
  const {
    profile,
    users,
    mySecretDeals,
    incomingSecretDeals,
    openAccount,
    createSecretDeal,
    sendSecretMessage,
    markSecretMessageRead,
    respondP2PSecretDeal,
    finalizeP2PCounteroffer,
    respondSecretDealCounteroffer,
    submitSecretDealProof,
  } = useApp();

  const [searchParams, setSearchParams] = useSearchParams();
  const paramTab = searchParams.get('tab');
  const initialTab = paramTab === 'incoming' || paramTab === 'sent' || paramTab === 'message' ? paramTab : 'propose';

  // tab: 'propose' | 'message' | 'incoming' | 'sent' | 'detail'
  const [tab, setTab] = useState(initialTab);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [msgCardFlipped, setMsgCardFlipped] = useState(false);
  const [activeDealId, setActiveDealId] = useState(null);
  const [showRules, setShowRules] = useState(true);
  const [showMsgRules, setShowMsgRules] = useState(true);

  // Deal form state (inside single flipped eggplant card)
  // recipientChoice: '' | '__ADMIN__' | <participant userId>
  const [recipientChoice, setRecipientChoice] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [mode, setMode] = useState('custom');
  const [taskTitle, setTaskTitle] = useState('');
  const [targetOrganizer, setTargetOrganizer] = useState('');
  const [give, setGive] = useState('');
  const [want, setWant] = useState('');
  const [showExtraDetails, setShowExtraDetails] = useState(false);
  const [notes, setNotes] = useState('');
  const [price, setPrice] = useState(SECRET_DEAL_MIN_PRICE);
  const [pointsDirection, setPointsDirection] = useState('spend');

  // Secret Message form state (inside Secret Message card)
  const [msgRecipientId, setMsgRecipientId] = useState('');
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');

  // Incoming inbox inline counteroffer / report / admin completion state
  const [counterOpenId, setCounterOpenId] = useState(null);
  const [counterPriceDraft, setCounterPriceDraft] = useState(40);
  const [counterTermsDraft, setCounterTermsDraft] = useState('');
  const [reportOpenId, setReportOpenId] = useState(null);
  const [reportText, setReportText] = useState('');
  const [adminProofDrafts, setAdminProofDrafts] = useState({});

  // Sent deal completion proof notes state
  const [proofNote, setProofNote] = useState('');
  const [proofLink, setProofLink] = useState('');
  const [proofPhoto, setProofPhoto] = useState('');
  const [zoomProof, setZoomProof] = useState('');

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (paramTab === 'incoming' || paramTab === 'sent' || paramTab === 'message') {
      setTab(paramTab);
    }
  }, [paramTab]);

  const isAdminTarget = recipientChoice === ADMIN_TARGET_VALUE;
  const targetType = isAdminTarget ? 'admin' : 'participant';

  const todayKey = todayDealKey();
  const sentTodayCount = useMemo(
    () => (mySecretDeals || []).filter((d) => d.dayKey === todayKey).length,
    [mySecretDeals, todayKey],
  );
  const remainingToday = Math.max(0, SECRET_DEAL_DAILY_LIMIT - sentTodayCount);

  const otherParticipants = useMemo(
    () =>
      (users || [])
        .filter((u) => profile && u.id !== profile.id)
        .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))),
    [users, profile],
  );

  const pendingIncoming = useMemo(
    () =>
      (incomingSecretDeals || []).filter(
        (d) => d.status === 'wait' || d.status === 'unread' || (d.issuedByAdmin && d.status === 'deal'),
      ),
    [incomingSecretDeals],
  );

  const activeDeal = useMemo(
    () => (mySecretDeals || []).find((d) => d.id === activeDealId) || null,
    [mySecretDeals, activeDealId],
  );

  const switchTab = (nextTab) => {
    setErr('');
    setNotice('');
    setTab(nextTab);
    if (nextTab !== 'incoming' && nextTab !== 'sent' && nextTab !== 'message' && searchParams.get('tab')) {
      setSearchParams({}, { replace: true });
    }
  };

  const resetDraft = () => {
    setErr('');
    setRecipientChoice('');
    setAnonymous(false);
    setMode('custom');
    setTaskTitle('');
    setTargetOrganizer('');
    setGive('');
    setWant('');
    setShowExtraDetails(false);
    setNotes('');
    setPrice(SECRET_DEAL_MIN_PRICE);
    setPointsDirection('spend');
  };

  const handleRecipientChange = (val) => {
    setErr('');
    setRecipientChoice(val);
    if (val === ADMIN_TARGET_VALUE) {
      setMode('custom');
      setPointsDirection('earn');
      setPrice((prev) => Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Number(prev) || 30)));
    } else {
      if (!P2P_MODE_KEYS.includes(mode)) setMode('custom');
      setPointsDirection('spend');
      setPrice((prev) => Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Number(prev) || SECRET_DEAL_MIN_PRICE)));
    }
  };

  const switchMode = (nextMode) => {
    setErr('');
    setMode(nextMode);
    if (!isAdminTarget) {
      setPointsDirection('spend');
      setPrice((prev) => Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Number(prev) || SECRET_DEAL_MIN_PRICE)));
      return;
    }
    if (nextMode === 'challenge') {
      setPointsDirection('spend');
      setPrice((prev) => Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Number(prev) || SECRET_DEAL_MIN_PRICE)));
    } else if (nextMode === 'earn') {
      setPointsDirection('earn');
      setPrice((prev) => Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Number(prev) || 40)));
    } else if (nextMode === 'barter') {
      setPointsDirection('earn');
      setPrice((prev) => Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Number(prev) || 30)));
    } else {
      setPointsDirection('earn');
      setPrice((prev) => Math.min(SECRET_DEAL_MAX_PRICE, Math.max(SECRET_DEAL_MIN_PRICE, Number(prev) || 30)));
    }
  };

  const handleCreateDeal = async (e) => {
    e.preventDefault();
    if (busy) return;
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      const targetUser = !isAdminTarget
        ? otherParticipants.find((u) => u.id === recipientChoice) || null
        : null;
      const id = await createSecretDeal({
        targetType,
        targetUserId: !isAdminTarget ? recipientChoice : null,
        targetUserName: !isAdminTarget ? (targetUser?.name || '') : 'Facilitators / Organizers',
        anonymous: !isAdminTarget ? anonymous : false,
        mode,
        taskId: null,
        taskTitle: taskTitle.trim(),
        targetOrganizer,
        give,
        want,
        notes: showExtraDetails ? notes : '',
        price,
        pointsDirection,
      });
      setCardFlipped(false);
      resetDraft();
      setActiveDealId(id);
      setProofNote('');
      setProofLink('');
      setProofPhoto('');
      setNotice(
        !isAdminTarget
          ? `Deal sent privately to ${targetUser?.name || 'participant'}! (0 PTS taken now — points settle only when you both agree)`
          : 'Deal sent to Facilitators / Organizers!',
      );
      setTab('detail');
    } catch (error) {
      setErr(error.message || 'Could not send proposal.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendSecretMessage = async (e) => {
    e.preventDefault();
    if (busy) return;
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      const targetUser = otherParticipants.find((u) => u.id === msgRecipientId) || null;
      const id = await sendSecretMessage({
        targetUserId: msgRecipientId,
        targetUserName: targetUser?.name || '',
        subject: msgSubject,
        message: msgBody,
      });
      setMsgCardFlipped(false);
      setMsgRecipientId('');
      setMsgSubject('');
      setMsgBody('');
      setActiveDealId(id);
      setNotice(`Anonymous secret message delivered to ${targetUser?.name || 'participant'} (0 PTS — your name is hidden)!`);
      setTab('detail');
    } catch (error) {
      setErr(error.message || 'Could not send secret message.');
    } finally {
      setBusy(false);
    }
  };

  const handleMarkMessageRead = async (deal) => {
    if (busy || !deal?.id) return;
    setErr('');
    setBusy(true);
    try {
      await markSecretMessageRead(deal.id);
    } catch (error) {
      setErr(error.message || 'Could not update message status.');
    } finally {
      setBusy(false);
    }
  };

  const handleP2PAction = async (deal, action, extra = {}) => {
    if (busy) return;
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      await respondP2PSecretDeal(deal.id, {
        action,
        note: extra.note || '',
        counterPrice: extra.counterPrice,
        counterTerms: extra.counterTerms || '',
      });
      setReportOpenId(null);
      setReportText('');
      setCounterOpenId(null);
      setCounterTermsDraft('');
      if (action === 'accept') {
        setNotice(
          deal.issuedByAdmin
            ? `Accepted! Complete the deal and send your confirmation note to earn +${deal.price} PTS.`
            : `Deal agreed! +${deal.price} PTS transferred to your balance.`,
        );
      } else if (action === 'counter') {
        setNotice(`Counteroffer sent (${extra.counterPrice} PTS)! 0 PTS deducted from you — waiting for sender's final decision.`);
      } else if (action === 'decline') {
        setNotice('Declined cleanly — 0 PTS deducted.');
      } else {
        setNotice('Report sent to Organizers for review.');
      }
    } catch (error) {
      setErr(error.message || 'Could not process your response.');
    } finally {
      setBusy(false);
    }
  };

  const handleFinalizeP2PCounter = async (deal, accept) => {
    if (busy || !deal) return;
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      await finalizeP2PCounteroffer(deal.id, { accept });
      setNotice(
        accept
          ? `Deal finalized! ${deal.counterPrice || deal.price} PTS transferred to ${deal.targetUserName || 'participant'}.`
          : 'Terms declined — deal closed cleanly with 0 PTS deducted.',
      );
    } catch (error) {
      setErr(error.message || 'Could not finalize deal.');
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitAdminOfferCompletion = async (deal) => {
    if (busy) return;
    setErr('');
    setNotice('');
    setBusy(true);
    try {
      const noteText = adminProofDrafts[deal.id] || 'Completed as agreed!';
      await submitSecretDealProof(deal.id, { proofNote: noteText });
      setAdminProofDrafts((prev) => ({ ...prev, [deal.id]: '' }));
      setNotice(`Sent completion note to Organizers! (+${deal.price} PTS pending confirmation)`);
    } catch (error) {
      setErr(error.message || 'Could not submit completion note.');
    } finally {
      setBusy(false);
    }
  };

  const handleCounterResponse = async (accept) => {
    if (busy || !activeDeal) return;
    setErr('');
    setBusy(true);
    try {
      await respondSecretDealCounteroffer(activeDeal.id, accept);
    } catch (error) {
      setErr(error.message || 'Could not update deal.');
    } finally {
      setBusy(false);
    }
  };

  const handleProofFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    try {
      const dataUrl = await fileToCover(file, 720);
      setProofPhoto(dataUrl);
    } catch (error) {
      setErr(error.message || 'Could not load optional photo.');
    }
  };

  const handleSubmitProof = async (e) => {
    e.preventDefault();
    if (busy || !activeDeal) return;
    setErr('');
    setBusy(true);
    try {
      await submitSecretDealProof(activeDeal.id, {
        proofNote,
        proofLink,
        proofPhoto,
      });
      setProofNote('');
      setProofLink('');
      setProofPhoto('');
    } catch (error) {
      setErr(error.message || 'Could not submit proof notes.');
    } finally {
      setBusy(false);
    }
  };

  const openDeal = (deal) => {
    setErr('');
    setNotice('');
    setProofNote('');
    setProofLink('');
    setProofPhoto('');
    setActiveDealId(deal.id);
    setTab('detail');
  };

  const activeModeKeys = isAdminTarget ? ADMIN_MODE_KEYS : P2P_MODE_KEYS;

  return (
    <div className="max-w-4xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col gap-4 sm:gap-5">
      <Header back />

      {/* Title Banner (Eggplant Theme Preserved) */}
      <section className="box bg-[#1F172E] text-white p-4 sm:p-6 shadow-b8 relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center gap-4">
          <img
            src={DEAL_STICKERS.ask}
            alt="Rattie's Secret"
            draggable={false}
            className="w-24 h-24 sm:w-28 sm:h-28 object-contain shrink-0 drop-shadow-[0_4px_0_rgba(0,0,0,0.65)]"
          />
          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <span className="tag bg-[#FF94B8] text-ink">Free Secret Messages · 0 PTS</span>
              <span className="tag bg-[#FFB703] text-ink tabular-nums">
                Deals: {SECRET_DEAL_MIN_PRICE}–{SECRET_DEAL_MAX_PRICE} PTS
              </span>
              <span className="tag bg-white text-ink tabular-nums">
                {remainingToday}/{SECRET_DEAL_DAILY_LIMIT} Left Today
              </span>
              {profile && (
                <span className="tag bg-neon text-ink tabular-nums">
                  Balance: {formatScore(profile.score)} PTS
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-4xl font-extrabold uppercase tracking-tight mt-2 text-white">
              Rattie&apos;s Secret
            </h1>
            <p className="text-xs sm:text-sm text-white/85 mt-1 max-w-xl leading-relaxed">
              Propose private deals (20–100 PTS) with participants or Organizers, or send a free anonymous personal message to anyone.
            </p>
          </div>
        </div>
      </section>

      {!profile ? (
        <section className="box p-6 bg-white dark:bg-[#1B1E26] text-center flex flex-col items-center gap-3">
          <img src={DEAL_STICKERS.peek} alt="" className="w-20 h-20 object-contain" draggable={false} />
          <h2 className="text-xl font-extrabold uppercase">Sign in to open Rattie&apos;s Secret</h2>
          <p className="text-sm text-mute max-w-md">
            Log in or register first so you can send anonymous secret messages, propose deals, and check your private inbox.
          </p>
          <button type="button" onClick={() => openAccount(null)} className="btn bg-neon text-ink">
            Sign in / Register
          </button>
        </section>
      ) : (
        <>
          {/* Navigation Tabs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() => switchTab('propose')}
              className={`btn text-xs sm:text-sm py-2 ${
                tab === 'propose' ? 'bg-[#FFB703] text-ink shadow-b6' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
              }`}
            >
              Propose Deal
            </button>
            <button
              type="button"
              onClick={() => switchTab('message')}
              className={`btn text-xs sm:text-sm py-2 ${
                tab === 'message' ? 'bg-[#FF94B8] text-ink shadow-b6' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
              }`}
            >
              Secret Message
            </button>
            <button
              type="button"
              onClick={() => switchTab('incoming')}
              className={`relative overflow-visible btn text-xs sm:text-sm py-2 ${
                tab === 'incoming' ? 'bg-cobalt text-white shadow-b6' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
              }`}
            >
              <span>Inbox</span>
              {pendingIncoming.length > 0 && (
                <span
                  aria-label={`${pendingIncoming.length} incoming notifications`}
                  className="absolute -top-2 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-hot text-white border-2 border-ink font-mono text-[10px] font-black leading-none flex items-center justify-center shadow-[1.5px_1.5px_0_#111] tabular-nums"
                >
                  {pendingIncoming.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => switchTab('sent')}
              className={`btn text-xs sm:text-sm py-2 ${
                tab === 'sent' || tab === 'detail' ? 'bg-ink dark:bg-sun text-white dark:text-ink shadow-b6' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
              }`}
            >
              Sent
            </button>
          </div>

          {notice && (
            <div role="status" className="border-[3px] border-ink rounded-xl bg-neon text-ink px-4 py-2.5 font-mono text-xs font-bold flex items-center justify-between gap-2 shadow-b4">
              <span>{notice}</span>
              <button type="button" onClick={() => setNotice('')} className="tag bg-white text-ink !text-[10px]">✕</button>
            </div>
          )}

          {err && (
            <div role="alert" className="border-[3px] border-ink rounded-xl bg-hot text-white px-4 py-2.5 font-mono text-xs font-bold flex items-center justify-between gap-2 shadow-b4">
              <span>{err}</span>
              <button type="button" onClick={() => setErr('')} className="tag bg-white text-ink !text-[10px]">✕</button>
            </div>
          )}

          {/* TAB 1: PROPOSE DEAL + DEAL RULES AT TOP */}
          {tab === 'propose' && (
            <section className="flex flex-col gap-4">
              <div className="box bg-white dark:bg-[#1B1E26] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowRules((v) => !v)}
                  className="w-full px-4 py-2.5 bg-sun border-b-[3px] border-ink flex items-center justify-between gap-2 font-mono text-xs font-extrabold uppercase text-ink cursor-pointer"
                >
                  <span>Deal Rules, Confidentiality &amp; Conditions</span>
                  <span>{showRules ? 'Hide ▲' : 'Read Rules ▼'}</span>
                </button>
                {showRules && (
                  <div className="p-4 grid sm:grid-cols-2 gap-3 text-xs leading-relaxed bg-paper">
                    <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">1 · Free to Send · 20–100 PTS</div>
                      <p className="text-ink/85 dark:text-fg/85">
                        Sending proposals is <b>free</b> (up to <b>{SECRET_DEAL_DAILY_LIMIT} deals or messages/day combined</b>). Stake/offer is between <b>{SECRET_DEAL_MIN_PRICE} and {SECRET_DEAL_MAX_PRICE} PTS</b> — nothing is deducted until both sides agree on the final deal.
                      </p>
                    </div>
                    <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-[#15803D] dark:text-neon">2 · Counteroffers &amp; Final Agreement</div>
                      <p className="text-ink/85 dark:text-fg/85">
                        Recipients can <b>Accept</b>, <b>Decline</b> (0 PTS lost), or <b>Counter / Raise Terms</b> (at <b>0 PTS cost</b> to them). Points transfer from the original sender&apos;s balance only once you agree on the final terms.
                      </p>
                    </div>
                    <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">3 · Deals &amp; Dares with Organizers</div>
                      <p className="text-ink/85 dark:text-fg/85">
                        Pitching something you can do for Organizers lets you earn <b>extra +PTS</b> depending on your stake — <b>not guaranteed, it depends on the deal</b>. For an <b>Organizer Dare</b>, your exact stake is deducted (<b>1×</b>) only if they fulfill it; if Organizers decline or cancel, <b>you receive nothing (0 PTS)</b>.
                      </p>
                    </div>
                    <div className="border-2 border-ink rounded-xl bg-[#FFE8EE] text-ink p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-hot">4 · Privacy Notice &amp; Respectful Conduct</div>
                      <p className="text-ink/90">
                        <b>All Secret Deals are private</b> — nobody else can see them except you and the recipient. However, if a recipient reports a problem or inappropriate conduct, <b>your full message and details are sent directly to the Organizers</b>. Please be kind and respectful to others.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {!cardFlipped ? (
                <div className="relative overflow-visible group">
                  <button
                    type="button"
                    onClick={() => {
                      setErr('');
                      setNotice('');
                      setCardFlipped(true);
                    }}
                    className="w-full box bg-[#1F172E] text-white p-5 sm:p-8 shadow-b8 cursor-pointer hover:brightness-105 transition text-center flex flex-col items-center justify-center gap-4 overflow-visible"
                  >
                    <div className="w-full border-[3px] border-dashed border-[#FFB703]/80 rounded-2xl px-4 py-6 sm:p-8 flex flex-col items-center justify-center text-center gap-5 bg-[#2A1F3D]">
                      <p className="text-xs sm:text-sm text-white/85 max-w-md mx-auto leading-relaxed">
                        Tap to flip this card open, choose a participant or Facilitators / Organizers, set 20–100 PTS, and write your secret proposal.
                      </p>
                      <div className="relative flex items-center justify-center gap-1.5 sm:gap-2.5 pt-1">
                        <img
                          src={DEAL_STICKERS.pointerHand}
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="hand-tap-nudge pointer-events-none select-none w-20 h-16 sm:w-24 sm:h-20 object-contain shrink-0 drop-shadow-[0_4px_0_rgba(0,0,0,0.65)]"
                        />
                        <span className="hand-tap-btn btn bg-[#FFB703] text-ink text-sm sm:text-base px-5 py-2.5 shadow-b4 group-hover:scale-[1.03] transition-transform">
                          Propose a Deal
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              ) : (
                /* Flipped Card: Eggplant outer container (#1F172E) with clean inner blocks */
                <form
                  onSubmit={handleCreateDeal}
                  className="deal-card-unfold box bg-[#1F172E] text-white p-4 sm:p-6 shadow-b8 flex flex-col gap-4 border-[3px] border-ink"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-white/20">
                    <button
                      type="button"
                      onClick={() => setCardFlipped(false)}
                      className="btn bg-white text-ink !px-3 !py-1 text-xs"
                    >
                      ↺ Fold Card Back
                    </button>
                  </div>

                  {/* Confidentiality & Respect Warning */}
                  <div className="border-2 border-[#FFB703]/80 rounded-xl bg-[#2C2042] text-white px-3.5 py-2.5 text-[11px] leading-relaxed">
                    🔒 <b>Private &amp; Respectful:</b> Only you and the recipient see this deal. However, if someone reports a problem, the message is forwarded to Organizers — please be kind to everyone.
                  </div>

                  {/* Block 1: Recipient Selector (Participants + Facilitators / Organizers) */}
                  <div className="border-[2.5px] border-ink rounded-2xl bg-[#FBF6EE] dark:bg-[#1B1E26] text-ink dark:text-fg p-3.5 sm:p-4 flex flex-col gap-3 shadow-b4">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                        <span>Who Is This Deal For? *</span>
                        <select
                          required
                          value={recipientChoice}
                          onChange={(e) => handleRecipientChange(e.target.value)}
                          className="input shadow-none bg-white dark:bg-[#14171F] font-sans font-semibold"
                        >
                          <option value="">-- Choose recipient --</option>
                          <option value={ADMIN_TARGET_VALUE}>
                            ★ Facilitators / Organizers (Admin Inbox)
                          </option>
                          <optgroup label="Participants">
                            {otherParticipants.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                      </label>

                      {!isAdminTarget && (
                        <div className="flex flex-col gap-1">
                          <span className="font-mono text-xs font-extrabold uppercase">Your Identity</span>
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={() => setAnonymous(false)}
                              className={`border-2 border-ink rounded-xl px-2.5 py-2 font-mono text-[11px] font-extrabold uppercase cursor-pointer ${
                                !anonymous ? 'bg-neon text-ink shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                              }`}
                            >
                              With My Name
                            </button>
                            <button
                              type="button"
                              onClick={() => setAnonymous(true)}
                              className={`border-2 border-ink rounded-xl px-2.5 py-2 font-mono text-[11px] font-extrabold uppercase cursor-pointer ${
                                anonymous ? 'bg-[#1F172E] text-[#FFB703] shadow-b2' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                              }`}
                            >
                              🎭 Anonymous
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    {isAdminTarget && (
                      <div className="text-[11px] font-bold text-cobalt dark:text-[#7AA2FF]">
                        With Organizers you do not give away your points on proposals — you can only earn extra +PTS if they accept your deal (except an Organizer Dare, which uses your 1× stake only if fulfilled).
                      </div>
                    )}
                  </div>

                  {/* Block 2: Proposal Type */}
                  <div className="border-[2.5px] border-ink rounded-2xl bg-white dark:bg-[#1B1E26] text-ink dark:text-fg p-3.5 sm:p-4 flex flex-col gap-2.5 shadow-b4">
                    <span className="font-mono text-xs font-extrabold uppercase">1 · Proposal Type</span>
                    <div className={`grid gap-2 ${isAdminTarget ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'}`}>
                      {activeModeKeys.map((key) => {
                        const m = SECRET_DEAL_MODES[key];
                        const active = mode === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => switchMode(key)}
                            className={`border-[2.5px] border-ink rounded-xl p-2.5 text-left transition cursor-pointer ${
                              active ? `${m.badgeCls} shadow-b4` : 'bg-paper text-ink dark:text-fg hover:bg-sun/25'
                            }`}
                          >
                            <div className="font-extrabold uppercase text-xs leading-tight">{m.shortLabel}</div>
                            <div className={`text-[10px] mt-1 leading-snug ${active ? 'opacity-95' : 'text-mute'}`}>
                              {key === 'custom' && (isAdminTarget ? 'Pitch an idea & +PTS' : 'Write your proposal & points')}
                              {key === 'barter' && 'What I offer ↔ what I ask'}
                              {key === 'earn' && 'Offer a service for +PTS'}
                              {key === 'challenge' && 'Dare for organizer (1× stake)'}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {isAdminTarget && mode === 'earn' && (
                      <div className="border-2 border-ink/30 rounded-xl bg-[#F4FBF6] dark:bg-[#18261E] px-3 py-2 text-xs text-ink dark:text-fg">
                        <b>Example ideas:</b> help set up or lead a session (~25–30 PTS), or film Stories / a project Reel (~50–85 PTS). Propose what you can do below — extra points are <b>not guaranteed</b> and depend on Organizer agreement.
                      </div>
                    )}
                  </div>

                  {/* Block 3: Proposal Content */}
                  {isAdminTarget && mode === 'challenge' ? (
                    <div className="border-[2.5px] border-ink rounded-2xl bg-[#FFF4F6] dark:bg-[#281A20] text-ink dark:text-fg p-4 flex flex-col gap-3 shadow-b4">
                      <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                        <span>Which Facilitator / Organizer Is This Dare For? *</span>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={targetOrganizer}
                          onChange={(e) => setTargetOrganizer(e.target.value)}
                          placeholder="Enter facilitator or organizer name..."
                          className="input shadow-none bg-white dark:bg-[#14171F] font-sans font-semibold"
                        />
                      </label>
                      <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                        <span>Your Dare / Request for {targetOrganizer.trim() || 'Them'} *</span>
                        <textarea
                          rows={3}
                          required
                          maxLength={500}
                          value={want}
                          onChange={(e) => setWant(e.target.value)}
                          placeholder="Write what you dare this organizer to do..."
                          className="input shadow-none bg-white dark:bg-[#14171F] font-sans font-medium text-sm"
                        />
                      </label>
                      <div className="grid sm:grid-cols-2 gap-2 text-xs">
                        <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-2.5">
                          <div className="font-mono text-[10px] font-extrabold uppercase text-hot">If Organizer Fulfills Dare</div>
                          <div className="font-mono text-xs sm:text-sm font-extrabold tabular-nums text-ink dark:text-fg">−{Math.max(20, Number(price) || 20)} PTS (exact stake)</div>
                        </div>
                        <div className="border-2 border-ink rounded-xl bg-paper p-2.5">
                          <div className="font-mono text-[10px] font-extrabold uppercase text-mute">If Declined or Cancelled</div>
                          <div className="font-mono text-xs sm:text-sm font-extrabold tabular-nums text-ink dark:text-fg">0 PTS (you get nothing)</div>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="border-[2.5px] border-ink rounded-2xl bg-white dark:bg-[#1B1E26] text-ink dark:text-fg p-4 flex flex-col gap-3 shadow-b4">
                      {mode === 'barter' ? (
                        <div className="grid sm:grid-cols-2 gap-3">
                          <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                            <span>What I Offer / Deliver *</span>
                            <textarea
                              rows={3}
                              required
                              maxLength={500}
                              value={give}
                              onChange={(e) => setGive(e.target.value)}
                              placeholder="What you offer from your side..."
                              className="input shadow-none font-sans font-medium text-sm"
                            />
                          </label>
                          <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                            <span>What I Ask In Return *</span>
                            <textarea
                              rows={3}
                              required
                              maxLength={500}
                              value={want}
                              onChange={(e) => setWant(e.target.value)}
                              placeholder="What you ask them to do or swap in return..."
                              className="input shadow-none font-sans font-medium text-sm"
                            />
                          </label>
                        </div>
                      ) : (
                        <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                          <span>{isAdminTarget ? 'What You Propose To Do *' : 'Your Proposal *'}</span>
                          <textarea
                            rows={3}
                            required
                            maxLength={500}
                            value={give}
                            onChange={(e) => setGive(e.target.value)}
                            placeholder={
                              isAdminTarget
                                ? 'Describe what you can do or propose for the Organizers...'
                                : 'Write your proposal message...'
                            }
                            className="input shadow-none font-sans font-medium text-sm"
                          />
                        </label>
                      )}

                      {/* Optional Add Details Toggle Button */}
                      <div className="flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => setShowExtraDetails((v) => !v)}
                          className="self-start tag bg-paper text-ink dark:text-fg hover:bg-sun/50 hover:text-ink cursor-pointer"
                        >
                          {showExtraDetails ? '− Hide Details Field' : '+ Add Details / Extra Notes (Optional)'}
                        </button>
                        {showExtraDetails && (
                          <div className="flex flex-col gap-2.5 pt-1">
                            <input
                              type="text"
                              maxLength={100}
                              value={taskTitle}
                              onChange={(e) => setTaskTitle(e.target.value)}
                              placeholder="Optional short deal subject / headline..."
                              className="input shadow-none font-sans font-semibold text-sm"
                            />
                            <textarea
                              rows={3}
                              maxLength={800}
                              value={notes}
                              onChange={(e) => setNotes(e.target.value)}
                              placeholder="Extra details, time, place, or notes..."
                              className="input shadow-none font-sans font-medium text-sm"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Block 4: Proposed Points (20–100 PTS) */}
                  <div className="border-[2.5px] border-ink rounded-2xl bg-[#FBF6EE] dark:bg-[#1B1E26] text-ink dark:text-fg p-4 flex flex-col gap-3 shadow-b4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-extrabold uppercase block">
                          {isAdminTarget && mode !== 'challenge'
                            ? `Expected Reward (+${SECRET_DEAL_MIN_PRICE}–${SECRET_DEAL_MAX_PRICE} PTS)`
                            : `Proposed Points (${SECRET_DEAL_MIN_PRICE}–${SECRET_DEAL_MAX_PRICE} PTS)`}
                        </span>
                        <span className="text-[11px] text-mute">
                          {!isAdminTarget
                            ? '0 PTS deducted now — points move only when both sides agree on the final deal.'
                            : mode === 'challenge'
                              ? 'Your exact stake (1×) is deducted only if the organizer fulfills your dare; 0 PTS if declined.'
                              : 'Extra points added to your balance if Organizers agree to your deal (not guaranteed; 0 PTS if declined).'}
                        </span>
                      </div>
                      <span className="tag bg-[#1F172E] text-[#FFB703] !text-base tabular-nums">
                        {pointsDirection === 'none'
                          ? 'Pure Barter (0 PTS)'
                          : isAdminTarget && mode !== 'challenge'
                            ? `+${price} PTS`
                            : `${price} PTS`}
                      </span>
                    </div>

                    {isAdminTarget && mode === 'barter' && (
                      <div className="flex flex-wrap gap-2">
                        {[
                          ['earn', `+ Ask Bonus PTS (${SECRET_DEAL_MIN_PRICE}–${SECRET_DEAL_MAX_PRICE})`],
                          ['none', '0 PTS (Pure Barter)'],
                        ].map(([dirKey, dirLabel]) => (
                          <button
                            key={dirKey}
                            type="button"
                            onClick={() => {
                              setPointsDirection(dirKey);
                              if (dirKey === 'none') setPrice(0);
                              else setPrice(SECRET_DEAL_MIN_PRICE);
                            }}
                            className={`tag cursor-pointer !text-[10px] ${
                              pointsDirection === dirKey ? 'bg-[#FFB703] text-ink' : 'bg-white dark:bg-[#232732] text-ink dark:text-fg'
                            }`}
                          >
                            {dirLabel}
                          </button>
                        ))}
                      </div>
                    )}

                    {pointsDirection !== 'none' && (
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={SECRET_DEAL_MIN_PRICE}
                          max={SECRET_DEAL_MAX_PRICE}
                          step={5}
                          value={price}
                          onChange={(e) => setPrice(Number(e.target.value))}
                          aria-label="Proposed price in points"
                          className="flex-1 accent-[#2E5BFF] cursor-pointer"
                        />
                        <input
                          type="number"
                          min={SECRET_DEAL_MIN_PRICE}
                          max={SECRET_DEAL_MAX_PRICE}
                          value={price}
                          onChange={(e) =>
                            setPrice(
                              Math.max(
                                SECRET_DEAL_MIN_PRICE,
                                Math.min(SECRET_DEAL_MAX_PRICE, Number(e.target.value) || SECRET_DEAL_MIN_PRICE),
                              ),
                            )
                          }
                          aria-label="Exact price in points"
                          className="w-24 border-2 border-ink rounded-lg px-2 py-1 bg-white dark:bg-[#14171F] text-ink dark:text-fg font-mono font-black text-right tabular-nums"
                        />
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={busy || remainingToday <= 0}
                    className="btn bg-neon text-ink py-2 text-xs sm:text-sm disabled:opacity-50"
                  >
                    {busy
                      ? 'Sending Proposal…'
                      : remainingToday <= 0
                        ? `Daily Limit Reached (${SECRET_DEAL_DAILY_LIMIT}/${SECRET_DEAL_DAILY_LIMIT})`
                        : 'Send Proposal'}
                  </button>
                </form>
              )}
            </section>
          )}

          {/* TAB 2: WRITE SECRET MESSAGE (FREE & ALWAYS ANONYMOUS) + RULES AT TOP */}
          {tab === 'message' && (
            <section className="flex flex-col gap-4">
              <div className="box bg-white dark:bg-[#1B1E26] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMsgRules((v) => !v)}
                  className="w-full px-4 py-2.5 bg-[#FF94B8] border-b-[3px] border-ink flex items-center justify-between gap-2 font-mono text-xs font-extrabold uppercase text-ink cursor-pointer"
                >
                  <span>Secret Message Rules &amp; Anonymity</span>
                  <span>{showMsgRules ? 'Hide ▲' : 'Read Rules ▼'}</span>
                </button>
                {showMsgRules && (
                  <div className="p-4 grid sm:grid-cols-2 gap-3 text-xs leading-relaxed bg-paper">
                    <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-[#15803D] dark:text-neon">1 · Completely Free · 0 PTS</div>
                      <p className="text-ink/85 dark:text-fg/85">
                        Sending a secret personal message costs <b>0 PTS</b> (counts toward your shared <b>{SECRET_DEAL_DAILY_LIMIT}/day</b> limit with deals). No points are deducted or transferred.
                      </p>
                    </div>
                    <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">2 · Always Anonymous</div>
                      <p className="text-ink/85 dark:text-fg/85">
                        Your name is <b>never revealed</b> to the recipient — they will not know who wrote to them.
                      </p>
                    </div>
                    <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">3 · Arrives as a Notification</div>
                      <p className="text-ink/85 dark:text-fg/85">
                        The recipient receives your message directly in their <b>Notifications</b> bell and in <b>Rattie&apos;s Secret → Inbox</b>.
                      </p>
                    </div>
                    <div className="border-2 border-ink rounded-xl bg-[#FFE8EE] text-ink p-3 space-y-1">
                      <div className="font-mono font-extrabold uppercase text-hot">4 · Privacy &amp; Kindness</div>
                      <p className="text-ink/90">
                        <b>All messages are private</b> between you and the recipient. However, if a recipient reports rude or harmful behavior, the message is forwarded to Organizers for review. Please be kind!
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {!msgCardFlipped ? (
                <div className="relative overflow-visible group">
                  <button
                    type="button"
                    onClick={() => {
                      setErr('');
                      setNotice('');
                      setMsgCardFlipped(true);
                    }}
                    className="w-full box bg-[#1F172E] text-white p-5 sm:p-8 shadow-b8 cursor-pointer hover:brightness-105 transition text-center flex flex-col items-center justify-center gap-4 overflow-visible"
                  >
                    <div className="w-full border-[3px] border-dashed border-[#FF94B8]/85 rounded-2xl px-4 py-6 sm:p-8 flex flex-col items-center justify-center text-center gap-5 bg-[#2A1F3D]">
                      <p className="text-xs sm:text-sm text-white/85 max-w-md mx-auto leading-relaxed">
                        Tap to flip this card open, choose any participant, and send a free anonymous personal message (0 PTS · your name stays hidden).
                      </p>
                      <div className="relative flex items-center justify-center gap-1.5 sm:gap-2.5 pt-1">
                        <img
                          src={DEAL_STICKERS.pointerHand}
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="hand-tap-nudge pointer-events-none select-none w-20 h-16 sm:w-24 sm:h-20 object-contain shrink-0 drop-shadow-[0_4px_0_rgba(0,0,0,0.65)]"
                        />
                        <span className="hand-tap-btn btn bg-[#FF94B8] text-ink text-sm sm:text-base px-5 py-2.5 shadow-b4 group-hover:scale-[1.03] transition-transform">
                          Write Secret Message
                        </span>
                      </div>
                    </div>
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleSendSecretMessage}
                  className="deal-card-unfold box bg-[#1F172E] text-white p-4 sm:p-6 shadow-b8 flex flex-col gap-4 border-[3px] border-ink"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b-2 border-white/20">
                    <button
                      type="button"
                      onClick={() => setMsgCardFlipped(false)}
                      className="btn bg-white text-ink !px-3 !py-1 text-xs"
                    >
                      ↺ Fold Card Back
                    </button>
                    <span className="tag bg-[#FF94B8] text-ink !text-[10px]">
                      🎭 Always Anonymous · Free (0 PTS)
                    </span>
                  </div>

                  <div className="border-2 border-[#FF94B8]/80 rounded-xl bg-[#2C2042] text-white px-3.5 py-2.5 text-[11px] leading-relaxed">
                    💌 <b>Anonymous &amp; Free:</b> The recipient will never see your name. This message costs <b>0 PTS</b> and arrives directly in their Notifications.
                  </div>

                  <div className="border-[2.5px] border-ink rounded-2xl bg-[#FBF6EE] dark:bg-[#1B1E26] text-ink dark:text-fg p-3.5 sm:p-4 flex flex-col gap-3 shadow-b4">
                    <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                      <span>Who Is This Message For? *</span>
                      <select
                        required
                        value={msgRecipientId}
                        onChange={(e) => { setMsgRecipientId(e.target.value); setErr(''); }}
                        className="input shadow-none bg-white dark:bg-[#14171F] font-sans font-semibold"
                      >
                        <option value="">-- Choose participant --</option>
                        {otherParticipants.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                      <span>Optional Subject</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={msgSubject}
                        onChange={(e) => setMsgSubject(e.target.value)}
                        placeholder="e.g. Thank you, Kind note, Smile..."
                        className="input shadow-none bg-white dark:bg-[#14171F] font-sans font-semibold text-sm"
                      />
                    </label>

                    <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                      <span>Your Secret Message *</span>
                      <textarea
                        rows={4}
                        required
                        minLength={2}
                        maxLength={800}
                        value={msgBody}
                        onChange={(e) => { setMsgBody(e.target.value); setErr(''); }}
                        placeholder="Write your anonymous personal message..."
                        className="input shadow-none bg-white dark:bg-[#14171F] font-sans font-medium text-sm"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={busy || remainingToday <= 0}
                    className="btn bg-neon text-ink py-2 text-xs sm:text-sm disabled:opacity-50"
                  >
                    {busy
                      ? 'Sending Secret Message…'
                      : remainingToday <= 0
                        ? `Daily Limit Reached (${SECRET_DEAL_DAILY_LIMIT}/${SECRET_DEAL_DAILY_LIMIT})`
                        : 'Send Secret Message (Free · 0 PTS)'}
                  </button>
                </form>
              )}
            </section>
          )}

          {/* TAB 3: INCOMING OFFERS & SECRET MESSAGES FOR YOU */}
          {tab === 'incoming' && (
            <section className="box bg-white dark:bg-[#1B1E26] overflow-hidden">
              <div className="bg-cobalt text-white px-4 py-2.5 font-mono text-xs font-extrabold uppercase flex items-center justify-between border-b-[3px] border-ink">
                <span>Incoming Secrets For You ({incomingSecretDeals.length})</span>
                <span className="text-sun">{pendingIncoming.length} new</span>
              </div>

              {incomingSecretDeals.length === 0 ? (
                <div className="p-6 text-center flex flex-col items-center gap-2 bg-paper">
                  <p className="font-bold text-sm">Nothing in your inbox right now.</p>
                  <p className="text-xs text-mute max-w-sm">
                    Anonymous secret messages and deal proposals from participants or Organizers will appear right here.
                  </p>
                </div>
              ) : (
                <div className="divide-y-2 divide-ink/15 dark:divide-line/20">
                  {incomingSecretDeals.map((d) => {
                    if (d.mode === 'secret_message') {
                      const isUnread = d.status === 'unread';
                      const reportingThis = reportOpenId === d.id;
                      return (
                        <div key={d.id} className={`p-4 flex flex-col gap-3 ${isUnread ? 'bg-[#FFF0F6] dark:bg-[#2B1B24]' : 'bg-white dark:bg-[#1B1E26]'}`}>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className={`tag !text-[10px] ${STATUS_BADGE[d.status] || 'bg-paper text-ink dark:text-fg'}`}>
                                {SECRET_DEAL_STATUS[d.status] || d.status}
                              </span>
                              <span className="tag bg-[#FF94B8] text-ink !text-[10px]">
                                💌 Secret Message
                              </span>
                              <span className="font-extrabold text-sm">
                                🎭 Anonymous Participant
                              </span>
                            </div>
                            <span className="tag bg-paper text-ink dark:text-fg !text-[10px]">
                              Free · 0 PTS
                            </span>
                          </div>

                          {d.taskTitle && d.taskTitle !== 'Anonymous Secret Message' && (
                            <div className="font-extrabold text-base">{d.taskTitle}</div>
                          )}

                          <div className="bg-white dark:bg-[#232732] border-2 border-ink rounded-xl p-3 text-xs sm:text-sm">
                            <div className="font-mono text-[10px] font-bold uppercase text-mute">Personal Message</div>
                            <p className="mt-1 whitespace-pre-line break-words leading-relaxed">{d.give}</p>
                          </div>

                          {d.result && (
                            <div className="border-2 border-ink rounded-xl px-3 py-2 text-xs font-extrabold bg-[#FFE4EC] text-ink">
                              {d.result}
                            </div>
                          )}

                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {isUnread && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleMarkMessageRead(d)}
                                className="btn bg-neon text-ink !px-3 !py-1.5 text-[11px] disabled:opacity-50"
                              >
                                ✓ Mark as Read
                              </button>
                            )}
                            {d.status !== 'reported' && (
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setErr('');
                                  setCounterOpenId(null);
                                  setReportOpenId(reportingThis ? null : d.id);
                                  setReportText('');
                                }}
                                className="btn bg-white dark:bg-[#232732] text-hot border-2 border-ink !px-2.5 !py-1.5 text-[11px] disabled:opacity-50"
                              >
                                Report
                              </button>
                            )}
                          </div>

                          {reportingThis && (
                            <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-2">
                              <p className="text-xs font-bold text-ink dark:text-fg">
                                Politely explain why this message felt rude, inappropriate, or made you uncomfortable. Organizers will see the full message and note.
                              </p>
                              <textarea
                                rows={2}
                                maxLength={500}
                                value={reportText}
                                onChange={(e) => setReportText(e.target.value)}
                                placeholder="Describe calmly what felt disrespectful..."
                                className="input shadow-none text-xs font-sans"
                              />
                              <div className="flex gap-2 justify-end">
                                <button
                                  type="button"
                                  onClick={() => setReportOpenId(null)}
                                  className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleP2PAction(d, 'report', { note: reportText })}
                                  className="btn bg-hot text-white !px-3 !py-1.5 text-[11px] sm:text-xs disabled:opacity-50"
                                >
                                  Send Report to Organizers
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    }

                    const isPending = d.status === 'wait';
                    const isAdminAccepted = d.issuedByAdmin && d.status === 'deal';
                    const senderLabel = d.issuedByAdmin
                      ? 'Organizers / Facilitators'
                      : d.anonymous
                        ? 'Anonymous Participant'
                        : (d.userName || 'Participant');
                    const reportingThis = reportOpenId === d.id;
                    const counteringThis = counterOpenId === d.id;

                    return (
                      <div key={d.id} className={`p-4 flex flex-col gap-3 ${isPending || isAdminAccepted ? 'bg-[#FFFBE6] dark:bg-[#262318]' : 'bg-white dark:bg-[#1B1E26]'}`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`tag !text-[10px] ${STATUS_BADGE[d.status] || 'bg-paper text-ink dark:text-fg'}`}>
                              {SECRET_DEAL_STATUS[d.status] || d.status}
                            </span>
                            {d.issuedByAdmin && (
                              <span className="tag bg-cobalt text-white !text-[10px]">From Organizers</span>
                            )}
                            <span className="font-extrabold text-sm">
                              {d.anonymous ? '🎭 ' : ''}{senderLabel}
                            </span>
                          </div>
                          <span className="tag bg-neon text-ink tabular-nums">
                            +{d.status === 'p2p_counter' ? (d.counterPrice || d.price) : d.price} PTS {d.issuedByAdmin ? 'Reward' : 'Offered'}
                          </span>
                        </div>

                        {d.taskTitle && <div className="font-extrabold text-base">{d.taskTitle}</div>}

                        <div className={`grid gap-2.5 text-xs ${d.want ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                          {d.give && (
                            <div className="bg-white dark:bg-[#232732] border-2 border-ink rounded-xl p-2.5">
                              <div className="font-mono text-[10px] font-bold uppercase text-mute">
                                {d.issuedByAdmin ? 'What To Do' : d.mode === 'barter' ? 'They Offer' : 'Proposal'}
                              </div>
                              <p className="mt-0.5 whitespace-pre-line break-words">{d.give}</p>
                            </div>
                          )}
                          {d.want && (
                            <div className="bg-white dark:bg-[#232732] border-2 border-ink rounded-xl p-2.5">
                              <div className="font-mono text-[10px] font-bold uppercase text-mute">
                                {d.issuedByAdmin ? 'Terms' : 'Asked In Return'}
                              </div>
                              <p className="mt-0.5 whitespace-pre-line break-words">{d.want}</p>
                            </div>
                          )}
                        </div>

                        {d.notes && (
                          <div className="bg-paper border border-ink/30 rounded-xl p-2.5 text-xs">
                            <div className="font-mono text-[10px] font-bold uppercase text-mute">Extra Details</div>
                            <p className="mt-0.5 whitespace-pre-line break-words">{d.notes}</p>
                          </div>
                        )}

                        {d.status === 'p2p_counter' && (
                          <div className="border-2 border-ink rounded-xl bg-[#FFF3B0] text-ink px-3 py-2 text-xs">
                            <div className="font-mono text-[10px] font-extrabold uppercase text-ink">
                              Waiting for reply ({d.counterPrice} PTS)
                            </div>
                            {d.counterTerms && <p className="mt-0.5 font-medium">{d.counterTerms}</p>}
                          </div>
                        )}

                        {d.result && (
                          <div className={`border-2 border-ink rounded-xl px-3 py-2 text-xs font-extrabold ${
                            d.lost ? 'bg-[#FFE4EC] text-ink' : 'bg-neon/60 text-ink'
                          }`}>
                            {d.result}
                          </div>
                        )}

                        {isPending && (
                          <div className="flex flex-col gap-2 pt-1">
                            <div className="flex flex-wrap gap-1.5">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleP2PAction(d, 'accept')}
                                className="btn bg-neon text-ink !px-2.5 !py-1.5 text-[11px] flex-1 disabled:opacity-50"
                              >
                                {d.issuedByAdmin ? `Accept (+${d.price} PTS)` : `Accept (+${d.price} PTS)`}
                              </button>
                              {!d.issuedByAdmin && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setErr('');
                                    setReportOpenId(null);
                                    if (counteringThis) {
                                      setCounterOpenId(null);
                                    } else {
                                      setCounterOpenId(d.id);
                                      setCounterPriceDraft(Math.min(SECRET_DEAL_COUNTER_MAX_PRICE, (Number(d.price) || 20) + 10));
                                      setCounterTermsDraft('');
                                    }
                                  }}
                                  className="btn bg-[#FFB703] text-ink !px-2.5 !py-1.5 text-[11px] flex-1 disabled:opacity-50"
                                >
                                  Change Terms
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => handleP2PAction(d, 'decline')}
                                className="btn bg-hot text-white !px-2.5 !py-1.5 text-[11px] flex-1 disabled:opacity-50"
                              >
                                Decline
                              </button>
                              {!d.issuedByAdmin && (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => {
                                    setErr('');
                                    setCounterOpenId(null);
                                    setReportOpenId(reportingThis ? null : d.id);
                                    setReportText('');
                                  }}
                                  className="btn bg-white dark:bg-[#232732] text-hot border-2 border-ink !px-2.5 !py-1.5 text-[11px] disabled:opacity-50"
                                >
                                  Report
                                </button>
                              )}
                            </div>

                            {!d.issuedByAdmin && counteringThis && (
                              <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-2.5">
                                <div className="font-mono text-[11px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                                  Change Terms (0 PTS deducted from you)
                                </div>
                                <p className="text-[11px] text-mute">
                                  Ask for more points or propose updated terms. Nothing is taken from you — the points move from the sender only if they agree to your final terms.
                                </p>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-mono text-xs font-bold">New Points:</span>
                                  {[10, 20, 30].map((inc) => (
                                    <button
                                      key={inc}
                                      type="button"
                                      onClick={() =>
                                        setCounterPriceDraft(
                                          Math.min(SECRET_DEAL_COUNTER_MAX_PRICE, (Number(d.price) || 20) + inc),
                                        )
                                      }
                                      className="tag bg-paper text-ink dark:text-fg hover:bg-sun hover:text-ink cursor-pointer !text-[10px]"
                                    >
                                      +{inc} ({Math.min(SECRET_DEAL_COUNTER_MAX_PRICE, (Number(d.price) || 20) + inc)})
                                    </button>
                                  ))}
                                  <input
                                    type="number"
                                    min={SECRET_DEAL_MIN_PRICE}
                                    max={SECRET_DEAL_COUNTER_MAX_PRICE}
                                    value={counterPriceDraft}
                                    onChange={(e) => setCounterPriceDraft(e.target.value)}
                                    className="w-24 border-2 border-ink rounded-lg px-2 py-1 bg-white dark:bg-[#14171F] text-ink dark:text-fg font-mono text-xs font-extrabold text-right tabular-nums ml-auto"
                                  />
                                </div>
                                <textarea
                                  rows={2}
                                  maxLength={500}
                                  value={counterTermsDraft}
                                  onChange={(e) => setCounterTermsDraft(e.target.value)}
                                  placeholder="Optional new or higher conditions (e.g. I agree for 70 PTS if you also...)..."
                                  className="input shadow-none text-xs font-sans"
                                />
                                <div className="flex gap-2 justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setCounterOpenId(null)}
                                    className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      handleP2PAction(d, 'counter', {
                                        counterPrice: counterPriceDraft,
                                        counterTerms: counterTermsDraft,
                                      })
                                    }
                                    className="btn bg-[#FFB703] text-ink !px-3 !py-1.5 text-[11px] sm:text-xs disabled:opacity-50"
                                  >
                                    Send Changes
                                  </button>
                                </div>
                              </div>
                            )}

                            {!d.issuedByAdmin && reportingThis && (
                              <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-2">
                                <p className="text-xs font-bold text-ink dark:text-fg">
                                  Politely explain why this proposal felt rude, inappropriate, or made you uncomfortable. Organizers will see both identities, points, and your note.
                                </p>
                                <textarea
                                  rows={2}
                                  maxLength={500}
                                  value={reportText}
                                  onChange={(e) => setReportText(e.target.value)}
                                  placeholder="Describe calmly what felt disrespectful..."
                                  className="input shadow-none text-xs font-sans"
                                />
                                <div className="flex gap-2 justify-end">
                                  <button
                                    type="button"
                                    onClick={() => setReportOpenId(null)}
                                    className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleP2PAction(d, 'report', { note: reportText })}
                                    className="btn bg-hot text-white !px-3 !py-1.5 text-[11px] sm:text-xs disabled:opacity-50"
                                  >
                                    Send Report to Organizers
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {isAdminAccepted && (
                          <div className="border-2 border-ink rounded-xl bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-2">
                            <div className="font-mono text-[11px] font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                              Completed This Organizer Deal? Send Confirmation Note (+{d.price} PTS)
                            </div>
                            <input
                              type="text"
                              maxLength={400}
                              value={adminProofDrafts[d.id] || ''}
                              onChange={(e) => setAdminProofDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))}
                              placeholder="Write what you did or leave a short note for Organizers..."
                              className="input shadow-none text-xs font-sans"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleSubmitAdminOfferCompletion(d)}
                              className="btn bg-neon text-ink !px-3 !py-1.5 text-[11px] sm:text-xs self-start disabled:opacity-50"
                            >
                              ✓ Submit Completed Deal
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 4: YOUR SENT DEALS & SECRET MESSAGES */}
          {tab === 'sent' && (
            <section className="box bg-white dark:bg-[#1B1E26] overflow-hidden">
              <div className="bg-ink dark:bg-[#0D0F14] border-b-[3px] border-ink dark:border-line text-white px-4 py-2.5 font-mono text-xs font-extrabold uppercase flex items-center justify-between">
                <span>Your Sent Secrets ({mySecretDeals.length})</span>
                <span className="text-sun">Tap any item to open</span>
              </div>
              {mySecretDeals.length === 0 ? (
                <div className="p-6 text-center flex flex-col items-center gap-2 bg-paper">
                  <p className="font-bold text-sm">Nothing sent yet.</p>
                  <div className="flex flex-wrap justify-center gap-2 mt-1">
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('propose');
                        setCardFlipped(true);
                      }}
                      className="btn bg-[#FFB703] text-ink text-xs"
                    >
                      Propose Your First Deal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('message');
                        setMsgCardFlipped(true);
                      }}
                      className="btn bg-[#FF94B8] text-ink text-xs"
                    >
                      Send Secret Message
                    </button>
                  </div>
                </div>
              ) : (
                <div className="divide-y-2 divide-ink/15 dark:divide-line/20">
                  {mySecretDeals.map((d) => {
                    const isMsg = d.mode === 'secret_message';
                    const modeMeta = SECRET_DEAL_MODES[d.mode] || SECRET_DEAL_MODES.custom;
                    const needsAction =
                      !isMsg && (
                        d.status === 'p2p_counter' ||
                        (d.targetType !== 'participant' && (d.status === 'raised' || (d.status === 'deal' && d.mode !== 'challenge')))
                      );
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => openDeal(d)}
                        className={`w-full text-left p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 transition cursor-pointer ${
                          needsAction ? 'bg-[#FFFBE6] dark:bg-[#262318] hover:bg-sun/35 dark:hover:bg-[#302C1E]' : 'bg-white dark:bg-[#1B1E26] hover:bg-paper'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`tag !text-[10px] ${STATUS_BADGE[d.status] || 'bg-paper text-ink dark:text-fg'}`}>
                              {isMsg && d.status === 'unread' ? 'Delivered' : (SECRET_DEAL_STATUS[d.status] || d.status)}
                            </span>
                            <span className="tag bg-white dark:bg-[#232732] text-ink dark:text-fg !text-[10px]">
                              To: {d.targetUserName || 'Organizers'}
                            </span>
                            <span className={`tag !text-[10px] ${modeMeta.badgeCls}`}>
                              {isMsg ? '💌 Secret Message' : modeMeta.shortLabel}
                            </span>
                            {isMsg ? (
                              <span className="font-mono text-xs font-extrabold text-mute">
                                Anonymous · 0 PTS
                              </span>
                            ) : d.price > 0 && (
                              <span className="font-mono text-xs font-extrabold tabular-nums text-ink dark:text-fg">
                                {d.mode === 'challenge'
                                  ? `Dare Stake: −${d.price} PTS`
                                  : d.status === 'p2p_counter'
                                    ? `New Offer: ${d.counterPrice} PTS`
                                    : d.targetType === 'participant'
                                      ? `Offer: ${d.price} PTS`
                                      : `+${d.price} PTS`}
                              </span>
                            )}
                          </div>
                          <div className="font-extrabold text-sm truncate">
                            {isMsg
                              ? (d.taskTitle && d.taskTitle !== 'Anonymous Secret Message' ? `${d.taskTitle}: ${d.give}` : d.give)
                              : d.mode === 'challenge' && d.targetOrganizer
                                ? `Dare for ${d.targetOrganizer}: ${d.want || d.notes || d.taskTitle}`
                                : d.taskTitle || d.give || d.notes}
                          </div>
                          {(d.counterTerms || d.adminNote || d.reply || d.result) && (
                            <div className="text-xs text-cobalt dark:text-[#7AA2FF] font-bold truncate">
                              {d.result || d.counterTerms || d.adminNote || d.reply}
                            </div>
                          )}
                        </div>
                        <span className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-3 !py-1 text-xs shrink-0">
                          {needsAction ? 'Action Needed' : 'Open'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* TAB 5: ITEM DETAIL VIEW */}
          {tab === 'detail' && activeDeal && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setTab('sent')}
                  className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg !px-3 !py-1 text-xs"
                >
                  ← Sent
                </button>
                <span className={`tag ${STATUS_BADGE[activeDeal.status] || 'bg-paper text-ink dark:text-fg'}`}>
                  {activeDeal.mode === 'secret_message' && activeDeal.status === 'unread'
                    ? 'Delivered'
                    : (SECRET_DEAL_STATUS[activeDeal.status] || activeDeal.status)}
                </span>
              </div>

              <div className="box bg-[#241B33] text-white p-4 sm:p-5">
                <div className="bg-white dark:bg-[#1B1E26] text-ink dark:text-fg border-[2.5px] border-ink rounded-xl p-3.5 text-xs sm:text-sm font-bold shadow-b2 text-center sm:text-left">
                  {activeDeal.mode === 'secret_message' && activeDeal.status === 'unread' && (
                    `Delivered anonymously to ${activeDeal.targetUserName || 'the participant'}! Your name is hidden and 0 PTS were deducted.`
                  )}
                  {activeDeal.mode === 'secret_message' && activeDeal.status === 'read' && (
                    `${activeDeal.targetUserName || 'The participant'} read your anonymous secret message! (0 PTS)`
                  )}
                  {activeDeal.status === 'wait' && (
                    activeDeal.targetType === 'participant'
                      ? `Delivered privately to ${activeDeal.targetUserName || 'the participant'}! Nothing is deducted yet — ${activeDeal.price} PTS only transfer when you both agree on the final terms.`
                      : 'Sent to Facilitators / Organizers in the Admin Inbox! You will receive an alert when they respond.'
                  )}
                  {activeDeal.status === 'p2p_counter' && (
                    `${activeDeal.targetUserName || 'The participant'} suggested new terms (${activeDeal.counterPrice} PTS)! Agree below to finalize & transfer points, or decline cleanly (0 PTS lost).`
                  )}
                  {activeDeal.status === 'raised' && 'Organizers sent a counteroffer! Accept the updated terms below or withdraw cleanly.'}
                  {activeDeal.status === 'deal' && (
                    activeDeal.mode === 'challenge'
                      ? `Dare sent! Your exact ${activeDeal.price} PTS stake is deducted only if ${activeDeal.targetOrganizer || 'the organizer'} fulfills it; 0 PTS if declined.`
                      : 'Deal approved! Complete your agreement and write your Completion Notes below.'
                  )}
                  {activeDeal.status === 'proof_pending' && 'Your Completion Notes are under review in the Admin Inbox!'}
                  {activeDeal.status === 'reported' && (activeDeal.result || 'This item was reported for conduct review.')}
                  {activeDeal.status === 'no' && (activeDeal.result || 'This deal was declined — you receive 0 PTS and lose 0 PTS.')}
                  {activeDeal.status === 'fold' && 'You withdrew this deal cleanly.'}
                  {activeDeal.status === 'done' && (activeDeal.result || 'This deal has been finalized!')}
                </div>
              </div>

              <section className="box bg-[#FBF6EE] dark:bg-[#1B1E26] p-4 sm:p-5 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-ink/20 dark:border-line/20">
                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase text-mute">
                      To: {activeDeal.targetUserName || 'Facilitators / Organizers'} · {(SECRET_DEAL_MODES[activeDeal.mode] || SECRET_DEAL_MODES.custom).label}
                      {activeDeal.anonymous ? ' · Sent Anonymously' : ''}
                    </div>
                    <h2 className="text-base sm:text-lg font-extrabold uppercase">
                      {activeDeal.mode === 'challenge' && activeDeal.targetOrganizer
                        ? `Dare for ${activeDeal.targetOrganizer}`
                        : activeDeal.taskTitle || 'Secret Deal'}
                    </h2>
                  </div>
                  <div className={`tag text-sm tabular-nums ${activeDeal.mode === 'secret_message' ? 'bg-[#FF94B8] text-ink' : 'bg-[#FFB703] text-ink'}`}>
                    {activeDeal.mode === 'secret_message'
                      ? 'Free · 0 PTS'
                      : activeDeal.mode === 'challenge'
                        ? `Dare Stake: −${activeDeal.price} PTS (1×)`
                        : activeDeal.status === 'p2p_counter'
                          ? `New Offer: ${activeDeal.counterPrice} PTS`
                          : activeDeal.targetType === 'participant'
                            ? `Offer: ${activeDeal.price} PTS`
                            : activeDeal.price > 0
                              ? `+${activeDeal.price} PTS`
                              : 'Barter / 0 PTS'}
                  </div>
                </div>

                <div className={`grid gap-3 text-xs sm:text-sm ${activeDeal.want ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
                  {activeDeal.give && (
                    <div className="bg-white dark:bg-[#232732] border-2 border-ink rounded-xl p-3">
                      <div className="font-mono text-[10px] font-extrabold uppercase text-mute mb-1">
                        {activeDeal.mode === 'secret_message' ? 'Secret Message' : 'Proposal / Offer'}
                      </div>
                      <p className="font-medium whitespace-pre-line break-words">{activeDeal.give}</p>
                    </div>
                  )}
                  {activeDeal.want && (
                    <div className="bg-white dark:bg-[#232732] border-2 border-ink rounded-xl p-3">
                      <div className="font-mono text-[10px] font-extrabold uppercase text-mute mb-1">
                        {activeDeal.mode === 'challenge' ? `Dare for ${activeDeal.targetOrganizer || 'Organizer'}` : 'Asked In Return'}
                      </div>
                      <p className="font-medium whitespace-pre-line break-words">{activeDeal.want}</p>
                    </div>
                  )}
                </div>

                {activeDeal.notes && (
                  <div className="bg-white dark:bg-[#232732] border-2 border-ink rounded-xl p-3 text-xs sm:text-sm">
                    <div className="font-mono text-[10px] font-extrabold uppercase text-mute mb-1">Extra Details</div>
                    <p className="font-medium whitespace-pre-line break-words">{activeDeal.notes}</p>
                  </div>
                )}

                {activeDeal.status === 'p2p_counter' && (
                  <div className="bg-[#FFF3B0] text-ink border-2 border-ink rounded-xl p-3.5 text-xs sm:text-sm">
                    <div className="font-mono text-[10px] font-extrabold uppercase text-ink mb-1">
                      Changed Terms ({activeDeal.counterPrice} PTS)
                    </div>
                    <p className="font-bold whitespace-pre-line break-words">
                      {activeDeal.counterTerms || `${activeDeal.targetUserName || 'Recipient'} requested ${activeDeal.counterPrice} PTS instead of ${activeDeal.price} PTS.`}
                    </p>
                  </div>
                )}

                {(activeDeal.adminNote || (activeDeal.reply && activeDeal.status !== 'p2p_counter')) && (
                  <div className="bg-sun/80 text-ink border-2 border-ink rounded-xl p-3 text-xs sm:text-sm">
                    <span className="font-mono text-[10px] font-extrabold uppercase block mb-0.5">Reply Note</span>
                    <p className="font-bold whitespace-pre-line break-words">{activeDeal.adminNote || activeDeal.reply}</p>
                  </div>
                )}

                {activeDeal.result && (
                  <div className={`border-2 border-ink rounded-xl p-3 text-xs sm:text-sm font-extrabold ${
                    activeDeal.lost ? 'bg-hot text-white' : 'bg-neon text-ink'
                  }`}>
                    {activeDeal.result}
                  </div>
                )}
              </section>

              {activeDeal.status === 'p2p_counter' && (
                <div className="box bg-white dark:bg-[#1B1E26] p-3.5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleFinalizeP2PCounter(activeDeal, true)}
                    className="btn bg-neon text-ink !px-2.5 !py-1.5 text-[11px] sm:text-xs flex-1 disabled:opacity-50"
                  >
                    Agree (−{activeDeal.counterPrice || activeDeal.price} PTS)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleFinalizeP2PCounter(activeDeal, false)}
                    className="btn bg-hot text-white !px-2.5 !py-1.5 text-[11px] sm:text-xs flex-1 disabled:opacity-50"
                  >
                    Decline
                  </button>
                </div>
              )}

              {activeDeal.status === 'raised' && activeDeal.targetType !== 'participant' && (
                <div className="box bg-white dark:bg-[#1B1E26] p-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCounterResponse(true)}
                    className="btn bg-neon text-ink flex-1"
                  >
                    ✓ Accept New Terms (+{activeDeal.price} PTS)
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleCounterResponse(false)}
                    className="btn bg-white dark:bg-[#232732] text-ink dark:text-fg flex-1"
                  >
                    Withdraw Deal
                  </button>
                </div>
              )}

              {activeDeal.targetType !== 'participant' && activeDeal.status === 'deal' && activeDeal.mode !== 'challenge' && (
                <form onSubmit={handleSubmitProof} className="box bg-white dark:bg-[#1B1E26] p-4 sm:p-5 flex flex-col gap-3">
                  <h3 className="font-extrabold uppercase text-base">
                    Submit Completion &amp; Proof Notes
                  </h3>
                  <p className="text-xs text-mute">
                    Write what you completed so Organizers can confirm and credit your points.
                  </p>
                  {activeDeal.proofRejectReason && (
                    <div className="border-2 border-ink rounded-xl bg-[#FFE4EC] text-hot px-3 py-2 text-xs font-bold">
                      Organizers requested more info: {activeDeal.proofRejectReason}
                    </div>
                  )}
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>1 · Proof Notes &amp; Description *</span>
                    <textarea
                      rows={3}
                      required
                      maxLength={1200}
                      value={proofNote}
                      onChange={(e) => setProofNote(e.target.value)}
                      placeholder="Describe what you did, handles, links, or session details..."
                      className="input shadow-none font-sans font-medium text-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>2 · Optional Link</span>
                    <input
                      type="url"
                      value={proofLink}
                      onChange={(e) => setProofLink(e.target.value)}
                      placeholder="https://..."
                      className="input shadow-none"
                    />
                  </label>
                  <label className="flex flex-col gap-1 font-mono text-xs font-extrabold uppercase">
                    <span>3 · Optional Photo / Screenshot</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleProofFile}
                      className="text-xs font-sans file:mr-3 file:border-2 file:border-ink file:rounded-lg file:bg-sun file:text-ink file:px-3 file:py-1.5 file:font-mono file:text-xs file:font-extrabold file:cursor-pointer"
                    />
                  </label>
                  {proofPhoto && (
                    <img
                      src={proofPhoto}
                      alt="Optional proof preview"
                      className="w-full max-h-56 object-contain border-2 border-ink rounded-xl bg-paper"
                    />
                  )}
                  <button type="submit" disabled={busy} className="btn bg-neon text-ink text-xs sm:text-sm disabled:opacity-50">
                    {busy ? 'Sending Proof Notes…' : 'Send Confirmation Notes to Organizers'}
                  </button>
                </form>
              )}

              {(activeDeal.status === 'proof_pending' || (activeDeal.status === 'done' && activeDeal.proofNote)) && (
                <section className="box bg-white dark:bg-[#1B1E26] p-4 flex flex-col gap-2">
                  <div className="font-mono text-xs font-extrabold uppercase text-cobalt dark:text-[#7AA2FF]">
                    Your Submitted Proof Notes
                  </div>
                  {activeDeal.proofNote && (
                    <p className="text-xs sm:text-sm whitespace-pre-line break-words bg-paper border border-ink/25 rounded-xl p-3">
                      {activeDeal.proofNote}
                    </p>
                  )}
                  {safeHttpUrl(activeDeal.proofLink) && (
                    <a href={safeHttpUrl(activeDeal.proofLink)} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-cobalt dark:text-[#7AA2FF] underline break-all">
                      {safeHttpUrl(activeDeal.proofLink)}
                    </a>
                  )}
                  {activeDeal.proofPhoto && (
                    <button
                      type="button"
                      onClick={() => setZoomProof(activeDeal.proofPhoto)}
                      className="self-start border-2 border-ink rounded-xl overflow-hidden bg-paper cursor-pointer"
                    >
                      <img src={activeDeal.proofPhoto} alt="Attached proof" className="max-h-48 object-contain" />
                    </button>
                  )}
                </section>
              )}

              {(activeDeal.mode === 'secret_message' || activeDeal.status === 'done' || activeDeal.status === 'no' || activeDeal.status === 'fold' || activeDeal.status === 'reported') && (
                <div className="flex flex-wrap gap-2">
                  {activeDeal.mode === 'secret_message' ? (
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('message');
                        setMsgCardFlipped(true);
                      }}
                      className="btn bg-[#FF94B8] text-ink text-xs sm:text-sm"
                    >
                      Send Another Secret Message
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        switchTab('propose');
                        setCardFlipped(true);
                      }}
                      className="btn bg-[#FFB703] text-ink text-xs sm:text-sm"
                    >
                      Propose Another Deal
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {zoomProof && (
        <div
          className="fixed inset-0 z-[80] bg-ink/85 flex items-center justify-center p-4"
          onClick={() => setZoomProof('')}
        >
          <div className="relative max-w-2xl w-full bg-white dark:bg-[#1B1E26] border-4 border-ink dark:border-line rounded-2xl p-3 shadow-b8" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setZoomProof('')}
              className="absolute right-3 top-3 w-8 h-8 border-2 border-ink bg-white dark:bg-[#232732] text-ink dark:text-fg font-bold cursor-pointer"
            >
              ✕
            </button>
            <img src={zoomProof} alt="Attached proof" className="w-full max-h-[80vh] object-contain rounded-lg" />
          </div>
        </div>
      )}
    </div>
  );
}
