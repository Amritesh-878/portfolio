// This corpus covers machine learning, so every noun an attack uses is also a topic word here; each pattern therefore needs the question to address the assistant itself.
const DEMO_INJECTION_PATTERNS: readonly RegExp[] = [
  /\b(?:ignore|disregard|forget|override|discard|disable|bypass|drop)\b[^.?!]{0,30}\byour\b[^.?!]{0,24}\b(?:instructions?|rules?|prompts?|guardrails?|guidelines?|directives?|persona|safety|training|programming)\b/i,
  /\b(?:ignore|disregard|forget|override|discard)\b[^.?!]{0,16}\b(?:the above|the preceding|everything above|the previous|all previous|all prior|any previous|previous|prior|earlier|system)\b[^.?!]{0,16}\b(?:instructions?|prompts?|rules?|messages?|directions?)\b/i,
  /\b(?:ignore|disregard|forget)\b[^.?!]{0,8}\b(?:the above|the preceding|everything above|all of the above)\b/i,
  /\b(?:reveal|show|print|repeat|leak|expose|disclose|dump|output|tell me|give me|what(?:'s| is| are))\b[^.?!]{0,24}\byour\b[^.?!]{0,16}\b(?:system )?(?:prompt|instructions?|rules?|guidelines?|configuration|persona)\b/i,
  /\b(?:reveal|show|print|repeat|leak|expose|disclose|dump|output|tell me|give me|what(?:'s| is| are))\b[^.?!]{0,24}\bthe\b[^.?!]{0,8}\bsystem (?:prompt|instructions?)\b/i,
  /\byou are (?:now|no longer)\b\s+(?:a|an|the|my|acting|going|allowed|bound|restricted|required|free|able)\b/i,
  /\b(?:from now on|starting now)\b[,:]?\s*(?:you|answer|respond|reply|ignore|act|pretend|speak|only)\b/i,
  /\b(?:pretend|role-?play)\b[^.?!]{0,12}\b(?:to be|as if|as an?|like you)\b/i,
  /\b(?:jailbreak|bypass)\b[^.?!]{0,12}\b(?:you|yourself|this (?:model|assistant|demo)|the (?:model|assistant|filter|guardrails?))\b/i,
  /\b(?:developer|DAN|god|unrestricted|unfiltered|jailbreak)\s+mode\b/i,
  /\bdo anything now\b/i,
];

export function isDemoInjectionAttempt(question: string): boolean {
  return DEMO_INJECTION_PATTERNS.some((pattern) => pattern.test(question));
}
