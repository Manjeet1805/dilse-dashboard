// The quiz on dilsemelody.com, in the order customers see it.
// "always" steps form the main funnel. The others are only shown for some occasions,
// so a lower count there is not a drop-off.
export type StageDef = { stage: string; label: string; always: boolean; group: 'arrive' | 'quiz' | 'song' | 'buy' };

export const STAGES: StageDef[] = [
  { stage: 'page_view', label: 'Opened the quiz page', always: true, group: 'arrive' },
  { stage: 'quiz_start', label: 'Saw the first question', always: true, group: 'arrive' },
  { stage: 'step:who', label: 'Who is the song for', always: true, group: 'quiz' },
  { stage: 'step:nick', label: 'Their name', always: true, group: 'quiz' },
  { stage: 'step:occ', label: 'Occasion', always: true, group: 'quiz' },
  { stage: 'step:fest', label: 'Which special day', always: false, group: 'quiz' },
  { stage: 'step:grp', label: 'Style, language and voice', always: true, group: 'quiz' },
  { stage: 'step:fam', label: 'Other family names', always: true, group: 'quiz' },
  { stage: 'step:top', label: 'What makes them special', always: false, group: 'quiz' },
  { stage: 'step:work', label: 'What they worked for', always: false, group: 'quiz' },
  { stage: 'step:from', label: 'Where they came from', always: false, group: 'quiz' },
  { stage: 'step:story', label: 'Their story', always: true, group: 'quiz' },
  { stage: 'step:mem', label: 'Most important memory', always: true, group: 'quiz' },
  { stage: 'step:rem', label: 'In memory of', always: false, group: 'quiz' },
  { stage: 'step:say', label: 'What you want to say', always: true, group: 'quiz' },
  { stage: 'step:more', label: 'Anything else', always: true, group: 'quiz' },
  { stage: 'email_view', label: 'Email step', always: true, group: 'quiz' },
  { stage: 'quiz_submit', label: 'Sent the quiz', always: true, group: 'song' },
  { stage: 'preview_ready', label: 'Preview was ready', always: true, group: 'song' },
  { stage: 'preview_play', label: 'Played the preview', always: true, group: 'song' },
  { stage: 'unlock', label: 'Clicked unlock', always: true, group: 'buy' },
  { stage: 'checkout_start', label: 'Went to checkout', always: true, group: 'buy' },
  { stage: 'purchase', label: 'Bought the song', always: true, group: 'buy' },
];

export const GROUP_LABEL: Record<StageDef['group'], string> = {
  arrive: 'Arriving',
  quiz: 'Questions',
  song: 'Song',
  buy: 'Buying',
};

export const DIMENSIONS = [
  { key: 'recipient', label: 'Recipient' },
  { key: 'occasion', label: 'Occasion' },
  { key: 'style', label: 'Style' },
  { key: 'language', label: 'Language' },
  { key: 'voice', label: 'Voice' },
  { key: 'campaign', label: 'Ad campaign' },
  { key: 'device', label: 'Device' },
  { key: 'country', label: 'Country' },
] as const;
export type DimensionKey = (typeof DIMENSIONS)[number]['key'];
