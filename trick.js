// The twenty one card trick. It really works: three honest answers always bring your card to the eleventh place.
export const mix = (n, rnd = Math.random) => { const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// dealt one by one, left, middle, right, seven times. In a pile the first card dealt is row 0.
export const deal = (order) => [0, 1, 2].map((k) => order.filter((_, i) => i % 3 === k));
// the pile you pointed at always goes back in the middle
export const gather = (piles, pick) => { const [a, b] = [0, 1, 2].filter((k) => k !== pick); return [...piles[a], ...piles[pick], ...piles[b]]; };
export const answer = (order) => order[10];
