import { useEffect, useState } from 'react'
import { onSnapshot } from 'firebase/firestore'

/** Live query → array of {id, ...data}. Pass null to skip. `key` re-subscribes when it changes. */
export function useLiveQuery(q, key) {
  const [state, setState] = useState({ data: [], loading: !!q, error: null })
  useEffect(() => {
    if (!q) { setState({ data: [], loading: false, error: null }); return undefined }
    setState((s) => ({ ...s, loading: true }))
    return onSnapshot(
      q,
      (snap) => setState({ data: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false, error: null }),
      (error) => { console.error(error); setState({ data: [], loading: false, error }) },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}

/** Live single document → {id, ...data} | null. */
export function useLiveDoc(ref, key) {
  const [state, setState] = useState({ data: null, loading: !!ref })
  useEffect(() => {
    if (!ref) { setState({ data: null, loading: false }); return undefined }
    return onSnapshot(ref, (s) => setState({ data: s.exists() ? { id: s.id, ...s.data() } : null, loading: false }),
      () => setState({ data: null, loading: false }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return state
}
