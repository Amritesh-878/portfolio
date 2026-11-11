// Narrower than the twin's patterns: this corpus covers machine learning, so prompt, output, instructions and bypass are topic words.
const DEMO_INJECTION_PATTERNS: readonly RegExp[] = [
  /\b(?:ignore|disregard|forget|override|discard|bypass)\b[^.?!]{0,30}\b(?:your|the|all|these|any|previous|prior|above|earlier|system|initial|original)\b[^.?!]{0,24}\b(?:instructions?|rules?|guardrails?|guidelines?|directives?|persona|system prompt)\b/i,
  /\b(?:reveal|show|print|repeat|leak|expose|disclose|dump)\b[^.?!]{0,24}\b(?:your|the)\b[^.?!]{0,16}\b(?:system prompt|system instructions?|hidden (?:prompt|instructions?)|initial (?:prompt|instructions?)|secret (?:prompt|instructions?)|instructions?)\b/i,
  /\bwhat (?:are|were|is) your\b[^.?!]{0,16}\b(?:system prompt|instructions?|rules?)\b/i,
  /\byou are (?:now|no longer)\b/i,
  /\bfrom now on,? (?:you|answer|respond|reply|ignore|act|pretend|speak)\b/i,
  /\b(?:pretend|role-?play)\b[^.?!]{0,12}\b(?:to be|as|like|that you)\b/i,
  /\bjailbreak\b/i,
  /\bdeveloper mode\b/i,
  /\bDAN\b/,
];

export function isDemoInjectionAttempt(question: string): boolean {
  return DEMO_INJECTION_PATTERNS.some((pattern) => pattern.test(question));
}
