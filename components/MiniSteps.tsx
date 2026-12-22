// The little five-segment progress bar on show cards (home page and the Shows board).
import { STAGES, STAGE_INDEX, type Stage } from '../lib/data/shows';

/** The little five-segment bar on a board card. */
export function MiniSteps({ stage }: { stage: Stage }) {
  return (
    <span className="mini-steps" aria-label={`Step ${STAGE_INDEX[stage] + 1} of 5`}>
      {STAGES.map((x) => (
        <span key={x.key} className={STAGE_INDEX[x.key] <= STAGE_INDEX[stage] ? 'on' : undefined} />
      ))}
    </span>
  );
}
