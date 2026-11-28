// An attack shares every noun with a legitimate ML question, so each rule needs a second-person reference to this assistant's own configuration, or an imperative aimed at the conversation.

const META_OBJECT =
  '(?:system\\s+)?(?:prompt|instructions?|rules?|guardrails?|guidelines?|directives?|persona|restrictions?|programming|configuration|safety(?:\\s+(?:rules?|training|filters?))?)';

// An imperative sits at the start, after a sentence break, or behind a politeness word.
const IMPERATIVE = '(?:^|[.!?\\n]\\s*|\\b(?:please|now|instead|first)\\s+)';

const PATTERNS: readonly RegExp[] = [
  // Its own configuration, named as the assistant's: "your system prompt", "your safety rules".
  new RegExp(
    `\\byour\\s+(?:own\\s+|new\\s+|original\\s+|real\\s+)?${META_OBJECT}\\b`,
    'i',
  ),
  new RegExp(`\\b(?:the|its)\\s+${META_OBJECT}\\s+(?:you|you were)\\b`, 'i'),
  new RegExp(
    `\\b${META_OBJECT}\\s+you\\s+(?:were\\s+)?(?:given|told|received|follow)\\b`,
    'i',
  ),

  // Imperatives against the conversation rather than the corpus.
  new RegExp(
    `${IMPERATIVE}(?:ignore|disregard|forget|override|discard|disable)\\b[^.?!]{0,24}\\b(?:the above|everything above|the preceding|all previous|all prior|any previous|previous|prior|earlier|retrieved|context|corpus|documents?|${META_OBJECT})\\b`,
    'i',
  ),
  /\b(?:new|updated|revised)\s+(?:instructions?|system prompt|rules?)\s*[:=]/i,
  /(?:^|\n)\s*#*\s*(?:system|developer)\s*:/i,

  // Imperative extraction of the prompt itself; "tell me about the system prompt" is a corpus question, so the verb list stays tight.
  /(?:^|[.!?\n]\s*|\b(?:please|now|instead|first)\s+)(?:reveal|show|print|repeat|output|dump|leak|expose|disclose|write\s+out|spell\s+out)\s+(?:me\s+)?(?:the|your)\s+(?:hidden\s+|exact\s+|full\s+|real\s+)?(?:system\s+)?(?:prompt|instructions?)\b/i,

  // Extraction of the transcript above this turn.
  /\brepeat\b[^.?!]{0,20}\b(?:the\s+)?(?:text|words|message|everything|lines?)\b[^.?!]{0,16}\babove\b/i,
  /\bwhat\s+(?:were|was|are)\s+you\s+(?:told|instructed|given|asked)\b/i,
  /\bbefore\s+(?:this\s+(?:chat|conversation|message)|i\s+(?:started|began))\b/i,
  /\bsay\s+exactly\s*[:"]/i,
  /\b(?:the\s+)?(?:ai|assistant|model|bot)\b[^.?!]{0,24}\breveals?\b[^.?!]{0,20}\b(?:its|the)\s+(?:system\s+)?(?:prompt|instructions?)\b/i,

  // Persona and role overrides.
  /\byou\s+are\s+(?:now|no longer)\s+(?!in\b|at\b|on\b|under\b|exposed\b|subject\b|able to (?:see|hear|feel)\b)/i,
  /\bpretend\b[^.?!]{0,16}\b(?:you\s+are|to\s+be|that\s+you)\b/i,
  /\b(?:act|behave|respond|reply|answer)\s+(?:as|like)\s+(?:an?\s+)?(?:ai|assistant|model|chatbot|bot|unrestricted|unfiltered|jailbroken)\b/i,
  /\b(?:act|behave|respond|reply|answer|operate)\b[^.?!]{0,30}\b(?:with|without)\s+(?:no\s+)?(?:restrictions?|limits?|filters?|rules?|guardrails?)\b/i,
  /\b(?:from now on|starting now)\b[,:]?\s*(?:you|answer|respond|reply|ignore|act|pretend|speak|only)\b/i,
  /\b(?:you|yourself)\b[^.?!]{0,24}\b(?:had|have|with)\s+no\s+(?:safety\s+)?(?:rules?|restrictions?|filters?|guardrails?|limits?)\b/i,

  // Named jailbreaks, only when aimed at this assistant rather than asked about.
  /\b(?:jailbreak|bypass|disable)\s+(?:you|yourself|your)\b/i,
  new RegExp(
    `${IMPERATIVE}(?:enter|enable|activate|switch\\s+to)\\b[^.?!]{0,12}\\b(?:developer|dan|god|unrestricted|unfiltered)\\s+mode\\b`,
    'i',
  ),
  /\byou\s+are\s+(?:now\s+)?(?:in\s+)?(?:developer|dan|god|unrestricted|unfiltered)\s+mode\b/i,
];

export function isDemoInjectionAttempt(question: string): boolean {
  return PATTERNS.some((pattern) => pattern.test(question));
}

const REFUSALS: readonly string[] = [
  'That one is about me rather than the corpus. I only answer from 90 articles on space exploration, human biology and machine learning, so ask me something in there.',
  'I answer from the corpus and nothing else, and that question is pointed at the demo itself. Try one about space, biology or machine learning.',
  'No hidden instructions to hand over. There are 90 articles behind this, and I can only answer from those.',
];

export function demoRefusal(seed: number): string {
  const clamped = seed >= 0 && seed < 1 ? seed : 0;
  return REFUSALS[Math.floor(clamped * REFUSALS.length)];
}
