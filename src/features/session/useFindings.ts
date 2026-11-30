import { useCallback, useEffect, useState } from 'react'
import { listNotes, type Note, type TansaDb } from '../../data'

// The session's findings in createdAt order, read through src/data. reload() reads them
// again after a save [TAN-24].
export function useFindings(db: TansaDb, sessionId: string): { notes: Note[]; reload: () => void } {
  const [notes, setNotes] = useState<Note[]>([])
  const [version, setVersion] = useState(0)
  const reload = useCallback(() => {
    setVersion((current) => current + 1)
  }, [])

  useEffect(() => {
    let active = true
    listNotes(db, sessionId).then(
      (stored) => {
        if (active) setNotes(stored)
      },
      (error: unknown) => {
        console.error(error)
      },
    )
    return () => {
      active = false
    }
  }, [db, sessionId, version])

  return { notes, reload }
}
