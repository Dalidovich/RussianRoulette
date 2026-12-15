export const EVENTS = {
  stranger: { options: ['play', 'leave'] },
  gunsmith: { options: ['upgrade', 'leave'], cost: { upgrade: 40 } },
  cardtable: { options: ['buy', 'leave'], cost: { buy: 30 } },
  flask: { options: ['drink', 'leave'] },
  body: { options: ['search', 'leave'] },
  confession: { options: ['confess', 'leave'] },
  debt: { options: ['sign', 'leave'] },
  mirror: { options: ['look', 'leave'] },
  bet: { options: ['bet', 'leave'], cost: { bet: 25 } },
  doctor: { options: ['treat', 'leave'], cost: { treat: 45 } },
  lifebet: { options: ['sell', 'leave'] },
};
