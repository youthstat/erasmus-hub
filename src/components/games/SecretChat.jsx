import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext.jsx';
import {
  subscribeAsked, subscribeReceived, subscribeAskedToday,
  subscribeWardMessages, subscribeWardSentToday,
  askQuestion, answerQuestion, sendWardMessage, replyToWardMessage,
  clearChatHistoryForGiver, clearChatHistoryForWard,
} from '../../firebase/chat.js';
import { SF_DAILY_QUESTIONS, SF_WARD_DAILY_MESSAGES, SF_QUESTION_MAX, SF_ANSWER_MAX } from '../../config/settings.js';
import { V2_STICKERS } from '../../assets/v2_stickers/index.js';
import { Card, List } from './RulesBits.jsx';

const Bubble = ({ side = 'left', who, children, dim }) => (
  <div className={`flex flex-col ${side === 'right' ? 'items-end' : 'items-start'}`}>
    <span className="font-mono text-[10px] font-bold uppercase text-mute mb-0.5 px-1.5">{who}</span>
    <div
      className={`max-w-[85%] border-[2.5px] border-ink dark:border-line rounded-2xl ${
        side === 'right'
          ? 'rounded-br-sm bg-[#FFE875] text-ink'
          : 'rounded-bl-sm bg-white dark:bg-[#232732] text-ink dark:text-fg'
      } px-3.5 py-2 text-xs sm:text-sm font-medium break-words shadow-b2 ${dim ? 'opacity-65 italic' : ''}`}
    >
      {children}
    </div>
  </div>
);

function ReplyBox({ placeholder, btnLabel, onSend }) {
  const { setError } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    try {
      await onSend(text);
      setText('');
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };
  return (
    <form onSubmit={send} className="flex items-end gap-2 w-full pl-1">
      <input
        type="text"
        className="input !shadow-none flex-1 !py-1.5 !px-3 text-xs sm:text-sm bg-white dark:bg-[#14171F]"
        maxLength={SF_ANSWER_MAX}
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
      />
      <button
        type="submit"
        className="btn bg-[#FFE875] hover:bg-[#FFD94A] text-ink !px-3 !py-1.5 text-xs shrink-0 disabled:opacity-50"
        disabled={busy || !text.trim()}
      >
        {btnLabel}
      </button>
    </form>
  );
}

function SecretDmWindow({
  title,
  sub,
  leftCount,
  limit,
  unreadBadge,
  messageCount,
  onClearHistory,
  placeholder,
  sendLabel,
  composerValue,
  onComposerChange,
  composerBusy,
  composerDisabled,
  composerErr,
  onComposerSubmit,
  children,
}) {
  const scrollRef = useRef(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messageCount]);

  useEffect(() => {
    if (messageCount === 0) setConfirmClear(false);
  }, [messageCount]);

  const handleConfirmClear = async () => {
    if (!onClearHistory) return;
    setClearing(true);
    try {
      await onClearHistory();
      setConfirmClear(false);
    } finally {
      setClearing(false);
    }
  };

  return (
    <section className="box shadow-b8 overflow-hidden flex flex-col bg-[#fbf8f1] dark:bg-[#1B1E26]">
      <div className="bg-[#FFF6D6] dark:bg-[#232732] border-b-[3px] border-ink dark:border-line px-3.5 sm:px-4 py-2.5 flex flex-wrap items-center gap-2.5">
        <img src={V2_STICKERS.mouseLovechat} alt="" className="w-9 h-9 object-contain shrink-0" draggable={false} />
        <div className="min-w-0 flex-1">
          <div className="font-extrabold uppercase leading-tight break-words text-sm sm:text-base">{title}</div>
          <div className="font-mono text-[10px] sm:text-[11px] text-[#4b4731] dark:text-mute">{sub}</div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 justify-end shrink-0">
          {unreadBadge > 0 && <span className="tag bg-hot text-white">{unreadBadge} new</span>}
          <span className="tag bg-white dark:bg-[#1B1E26] text-ink dark:text-fg">{leftCount} / {limit} today</span>
          {messageCount > 0 && onClearHistory && (
            confirmClear ? (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  disabled={clearing}
                  onClick={handleConfirmClear}
                  className="tag bg-hot text-white cursor-pointer disabled:opacity-50"
                >
                  {clearing ? 'Clearing…' : 'Confirm clear'}
                </button>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => setConfirmClear(false)}
                  className="tag bg-white dark:bg-[#1B1E26] text-ink dark:text-fg cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                title="Clear chat history"
                className="tag bg-white dark:bg-[#1B1E26] text-ink dark:text-fg hover:bg-hot hover:text-white cursor-pointer inline-flex items-center gap-1"
              >
                <img src={V2_STICKERS.uiTrashOpen} alt="" className="w-3.5 h-3.5 object-contain shrink-0" draggable={false} />
                <span>Clear history</span>
              </button>
            )
          )}
        </div>
      </div>

      <div
        ref={scrollRef}
        className="bg-[#fbf8f1] dark:bg-[#14171F] px-3.5 py-4 flex flex-col gap-3 min-h-[280px] sm:min-h-[340px] max-h-[54vh] overflow-y-auto"
      >
        {children}
      </div>

      <form onSubmit={onComposerSubmit} className="border-t-[3px] border-ink dark:border-line bg-white dark:bg-[#1B1E26] p-3 flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <input
            type="text"
            className="input !shadow-none flex-1 !py-2 !px-3.5 text-xs sm:text-sm rounded-full bg-[#fbf8f1] dark:bg-[#14171F]"
            maxLength={SF_QUESTION_MAX}
            disabled={composerDisabled}
            value={composerValue}
            placeholder={leftCount ? placeholder : `Daily limit reached (${limit}/day) — come back tomorrow`}
            onChange={(e) => onComposerChange(e.target.value)}
          />
          <button
            type="submit"
            aria-label={sendLabel}
            disabled={composerBusy || !leftCount || composerValue.trim().length < 3}
            className="btn bg-[#FFE875] hover:bg-[#FFD94A] text-ink !px-3.5 !py-2 rounded-full inline-flex items-center gap-1.5 text-xs shrink-0 disabled:opacity-50"
          >
            <img src={V2_STICKERS.uiPlane} alt="" className="w-4 h-4 object-contain shrink-0" draggable={false} />
            <span>Send</span>
          </button>
        </div>
        {composerErr && <p className="font-mono text-xs font-bold text-hot px-1">{composerErr}</p>}
        <div className="flex items-center justify-between px-1 font-mono text-[10px] text-mute">
          <span>Anonymous Secret Friend DM</span>
          <span>{composerValue.length} / {SF_QUESTION_MAX}</span>
        </div>
      </form>
    </section>
  );
}

