/**
 * Error HTTP con código semántico y mensaje amigable en español.
 * El middleware central lo traduce a `{ error: { code, message } }`.
 */
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
