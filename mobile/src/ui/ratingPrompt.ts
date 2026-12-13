import { Effect } from "effect"
import * as Application from "expo-application"
import { useFocusEffect } from "expo-router"
import * as StoreReview from "expo-store-review"
import { useCallback } from "react"
import { Rating } from "../core/ratingPrompt"
import { act } from "./hooks"

/** Long enough for the home screen to have settled after a Disconnect. */
const SETTLE_MS = 1200

const showPrompt = Effect.promise(async () => {
  if (await StoreReview.isAvailableAsync()) await StoreReview.requestReview()
})

/** On the home screen with nothing connected: shows the system's rating prompt if one is due. */
export function useRatingPrompt(idle: boolean) {
  useFocusEffect(
    useCallback(() => {
      if (!idle) return
      const timer = setTimeout(() => {
        const version = Application.nativeApplicationVersion ?? "?"
        act(
          Rating.use((r) => r.take(version)).pipe(
            Effect.flatMap((due) => (due ? showPrompt : Effect.void))
          )
        )
      }, SETTLE_MS)
      return () => clearTimeout(timer)
    }, [idle])
  )
}
