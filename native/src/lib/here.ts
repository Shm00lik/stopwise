import * as Location from 'expo-location'

/** Where the phone is now. Throws if permission is refused or no fix arrives within 10 s. */
export async function here() {
  const perm = await Location.requestForegroundPermissionsAsync()
  if (perm.status !== 'granted') throw new Error('denied')
  const pos = await Promise.race([
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
    new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), 10_000)),
  ])
  return pos.coords
}
