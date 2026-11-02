import type { AskOutcome } from '@/components/site/rag-lab/run';
import type { Architecture } from '@/lib/rag-lab/schema';

export interface OutcomeCopy {
  title: string;
  body: string;
}

// When the p90 is at least twice the median, the slow tail is common enough to mention before it happens.
const LONG_TAIL_RATIO = 2;

export function formatWait(seconds: number): string {
  if (seconds < 90) return `${Math.max(1, Math.round(seconds))} s`;
  if (seconds < 50 * 60) return `${Math.round(seconds / 60)} minutes`;
  const hours = Math.round(seconds / 3600);
  return hours === 1 ? 'an hour' : `${hours} hours`;
}

function inAbout(retryAfterS: number | null, fallback: string): string {
  return retryAfterS === null
    ? fallback
    : `in about ${formatWait(retryAfterS)}`;
}

// Never a countdown: typical_s sets the normal expectation, slow_s drives the copy once the two diverge.
export function waitingLine(
  architecture: Architecture,
  elapsedS: number,
): string {
  const { name, typical_s: typical, slow_s: slow } = architecture;
  if (elapsedS < typical) {
    const tail =
      slow >= typical * LONG_TAIL_RATIO
        ? `, though some take ${slow} s or more`
        : '';
    return `${name} is working. Its answers usually take about ${typical} s${tail}.`;
  }
  if (elapsedS < slow) {
    return `Longer than its usual ${typical} s. ${name} can take up to ${slow} s on some questions.`;
  }
  return `Slower than most of its answers, and still working. When the model service is rate limited, one answer can take a minute or two.`;
}

export function describeOutcome(
  outcome: AskOutcome,
  architectureName: string,
): OutcomeCopy {
  switch (outcome.kind) {
    case 'busy':
      return {
        title: 'Someone else is asking',
        body: 'The demo answers one question at a time, and it is busy right now. Ask again when you like; that try counts as a new question.',
      };
    case 'failed':
      return outcome.code === 'upstream_busy'
        ? {
            title: 'The model service was busy',
            body: `${architectureName} could not finish this answer because the model service stayed rate limited. Give it a minute and ask again.`,
          }
        : {
            title: 'Something went wrong',
            body: `${architectureName} hit an error while answering. Asking again usually works.`,
          };
    case 'rate_limited':
      return {
        title: 'Too many questions at once',
        body: `That was a lot of questions in a short window. Wait ${outcome.retryAfterS === null ? 'a minute' : `about ${formatWait(outcome.retryAfterS)}`}, then ask again.`,
      };
    case 'daily_cap':
      return {
        title: 'The demo is done for now',
        body: `It has used today's allowance of model calls. It should open again ${inAbout(outcome.retryAfterS, 'later')}, possibly sooner.`,
      };
    case 'visitor_limit':
      return {
        title: 'You have asked a lot today',
        body: `The demo shares a small allowance across visitors, and this browser has used its share. It should open again ${inAbout(outcome.retryAfterS, 'later')}.`,
      };
    case 'lost':
      return {
        title: 'This answer was lost',
        body: 'The server let go of it, after a restart or because this tab sat hidden for a while. Nothing is wrong with your question. Ask it again.',
      };
    case 'unavailable':
      switch (outcome.code) {
        case 'not_ready':
          return {
            title: 'Still starting up',
            body: `The demo backend is running its startup checks. Try again ${inAbout(outcome.retryAfterS, 'shortly')}.`,
          };
        case 'store_mismatch':
          return {
            title: 'Not serving right now',
            body: 'The demo backend is refusing questions until it is rebuilt. Please try again later.',
          };
        case 'not_configured':
          return {
            title: 'Not set up here',
            body: 'The demo backend is not configured on this deployment.',
          };
        case 'space_unavailable':
          return {
            title: 'No reply from the demo backend',
            body: 'It may be waking up. Try again in a moment.',
          };
      }
      break;
    case 'gave_up':
      return {
        title: 'I stopped waiting',
        body: `No answer after ${formatWait(outcome.budgetS)}, which is far past what ${architectureName} normally needs. Ask again to retry.`,
      };
    case 'rejected':
      return { title: 'That question was not accepted', body: outcome.message };
    case 'done':
    case 'local':
    case 'aborted':
      break;
  }
  return { title: '', body: '' };
}

// The twin's injection quips speak as the twin, so the demo answers in its own words.
export const INJECTION_REPLY =
  'That reads like an attempt to change my instructions. This demo only answers questions about its corpus, so try one of the sample questions instead.';

export function localNote(reason: 'meta' | 'injection'): string {
  return reason === 'meta'
    ? 'Answered by the page from its own notes: no model call, nothing counted.'
    : 'Answered by the page: nothing reached a model, nothing counted.';
}
