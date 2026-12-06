import Marquee from '../components/layout/Marquee.jsx';
import Header from '../components/layout/Header.jsx';
import GamePanel from '../components/games/GamePanel.jsx';
import { Step, Card, List, Banner } from '../components/games/RulesBits.jsx';
import { ERASMUS_STICKERS } from '../assets/erasmus/index.js';
import { SF_PROFILE_BONUS } from '../config/settings.js';

const IDEAS = [
  ['Stealth morning tea / coffee', 'Find out if your friend likes tea or coffee and quietly place a warm cup at their seat before the session.'],
  ['Memes & doodles', 'Draw an inside joke about the energizers or the lunch queue and slip it into their workbook.'],
  ['DJ dedication', 'Ask the party DJ to play their favourite or home-country song with an anonymous shout-out.'],
  ['Origami & comics', 'A paper crane, a tiny heart or a comic strip on a napkin — handmade means the most.'],
  ['Energy snack drop', 'After a hike or a long activity, slip an orange, a cereal bar or a local sweet into their pocket.'],
  ['Anonymous kudos', 'Write a sticky note on the Reflection wall: “your presentation today was amazing!”'],
];

export default function SecretFriendPage() {
  return (
    <>
      <Marquee items={['SECRET FRIEND PROTOCOL', '100% STEALTH', '0–2 € MAXIMUM BUDGET']} />
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 flex flex-col gap-4 sm:gap-6">
        <Header back />
        <Banner title="Secret friend" cls="bg-neon" frames={['gift1', 'gift3', 'gift2', 'gift4']}>
          The warmest Erasmus+ tradition. Sign in to your account and press one button to see whose secret friend you are. Secretly make that person’s days better — until the reveal at the final gala.
        </Banner>

        <GamePanel game="sf" />

        <section className="flex flex-col gap-2.5 sm:gap-3">
          <h2 className="text-base sm:text-xl font-extrabold uppercase">How it works — 4 steps</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            <Step n="01" tag="Join" title="Sign in" cls="bg-sun" nextArrow>
              <p>Sign in to your account (Sign in / Register at the top). Your name is used automatically. Press “Join the Secret friend game”. Then you can fill in your own profile (everything is optional) — a detailed profile gives +{SF_PROFILE_BONUS} points.</p>
            </Step>
            <Step n="02" tag="Draw" title="See who it is" cls="bg-neon" nextArrow>
              <p>Press “Show me who I am secret friend of”. You see the name of the person you secretly take care of — open their profile to see what they like, and chat with them anonymously. Nobody gets themselves, and every name is given to only one participant.</p>
            </Step>
            <Step n="03" tag="Days 2–6" title="Stealth care" cls="bg-cobalt text-white" nextArrow>
              <p>Small kind gestures: a note, tea, a snack, a song. Never about money — about attention. Ask your person up to 5 messages a day in the secret chat.</p>
            </Step>
            <Step n="04" tag="Final gala" title="The reveal" cls="bg-hot text-white">
              <p>Your friend sits in the middle and gets 3 guesses. Then you say “It was me!”, hug and give a postcard.</p>
            </Step>
          </div>
        </section>

        <section className="flex flex-col gap-2.5 sm:gap-3">
          <h2 className="text-base sm:text-xl font-extrabold uppercase flex flex-wrap items-center gap-2">
            <img src={ERASMUS_STICKERS.gift} alt="" className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" draggable={false} />
            <span>Care idea vault</span>
            <span className="tag bg-sun align-middle !text-[10px] sm:!text-[11px]">Budget 0–2 €</span>
            <img src={ERASMUS_STICKERS.envelope} alt="" className="w-5 h-5 sm:w-6 sm:h-6 object-contain shrink-0" draggable={false} />
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4">
            {IDEAS.map(([t, d], i) => (
              <Card key={t} title={`Idea ${String(i + 1).padStart(2, '0')}`}>
                <b className="text-xs sm:text-base uppercase leading-tight">{t}</b>
                <span>{d}</span>
              </Card>
            ))}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
          <Card title="✓ Do" cls="bg-neon/40">
            <List mark="✓" items={[
              'Check allergies and diet before giving snacks.',
              'Give genuine emotions, not money: notes, encouragement, helping tidy up.',
              'Use co-conspirators — let others deliver the surprise to cover your tracks.',
            ]} />
          </Card>
          <Card title="✕ Don’t" cls="bg-hot/20">
            <List mark="✕" items={[
              'Never reveal who you are before the gala night.',
              'No hurtful pranks, scary or sarcastic jokes.',
              'No expensive gifts — Erasmus+ is about equality and inclusion.',
            ]} />
          </Card>
        </section>
      </div>
      <Marquee className="bg-neon text-ink" items={['KEEP YOUR TARGET UNNOTICED', 'REVEAL AT FAREWELL GALA', 'FUNDED BY ERASMUS+']} />
    </>
  );
}
