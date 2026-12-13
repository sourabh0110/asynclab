/** Thrown when an operation is cancelled through an AbortSignal. */
export class AbortError extends Error {
  constructor(message = 'The operation was aborted') {
    super(message)
    this.name = 'AbortError'
  }
}

/** Thrown when an operation takes longer than its time limit. */
export class TimeoutError extends Error {
  readonly ms: number
  constructor(ms: number) {
    super(`Timed out after ${ms}ms`)
    this.name = 'TimeoutError'
    this.ms = ms
  }
}

/** Thrown by the fake API to simulate a server failure. */
export class ApiError extends Error {
  readonly status: number
  constructor(status: number, message = `Request failed with status ${status}`) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export const isAbortError = (e: unknown): e is AbortError =>
  e instanceof Error && e.name === 'AbortError'

export const isTimeoutError = (e: unknown): e is TimeoutError =>
  e instanceof Error && e.name === 'TimeoutError'

/** Throws an AbortError right away if the signal is already aborted. */
export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new AbortError()
}
