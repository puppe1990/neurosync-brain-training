export class DuelError extends Error {
  constructor(status, message) {
    super(message)
    this.name = 'DuelError'
    this.status = status
  }
}
