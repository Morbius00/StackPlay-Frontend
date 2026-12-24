export interface Question {
  key: string;
  title: string;
  /** Short heading used on the profile. */
  short: string;
  why: string;
  several?: boolean;
  options: [value: string, label: string, hint: string][];
}

/** Answered so far: one value per single-choice question, a list where several are allowed. */
export type Answers = Record<string, string | string[]>;

export const picked = (answers: Answers, key: string): string[] => [answers[key] ?? []].flat();

/** An answer that means "none of these", so it cannot be combined. */
const ALONE = 'unsure';

export function choose(answers: Answers, q: Question, value: string): Answers {
  if (!q.several) return { ...answers, [q.key]: value };
  const now = picked(answers, q.key);
  const next = now.includes(value) ? now.filter((v) => v !== value) : value === ALONE ? [value] : [...now.filter((v) => v !== ALONE), value];
  return { ...answers, [q.key]: next };
}

/** The values must match the server's list in shared/onboarding.ts. */
export const QUESTIONS: Question[] = [
  {
    key: 'role', short: 'Your role', title: 'What best describes you?', why: 'So the examples fit where you are.',
    options: [
      ['student', 'Student', 'Studying or just starting out'],
      ['engineer', 'Software engineer', 'I write and ship software'],
      ['architect', 'Architect or tech lead', 'I decide how systems fit together'],
      ['manager', 'Product or engineering manager', 'I plan and review the work'],
      ['other', 'Something else', ''],
    ],
  },
  {
    key: 'purpose', short: 'Why you are here', title: 'Why are you using Stackplay?', why: 'Pick all that apply.', several: true,
    options: [
      ['work', 'For my workplace', 'Designing or reviewing real systems'],
      ['personal', 'For a personal project', 'Something I am building myself'],
      ['learning', 'To learn system design', 'Understanding how big systems work'],
      ['interview', 'To prepare for interviews', 'Practising design questions'],
      ['teaching', 'To teach others', 'Explaining designs to a class or team'],
    ],
  },
  {
    key: 'experience', short: 'Experience', title: 'How much system design have you done?', why: 'There is no wrong answer.',
    options: [
      ['new', 'I am new to it', 'Words like load balancer are still fresh'],
      ['some', 'Some', 'I know the common building blocks'],
      ['professional', 'I do it professionally', 'I have designed systems that run in production'],
    ],
  },
  {
    key: 'interest', short: 'What you want to design', title: 'What do you want to design?', why: 'Pick all that apply.', several: true,
    options: [
      ['web', 'Web or mobile app backend', 'APIs, databases, caching'],
      ['realtime', 'Real-time app', 'Chat, live tracking, collaboration'],
      ['data', 'Data pipeline', 'Events, queues, analytics'],
      ['ai', 'AI-powered product', 'Models, search, retrieval'],
      ['unsure', 'Not sure yet', 'Show me around'],
    ],
  },
];
