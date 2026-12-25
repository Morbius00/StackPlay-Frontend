/** A short file name from a request: "I want to build a food ordering app, so…" becomes "Food ordering app". */
export function titleFrom(prompt: string): string {
  // Greetings go first, or their comma would cut the request off.
  const asked = prompt.replace(/\s+/g, ' ').trim().replace(/^(?:(?:hey|hi|hello)\b[,!\s]*)?(?:stacky\b[,!:\s]*)?/i, '');
  const first = asked.split(/[.!?;\n]|,(?!\d)| so (?:could|can|please)\b/i)[0] ?? '';
  const name = first
    .replace(/^(?:(?:i(?:'d| would)? (?:want|like|need) to|i am|i'm|could you|can you|would you|please|help me|let'?s)\s+)*/i, '')
    .replace(/^(?:(?:build|building|design|designing|create|creating|make|making|architect)\s+)?(?:me\s+)?(?:(?:a|an|the)\s+)?/i, '')
    .replace(/^architecture (?:for|of) (?:(?:a|an|the|my)\s+)?/i, '')
    .trim()
    .slice(0, 60)
    .trim();
  return name ? name[0]!.toUpperCase() + name.slice(1) : 'Stacky design';
}
