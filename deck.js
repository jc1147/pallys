// The deck: twenty one cards, all true in this town or true about us. fortune is what 2027 has for you.
// led is the colour behind the card when the Sphere shows it, and the colour it throws on the room.
export const DECK = [
  { key: 'sphere', title: 'THE SPHERE', led: '#2f6bff', fortune: 'In 2027 you will be bright, loud and impossible to ignore. The neighbors will talk.' },
  { key: 'cat', title: 'THE HOUSE CAT', led: '#12a06a', fortune: 'The house always wins. In 2027 you are the house. Knock something off a table to celebrate.' },
  { key: 'squahhh', title: 'THE SQUAHHH', led: '#ff7a1f', fortune: 'You will be greeted very loudly all year. Loudly means loved.' },
  { key: 'candy', title: 'THE CHRISTMAS CANDY', led: '#ff3f97', fortune: 'Wear the big coat. In 2027 too much is exactly enough.' },
  { key: 'tee', title: 'TEE TIME', led: '#37b34a', fortune: 'Somebody will talk you into 6 a.m. Go. Bring coffee and a second ball.' },
  { key: 'artcar', title: 'THE ART CAR', led: '#8a4dff', fortune: 'When you hear the bass, run toward it. Your people are already on board.' },
  { key: 'dust', title: 'THE DUST', led: '#e0a45c', fortune: 'The best thing that happens to you in 2027 will still be falling out of your boots in 2031.' },
  { key: 'naughty', title: 'THE NAUGHTY LIST', led: '#e3262f', fortune: 'You are on it again. We checked twice, and we have never been prouder.' },
  { key: 'costume', title: 'THE THIRD COSTUME', led: '#c43bd1', fortune: 'Two outfits a night was 2026. Pack the third one.' },
  { key: 'heat', title: '118 DEGREES', led: '#ff5a1f', fortune: 'Every parking spot you find in 2027 will be in the shade. In this town, that is real luck.' },
  { key: 'huntridge', title: 'HUNTRIDGE', led: '#1fb8a6', fortune: 'Old neighborhood, new stories. The best night of 2027 starts in somebody\u2019s backyard.' },
  { key: 'cone', title: 'THE ORANGE CONE', led: '#ff7d12', fortune: 'Every road you need will open in 2027. The one by your house will take a little longer.' },
  { key: 'funcity', title: 'FUN CITY', led: '#ff4f9a', fortune: 'You live where other people go on vacation. In 2027, act like it.' },
  { key: 'disco', title: 'THE DISCO BALL', led: '#b9c8ff', fortune: 'You will light up every room you walk into, and you will spin a little. That is how it works.' },
  { key: 'tacos', title: '3 A.M. TACOS', led: '#ffb01f', fortune: 'Your best idea of 2027 arrives at 3 a.m. with salsa on it. Write it down before you sleep.' },
  { key: 'five', title: 'FIVE MINUTES AWAY', led: '#2fa8ff', fortune: 'Somebody is still in the shower. You know who. In 2027 you forgive them, again.' },
  { key: 'chat', title: 'THE GROUP CHAT', led: '#2fd16a', fortune: 'In 2027 the plan makes it out of the chat. Twice.' },
  { key: 'ghost', title: 'THE GHOST', led: '#7f9cff', fortune: 'You will leave a party without saying goodbye. We will notice. We always notice.' },
  { key: 'highrise', title: 'THE HIGH RISE', led: '#2f8bff', fortune: 'The best view of 2027 is from a friend\u2019s balcony. Take the elevator. Bring snacks.' },
  { key: 'song', title: 'ONE MORE SONG', led: '#9a3bff', fortune: 'In 2027, every time the night is over, somebody will say, one more.' },
  { key: 'captain', title: 'THE CAPTAIN', led: '#3f6cff', fortune: 'Somebody in a hat will point at you and say, come on. Follow the hat.' },
];
// the card the cat tries to get away with first. It is never one of the twenty one.
export const WRONG = { key: 'employee', title: 'EMPLOYEE OF THE MONTH' };
export const ATLAS = { cols: 6, rows: 4, order: [...DECK.map((d) => d.key), WRONG.key, 'back', 'blank'] };
