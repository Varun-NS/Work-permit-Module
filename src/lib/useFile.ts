import { useEffect, useState } from 'react'
import { getFile } from './files'

/** Load a stored file (data URL) from IndexedDB with loading / missing states. */
export function useFile(id?: string) {
  const [state, setState] = useState<{ loading: boolean; url?: string; missing?: boolean }>({ loading: !!id })
  useEffect(() => {
    if (!id) {
      setState({ loading: false })
      return
    }
    let alive = true
    setState({ loading: true })
    getFile(id)
      .then((url) => alive && setState({ loading: false, url, missing: !url }))
      .catch(() => alive && setState({ loading: false, missing: true }))
    return () => {
      alive = false
    }
  }, [id])
  return state
}
