import { detailed } from './details';
import { PRESETS, type SeedPreset } from './presets';
import { GLOBAL_SCENARIOS, type SeedScenario } from './scenarios';
import type { ScenarioChoice } from '../simulation/store';

export const CATEGORY: Record<string, string> = {
  swiggy: 'Food delivery', zomato: 'Food delivery', uber: 'Ride hailing', ola: 'Ride hailing',
  payments: 'Payments', streaming: 'Streaming', chat: 'Chat',
  amazon: 'E-commerce', x: 'Social', instagram: 'Social', airbnb: 'Travel', bookmyshow: 'Ticketing',
  netflix: 'Streaming', spotify: 'Music', dropbox: 'File storage', discord: 'Chat', googlepay: 'Payments', zoom: 'Video calls',
  chatgpt: 'AI', claude: 'AI', figma: 'Collaboration', flipkart: 'E-commerce', googlemaps: 'Maps', github: 'Developer tools', tiktok: 'Social',
};
export const DIFFICULTY: Record<string, string> = {
  swiggy: 'Intermediate', zomato: 'Intermediate', uber: 'Advanced', ola: 'Advanced',
  payments: 'Intermediate', streaming: 'Beginner', chat: 'Intermediate',
  amazon: 'Intermediate', x: 'Advanced', instagram: 'Intermediate', airbnb: 'Intermediate', bookmyshow: 'Advanced',
  netflix: 'Intermediate', spotify: 'Intermediate', dropbox: 'Intermediate', discord: 'Advanced', googlepay: 'Advanced', zoom: 'Advanced',
  chatgpt: 'Advanced', claude: 'Advanced', figma: 'Advanced', flipkart: 'Advanced', googlemaps: 'Advanced', github: 'Intermediate', tiktok: 'Intermediate',
};
export const DISCLAIMER = 'A simplified model made for learning. It is not the real architecture of any company.';

const DETAILED = PRESETS.map(detailed);
/** Each preset comes in two levels: the simple core of the design, or that with its supporting parts. */
export const presetsAt = (detail: boolean): SeedPreset[] => (detail ? DETAILED : PRESETS);
export const presetBySlug = (slug: string, detail: boolean) => presetsAt(detail).find((p) => p.slug === slug);
export const choices = (list: SeedScenario[]): ScenarioChoice[] => list.map((s) => ({ id: s.key, title: s.title, story: s.story, question: s.question, config: s.config }));
export const globalChoices = choices(GLOBAL_SCENARIOS);
export { PRESETS };
