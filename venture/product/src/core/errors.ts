/** A refusal with a code the caller and the tests can name. */
export class Refused extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "Refused";
  }
}
