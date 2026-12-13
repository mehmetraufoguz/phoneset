/**
 * When to ask for an App Store rating: rarely, and only of someone the app has been working for.
 *
 * A day is "good" when a microphone, headphones or camera stayed on for ten minutes with no error. After three good days
 * the next good session that the person ends themselves is followed by the system's rating prompt, on the home screen.
 * Never while streaming, never after a failed connection, at most once for a version, and the three days are counted
 * again from nothing after each ask. The system itself shows its prompt at most three times a year.
 */
import { NEEDS_SUBSCRIPTION, type SessionState } from "./session"

export const GOOD_SESSION_MS = 10 * 60 * 1000
export const GOOD_DAYS_NEEDED = 3

/** What is kept between runs. */
export interface RatingRecord {
  /** The good days since the last ask, oldest first. */
  readonly days: ReadonlyArray<string>
  /** The app version that last asked. */
  readonly askedFor: string | null
}

export const EMPTY_RECORD: RatingRecord = { days: [], askedFor: null }

export const parseRecord = (raw: string | undefined): RatingRecord => {
  if (raw === undefined) return EMPTY_RECORD
  try {
    const o = JSON.parse(raw) as { days?: unknown; askedFor?: unknown } | null
    return {
      days: Array.isArray(o?.days) ? o.days.filter((d): d is string => typeof d === "string") : [],
      askedFor: typeof o?.askedFor === "string" ? o.askedFor : null
    }
  } catch {
    return EMPTY_RECORD
  }
}

const two = (n: number) => (n < 10 ? `0${n}` : `${n}`)

/** The calendar day where the phone is, "2026-12-13". */
export const dayOf = (ms: number): string => {
  const d = new Date(ms)
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

export const withDay = (record: RatingRecord, day: string): RatingRecord =>
  record.days.includes(day)
    ? record
    : { ...record, days: [...record.days, day].slice(-GOOD_DAYS_NEEDED) }

export const shouldAsk = (record: RatingRecord, version: string): boolean =>
  record.days.length >= GOOD_DAYS_NEEDED && record.askedFor !== version

export const asked = (version: string): RatingRecord => ({ days: [], askedFor: version })

/** What has been seen of the connection that is open now. */
export interface Watch {
  readonly connected: boolean
  /** Since when something has been streaming without an error, or null. */
  readonly since: number | null
  /** This connection has already made its day a good one. */
  readonly counted: boolean
  /** A stream reported an error during this connection. */
  readonly broken: boolean
}

export const NO_WATCH: Watch = { connected: false, since: null, counted: false, broken: false }

/** goodDay: count today. ended: a good session was closed, a prompt may follow. failed: do not ask in this run. */
export type RatingEvent = "none" | "goodDay" | "ended" | "failed"

/**
 * Looks at one session state. It goes by the time between states, not by a timer: with the screen off a phone does not
 * run JavaScript timers, but the states keep coming with the network traffic.
 */
export const observe = (
  watch: Watch,
  state: SessionState,
  now: number
): { readonly watch: Watch; readonly event: RatingEvent } => {
  if (state._tag === "Failed") return { watch: NO_WATCH, event: "failed" }
  if (state._tag === "Idle") {
    const ended = watch.connected && watch.counted && !watch.broken
    return { watch: NO_WATCH, event: ended ? "ended" : "none" }
  }
  // Connecting again (a dropped link, or another PC) starts from nothing.
  if (state._tag !== "Connected") return { watch: NO_WATCH, event: "none" }

  const streaming = state.mic.on || state.speaker.on || state.video.on
  // Being told the camera needs a subscription is not the app failing.
  const video = state.video.error === NEEDS_SUBSCRIPTION ? null : state.video.error
  const error = Boolean(state.mic.error || state.speaker.error || video)
  const since = streaming && !error ? (watch.since ?? now) : null
  const good = !watch.counted && since !== null && now - since >= GOOD_SESSION_MS
  return {
    watch: {
      connected: true,
      since,
      counted: watch.counted || good,
      broken: watch.broken || error
    },
    event: good ? "goodDay" : "none"
  }
}
