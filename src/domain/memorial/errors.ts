/** Why a rule of the memorial khatma said no. A screen turns the reason into a sentence. */
export type MemorialRefusal =
  'name-empty' | 'name-too-long' | 'not-a-reader' | 'part-taken' | 'khatma-complete';

export class MemorialRefusalError extends Error {
  readonly reason: MemorialRefusal;

  constructor(reason: MemorialRefusal) {
    super(`Memorial khatma: ${reason}`);
    this.name = 'MemorialRefusalError';
    this.reason = reason;
  }
}
