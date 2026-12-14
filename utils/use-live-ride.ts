// The open ride, as the native service last saw it. The service does the polling (so it keeps working with
// the screen locked); the app only reads what it saved.
import { useFocusEffect } from 'expo-router'
import { useCallback, useState } from 'react'
import { RideState, TaillightLive } from '@/modules/taillight-live'
import { currentRide, Ride } from '@/utils/rides'

export function useLiveRide(pollMs = 2000) {
  const [ride, setRide] = useState<Ride | undefined>()
  const [live, setLive] = useState<RideState | null>(null)
  const [running, setRunning] = useState(false)
  const [loaded, setLoaded] = useState(false)

  const read = useCallback(async () => {
    const r = await currentRide()
    setRide(r)
    const s = TaillightLive.getState()
    setLive(s && r && s.config?.rideId === r.id ? s : null)
    setRunning(TaillightLive.isRunning())
    setLoaded(true)
  }, [])

  useFocusEffect(
    useCallback(() => {
      read()
      const t = setInterval(read, pollMs)
      return () => clearInterval(t)
    }, [read, pollMs]),
  )

  return { ride, live, running, loaded, refresh: read }
}
