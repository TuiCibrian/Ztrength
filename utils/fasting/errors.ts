export type FastingErrorCode =
  | 'INVALID_PLAN'
  | 'INVALID_TARGET'
  | 'INVALID_START_TIME'
  | 'INVALID_END_TIME'
  | 'FUTURE_TIME'
  | 'OVERLAP'
  | 'OPEN_FAST'
  | 'NO_OPEN_FAST'
  | 'ALREADY_FINISHED'
  | 'NOT_FINISHED'
  | 'END_BEFORE_START'
  | 'NOT_FOUND';

export class FastingError extends Error {
  readonly code: FastingErrorCode;

  constructor(code: FastingErrorCode, message: string) {
    super(message);
    this.name = 'FastingError';
    this.code = code;
  }
}

const ERROR_KEY_BY_CODE: Record<FastingErrorCode, string> = {
  INVALID_PLAN: 'food.fasting.errors.generic',
  INVALID_TARGET: 'food.fasting.errors.generic',
  INVALID_START_TIME: 'food.fasting.errors.generic',
  INVALID_END_TIME: 'food.fasting.errors.generic',
  FUTURE_TIME: 'food.fasting.errors.futureTime',
  OVERLAP: 'food.fasting.errors.overlap',
  OPEN_FAST: 'food.fasting.errors.openFast',
  NO_OPEN_FAST: 'food.fasting.errors.noOpenFast',
  ALREADY_FINISHED: 'food.fasting.errors.alreadyFinished',
  NOT_FINISHED: 'food.fasting.errors.notFinished',
  END_BEFORE_START: 'food.fasting.errors.endBeforeStart',
  NOT_FOUND: 'food.fasting.errors.notFound',
};

export function fastingErrorCode(error: unknown): FastingErrorCode | null {
  return error instanceof FastingError ? error.code : null;
}

export function fastingErrorMessageKey(error: unknown): string {
  const code = fastingErrorCode(error);
  return code ? ERROR_KEY_BY_CODE[code] : 'food.fasting.errors.generic';
}
