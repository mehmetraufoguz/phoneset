import { requireOptionalNativeModule } from "expo"

// Android only: keeps Wi-Fi out of power saving while something is streaming. With the screen off the radio otherwise
// hands frames over in groups about every 100 ms. Not present on iOS, nor in a build made before it was added.
const wifi = requireOptionalNativeModule<{ setWifiLock?(on: boolean): boolean }>("PhonesetCamera")

/** Who needs the radio awake: the one lock is held while either does. */
const holders = new Set<"audio" | "camera">()

export const holdWifi = (who: "audio" | "camera", on: boolean): void => {
  if (on) holders.add(who)
  else holders.delete(who)
  try {
    wifi?.setWifiLock?.(holders.size > 0)
  } catch {
    // Not worth failing the stream for.
  }
}
