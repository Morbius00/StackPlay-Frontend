import { describe, expect, it } from 'vitest';
import { titleFrom } from './title';

describe('a project name from a request', () => {
  it('keeps what is being built and drops the asking', () => {
    expect(titleFrom('I want to build a food ordering app, so could you please design the architecture for me')).toBe('Food ordering app');
    expect(titleFrom('hey Stacky, can you design an architecture for a chat app for 10,000 users?')).toBe('Chat app for 10,000 users');
    expect(titleFrom('A URL shortener')).toBe('URL shortener');
    expect(titleFrom('???')).toBe('Stacky design');
  });
});
