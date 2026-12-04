export type RefreshOutcome =
  /** The task ran (or was already running) and succeeded. */
  | "refreshed"
  /** The task ran (or was already running) and failed. */
  | "failed"
  /** A recent success makes another run unnecessary. */
  | "fresh"
  /** A recent failure is still backing off. */
  | "retry-later";

export type RefreshGateOptions = {
  successTtlMs: number;
  baseRetryMs: number;
  maxRetryMs: number;
  maxEntries: number;
  now?: () => number;
};

type Entry = { retryAt: number; failures: number; ok: boolean };

/**
 * Throttles an expensive refresh per key: concurrent callers share one run, a success suppresses reruns for
 * `successTtlMs`, and failures back off exponentially from `baseRetryMs` up to `maxRetryMs`.
 *
 * State lives in process memory, so on Cloud Run each instance throttles independently and forgets on restart;
 * this bounds load per instance but does not guarantee a single refresh across instances.
 */
export class RefreshGate {
  private readonly entries = new Map<string, Entry>();
  private readonly running = new Map<string, Promise<"refreshed" | "failed">>();
  private readonly now: () => number;
  private readonly options: RefreshGateOptions;

  constructor(options: RefreshGateOptions) {
    this.options = options;
    this.now = options.now ?? Date.now;
  }

  run(key: string, task: () => Promise<boolean>): Promise<RefreshOutcome> {
    const inFlight = this.running.get(key);
    if (inFlight) return inFlight;

    const entry = this.entries.get(key);
    if (entry && entry.retryAt > this.now()) return Promise.resolve(entry.ok ? "fresh" : "retry-later");

    const promise = (async () => {
      let ok = false;
      try {
        ok = await task();
      } catch {
        ok = false;
      }
      this.record(key, ok, entry?.failures ?? 0);
      return ok ? ("refreshed" as const) : ("failed" as const);
    })().finally(() => this.running.delete(key));
    this.running.set(key, promise);
    return promise;
  }

  private record(key: string, ok: boolean, previousFailures: number) {
    const failures = ok ? 0 : previousFailures + 1;
    const delay = ok
      ? this.options.successTtlMs
      : Math.min(this.options.baseRetryMs * 2 ** (failures - 1), this.options.maxRetryMs);
    this.entries.delete(key);
    this.entries.set(key, { retryAt: this.now() + delay, failures, ok });
    while (this.entries.size > this.options.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