/* I am the secret friend: I message the person I give a gift to (5 a day), and reply if they message me */
export function ChatToWard({ me, wardName }) {
  const { profile, setError } = useApp();
  const [asked, setAsked] = useState([]);
  const [wardMsgs, setWardMsgs] = useState([]);
  const [today, setToday] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const onErr = (e) => setError(e.message);
    const off = [
      subscribeAsked(profile.id, setAsked, onErr),
      subscribeAskedToday(profile.id, setToday, onErr),
      subscribeWardMessages(me.targetId, setWardMsgs, onErr),
    ];
    return () => off.forEach((o) => o());
  }, [profile.id, me.targetId, setError]);

  const chat = [
    ...asked.filter((q) => q.wardId === me.targetId && !q.hiddenByGiver).map((q) => ({ ...q, _kind: 'asked' })),
    ...wardMsgs.filter((m) => !m.hiddenByGiver).map((m) => ({ ...m, _kind: 'ward' })),
  ].sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));

  const left = Math.max(0, SF_DAILY_QUESTIONS - today);
  const open = wardMsgs.filter((m) => !m.hiddenByGiver && !m.answer).length;

  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await askQuestion(profile.id, me.targetId, text);
      setText('');
    } catch (err) {
      setMsg(err.message);
    }
    setBusy(false);
  };

  const handleClear = async () => {
    try {
      await clearChatHistoryForGiver(profile.id, me.targetId);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <SecretDmWindow
      title={`Chat with ${wardName}`}
      sub="You give them a gift — they do not know it is you"
      leftCount={left}
      limit={SF_DAILY_QUESTIONS}
      unreadBadge={open}
      messageCount={chat.length}
      onClearHistory={handleClear}
      placeholder={`Message ${wardName}…`}
      sendLabel="Send message"
      composerValue={text}
      onComposerChange={(v) => { setText(v); setMsg(''); }}
      composerBusy={busy}
      composerDisabled={busy || !left}
      composerErr={msg}
      onComposerSubmit={send}
    >
      {chat.length === 0 && (
        <p className="m-auto text-center font-medium text-xs sm:text-sm text-mute max-w-xs">
          No messages yet. Message {wardName} to learn what snack, drink, or little surprise would brighten their day!
        </p>
      )}
      {chat.map((item) => (
        item._kind === 'asked' ? (
          <div key={`a-${item.id}`} className="flex flex-col gap-1.5">
            <Bubble side="right" who="You (secret friend)">{item.text}</Bubble>
            {item.answer
              ? <Bubble who={wardName}>{item.answer}</Bubble>
              : <Bubble who={wardName} dim>No reply yet — {wardName} can answer anytime.</Bubble>}
          </div>
        ) : (
          <div key={`w-${item.id}`} className="flex flex-col gap-1.5">
            <Bubble who={wardName}>{item.text}</Bubble>
            {item.answer
              ? <Bubble side="right" who="You (secret friend)">{item.answer}</Bubble>
              : <ReplyBox placeholder={`Reply anonymously to ${wardName}…`} btnLabel="Reply" onSend={(t) => replyToWardMessage(profile.id, me.targetId, item.id, t)} />}
          </div>
        )
      ))}
    </SecretDmWindow>
  );
}

