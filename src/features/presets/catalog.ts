import { PRESETS } from './presets';
import { GLOBAL_SCENARIOS, type SeedScenario } from './scenarios';
import type { ScenarioChoice } from '../simulation/store';

export const CATEGORY: Record<string, string> = {
  swiggy: 'Food delivery', zomato: 'Food delivery', uber: 'Ride hailing', ola: 'Ride hailing',
  payments: 'Payments', streaming: 'Streaming', chat: 'Chat',
  amazon: 'E-commerce', x: 'Social', instagram: 'Social', airbnb: 'Travel', bookmyshow: 'Ticketing',
};
export const DIFFICULTY: Record<string, string> = {
  swiggy: 'Intermediate', zomato: 'Intermediate', uber: 'Advanced', ola: 'Advanced',
  payments: 'Intermediate', streaming: 'Beginner', chat: 'Intermediate',
  amazon: 'Intermediate', x: 'Advanced', instagram: 'Intermediate', airbnb: 'Intermediate', bookmyshow: 'Advanced',
};
export const DISCLAIMER = 'A simplified model made for learning. It is not the real architecture of any company.';

export const presetBySlug = (slug: string) => PRESETS.find((p) => p.slug === slug);
export const choices = (list: SeedScenario[]): ScenarioChoice[] => list.map((s) => ({ id: s.key, title: s.title, story: s.story, question: s.question, config: s.config }));
export const globalChoices = choices(GLOBAL_SCENARIOS);
export { PRESETS };
