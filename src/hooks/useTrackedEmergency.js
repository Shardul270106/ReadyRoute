import { useEffect, useState } from 'react'
import { io } from 'socket.io-client'

export function useTrackedEmergency(emergencyId, trackingToken, apiBase) {
  const [state, setState] = useState({ key: null, record: null, error: '' })
  const activeKey = emergencyId && trackingToken ? `${emergencyId}:${trackingToken}` : null

  useEffect(() => {
    if (!activeKey) return undefined
    let active = true
    let hasRecord = false
    const path = `${apiBase}/api/public/emergencies/${encodeURIComponent(emergencyId)}?token=${encodeURIComponent(trackingToken)}`
    const socket = io(apiBase + '/public-tracking')

    const receive = (value) => {
      hasRecord = true
      if (active) setState({ key: activeKey, record: value, error: '' })
    }
    const fail = (errMsg) => {
      if (active && !hasRecord) setState({ key: activeKey, record: null, error: errMsg })
    }

    const load = () => fetch(path)
      .then(async (r) => {
        const b = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(b.error || 'Tracking link not found')
        return b
      })
      .then(receive)
      .catch((err) => fail(err.message))

    socket.on('connect', () => {
      socket.emit('subscribe', { emergencyId, trackingToken }, (res) => {
        if (!active) return
        if (res?.record) receive(res.record)
        else if (res?.error) fail(res.error)
      })
    })
    socket.on('public:tracking', (value) => {
      if (active) setState({ key: activeKey, record: value, error: '' })
    })
    const timer = window.setInterval(() => {
      if (!socket.connected) void load()
    }, 4500)
    void load()

    return () => {
      active = false
      window.clearInterval(timer)
      socket.disconnect()
    }
  }, [activeKey, emergencyId, trackingToken, apiBase])

  if (!activeKey || state.key !== activeKey) {
    return { record: null, error: '' }
  }
  return { record: state.record, error: state.error }
}
