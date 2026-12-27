/** "Open when ..." The envelopes you keep for each other. The id is stored, so never change one. */
export const OPEN_WHEN = [
  { id: 'miss', says: 'you miss me' },
  { id: 'sleep', says: 'you cannot sleep' },
  { id: 'hard', says: 'the day was too long' },
  { id: 'fight', says: 'we had a fight' },
  { id: 'small', says: 'you feel small' },
  { id: 'proud', says: 'you did something brave' },
  { id: 'rain', says: 'it rains' },
  { id: 'laugh', says: 'you need to laugh' },
] as const;
export const openWhen = (id: string) => OPEN_WHEN.find((o) => o.id === id)?.says ?? id;