/* I am the one who receives gifts: identical warm DM card with my anonymous secret friend */
export function ChatFromFriend() {
  const { profile, setError } = useApp();
  const [received, setReceived] = useState([]);
  const [sentFirst, setSentFirst] = useState([]);
  const [sentToday, setSentToday] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const onErr = (e) => setError(e.message);
    const offs = [
      subscribeReceived(profile.id, setReceived, onErr),
      subscribeWardMessages(profile.id, setSentFirst, onErr),
      subscribeWardSentToday(profile.id, setSentToday, onErr),
    ];
    return () => offs.forEach((o) => o());
  }, [profile.id, setError]);

  const chat = [
    ...received.filter((q) => !q.hiddenByWard).map((q) => ({ ...q, _kind: 'fromFriend' })),
    ...sentFirst.filter((m) => !m.hiddenByWard).map((m) => ({ ...m, _kind: 'toFriend' })),
  ].sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));

  const left = Math.max(0, SF_WARD_DAILY_MESSAGES - sentToday);
  const open = received.filter((q) => !q.hiddenByWard && !q.answer).length;

  const sendFirst = async (e) => {
    e.preventDefault();
    setBusy(true);
    setMsg('');
    try {
      await sendWardMessage(profile.id, text);
      setText('');
    } catch (err) {
      setMsg(err.message);
    }
    setBusy(false);
  };

  const handleClear = async () => {
    try {
      await clearChatHistoryForWard(profile.id);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <SecretDmWindow
      title="Chat with your secret friend"
      sub="Message the person taking care of you — anonymous"
      leftCount={left}
      limit={SF_WARD_DAILY_MESSAGES}
      unreadBadge={open}
      messageCount={chat.length}
      onClearHistory={handleClear}
      placeholder="Message your secret friend…"
      sendLabel="Send message"
      composerValue={text}
      onComposerChange={(v) => { setText(v); setMsg(''); }}
      composerBusy={busy}
      composerDisabled={busy || !left}
      composerErr={msg}
      onComposerSubmit={sendFirst}
    >
      {chat.length === 0 && (
        <p className="m-auto text-center font-medium text-xs sm:text-sm text-mute max-w-xs">
          No messages yet. Send a friendly note to your secret friend, or wait for their first question!
        </p>
      )}
      {chat.map((item) => (
        item._kind === 'fromFriend' ? (
          <div key={`f-${item.id}`} className="flex flex-col gap-1.5">
            <Bubble who="Your secret friend">{item.text}</Bubble>
            {item.answer
              ? <Bubble side="right" who="You">{item.answer}</Bubble>
              : <ReplyBox placeholder="Write your reply…" btnLabel="Reply" onSend={(t) => answerQuestion(profile.id, item.id, t)} />}
          </div>
        ) : (
          <div key={`t-${item.id}`} className="flex flex-col gap-1.5">
            <Bubble side="right" who="You">{item.text}</Bubble>
            {item.answer
              ? <Bubble who="Your secret friend">{item.answer}</Bubble>
              : <Bubble who="Your secret friend" dim>Sent! Your secret friend has not replied yet.</Bubble>}
          </div>
        )
      ))}
    </SecretDmWindow>
  );
}

export function ChatRules() {
  return (
    <div className="grid grid-cols-1 gap-3">
      <Card title="Chat rules" cls="bg-white dark:bg-[#1B1E26]">
        <List mark="•" items={[
          `Both you and your secret friend can start up to ${SF_DAILY_QUESTIONS} messages a day.`,
          'The chat is anonymous: you see “Your secret friend”, never their name.',
          'Nobody is forced to reply — you can answer whenever you want.',
        ]} />
      </Card>
      <Card title="✓ Good messages · ✕ Never" cls="bg-[#FFF6D6] text-ink">
        <List mark="✓" items={['Ask about tastes, snacks, hobbies, music, allergies.', 'Be kind and a little playful.']} />
        <List mark="✕" items={['Do not ask “who are you?” and do not give hints about yourself.', 'No rude, personal or hurtful questions.']} />
      </Card>
    </div>
  );
}
