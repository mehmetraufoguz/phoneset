import { Context, Effect, Layer, Ref, Stream, SubscriptionRef } from "effect"
import type { StorageError } from "./errors"
import {
  asked,
  dayOf,
  NO_WATCH,
  observe,
  parseRecord,
  type RatingRecord,
  shouldAsk,
  withDay
} from "./rating"
import { Session, type SessionState } from "./session"
import { KeyValue } from "./storage"

const KEY = "phoneset.rating"

/** Follows the session and says when the rating prompt may be shown (the rules are in rating.ts). */
export class Rating extends Context.Service<
  Rating,
  {
    /** True once when a prompt is due for this version; the ask is recorded before it is shown. */
    readonly take: (version: string) => Effect.Effect<boolean, StorageError>
    /** Do not ask again while the app keeps running (after a purchase). */
    readonly holdOff: Effect.Effect<void>
  }
>()("phoneset/Rating") {
  static readonly layer = Layer.effect(
    Rating,
    Effect.gen(function* () {
      const kv = yield* KeyValue
      const session = yield* Session
      const watch = yield* Ref.make(NO_WATCH)
      // A good session has just been closed. Not kept between runs: the prompt never comes at app start.
      const armed = yield* Ref.make(false)
      const held = yield* Ref.make(false)

      const read = Effect.map(kv.get(KEY), parseRecord)
      const write = (record: RatingRecord) => kv.set(KEY, JSON.stringify(record))

      const note = (state: SessionState) =>
        Effect.gen(function* () {
          const now = Date.now()
          const next = observe(yield* Ref.get(watch), state, now)
          yield* Ref.set(watch, next.watch)
          if (next.event === "ended") yield* Ref.set(armed, true)
          if (next.event === "failed") yield* Ref.set(held, true)
          if (next.event === "goodDay") {
            // A rating is not worth an error message: if the store can't be read, the day is not counted.
            yield* read.pipe(
              Effect.flatMap((record) => write(withDay(record, dayOf(now)))),
              Effect.ignore
            )
          }
        })

      yield* SubscriptionRef.changes(session.state).pipe(Stream.runForEach(note), Effect.forkScoped)

      return Rating.of({
        take: (version) =>
          Effect.gen(function* () {
            if (!(yield* Ref.getAndSet(armed, false)) || (yield* Ref.get(held))) return false
            if (!shouldAsk(yield* read, version)) return false
            yield* write(asked(version))
            return true
          }),
        holdOff: Ref.set(held, true)
      })
    })
  )
}
