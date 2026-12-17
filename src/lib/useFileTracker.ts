import { useRef } from 'react'
import { deleteFile } from './files'

/**
 * Tracks files written to IndexedDB while a form/modal is open.
 * `discard(keep)` deletes every tracked file not in `keep` (call on cancel with [] or after save with the ids kept).
 */
export function useFileTracker() {
  const ids = useRef<string[]>([])
  const closed = useRef(false)
  return {
    track: (id: string) => {
      if (closed.current) return void deleteFile(id) // a photo that finished saving after the pop-up was closed
      ids.current.push(id)
    },
    discard: (keep: string[] = []) => {
      const k = new Set(keep)
      ids.current.filter((id) => !k.has(id)).forEach((id) => deleteFile(id))
      ids.current = []
      closed.current = true
    },
  }
}
