// Fake pop-ups whose only purpose is to ruin your concentration. [emoji, headline, small print, style]
const ADS = [
  ['🌭', 'FRANK IS HAVING A CRISIS', 'He just found out what a barbecue is.', 'hot'],
  ['🥯', 'BAGEL SUES TOASTER', '"It got weird in there," says bagel.', 'news'],
  ['🥔', 'POTATO SEEKS THERAPIST', 'Has eyes. Has seen the peeler.', 'pink'],
  ['🥒', 'LOCAL PICKLE KNOWS TOO MUCH', 'The jar was never locked.', 'news'],
  ['🎖️', 'SUPREME LEADER WINS RACE', 'All other racers mysteriously retired.', 'gold'],
  ['🎖️', 'NEW LAW: TUESDAY IS BANNED', 'By order of the Supreme Leader. He hates Tuesday.', 'gold'],
  ['🏅', 'LEADER AWARDS SELF 400TH MEDAL', 'This one is for humility.', 'gold'],
  ['🗳️', 'ELECTION RESULTS ARE IN', 'Supreme Leader: 104%. Recount found more.', 'gold'],
  ['💩', 'YOU HAVE (1) NEW TURD', 'Click windscreen to accept.', 'pink'],
  ['🚽', "GARY'S DISCOUNT COLONOSCOPY", 'Now with a flashlight!', 'hot'],
  ['🍑', 'IS YOUR ASS ASLEEP?', 'Doctors say: shut up and drive.', 'pink'],
  ['🧻', 'ONE-PLY: LIVE DANGEROUSLY', 'Feel everything.', 'hot'],
  ['🍺', 'BEER: NOT A PERSONALITY', 'Kevin, this is about you.', 'gold'],
  ['📞', "YOUR CAR'S WARRANTY IS DEAD", 'We killed it. Call us back, coward.', 'news'],
  ['👵', 'GRANDMA IS IN THE LEFT LANE', 'She is doing 200. She is not okay.', 'news'],
  ['🦝', 'RACCOON ELECTED MAYOR', 'First act: open all the bins.', 'news'],
  ['🥚', 'HOT SINGLE EGGS NEAR YOU', 'Fried, 2 km away.', 'pink'],
  ['💊', 'ASK YOUR DOCTOR ABOUT FUKITOL', 'Side effects include not giving a shit.', 'hot'],
  ['🧀', 'CHEESE CAME OUT TODAY', 'As lactose. Everyone suffered.', 'pink'],
  ['📱', 'YOUR EX LIKED YOUR CRASH', 'And 47 others.', 'pink'],
  ['🐐', 'GOAT APPOINTED TRAFFIC MINISTER', 'Ate the traffic laws. Approval: 98%.', 'gold'],
  ['👀', 'STOP READING THIS', 'THERE IS A TRUCK, DUMBASS.', 'hot'],
];
export class Ads {
  constructor(root, onShow) { this.root = root; this.onShow = onShow; this.bag = []; this.reset(); }
  reset() { this.wait = 6; this.root.replaceChildren(); this.live = []; }
  update(dt, chaos) { // chaos 0..1: more of them, more often
    this.live = this.live.filter((a) => { if ((a.t -= dt) > 0) return true; a.e.remove(); return false; });
    if ((this.wait -= dt) > 0) return;
    this.wait = (10 - 5 * chaos) * (0.6 + Math.random() * 0.8);
    const spot = ['tl', 'ml', 'mr', 'br'].filter((s) => !this.live.some((a) => a.s === s)); if (this.live.length > (chaos > 0.6 ? 1 : 0)) return;
    if (!this.bag.length) this.bag = ADS.slice().sort(() => Math.random() - 0.5);
    const [icon, head, sub, style] = this.bag.pop(), s = spot[(Math.random() * spot.length) | 0], e = document.createElement('div');
    e.className = `ad ${s} ${style}`; e.style.setProperty('--r', `${(Math.random() - 0.5) * 9}deg`);
    for (const [tag, text] of [['i', icon], ['b', head], ['span', sub]]) { const n = document.createElement(tag); n.textContent = text; e.append(n); }
    this.root.append(e); this.live.push({ e, s, t: 4.6 }); this.onShow?.();
  }
}
