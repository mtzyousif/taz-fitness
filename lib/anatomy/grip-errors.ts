// Named failures for the grip stage. The stage never falls back to a silent best effort: a prop it
// cannot place, or a solve that does not converge, throws one of these and leaves the hand where the
// clip put it. A grip that quietly does nothing is how a weight ends up lying on its side.

export type GripErrorCode =
  | 'missing-sidecar'
  | 'missing-anchor'
  | 'missing-bone'
  | 'bad-axis'
  | 'bad-radius'
  | 'degenerate-axis'
  | 'solve-failed';

export class GripStageError extends Error {
  readonly code: GripErrorCode;

  constructor(code: GripErrorCode, message: string) {
    super(`[grip:${code}] ${message}`);
    this.name = 'GripStageError';
    this.code = code;
  }
}
