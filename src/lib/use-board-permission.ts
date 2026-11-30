import { useCallback, useEffect, useRef, useState } from 'react'
import { getBoardSharing } from '../server/todo.server'

type BoardPermission = 'VIEWER' | 'EDITOR' | 'missing' | 'unknown'

export function useBoardPermission(
  board: string | undefined,
  initialRole: 'VIEWER' | 'EDITOR' | undefined,
) {
  const [checked, setChecked] = useState<{
    board: string
    role: BoardPermission
  }>()
  const request = useRef(0)
  const role = board && checked?.board === board ? checked.role : initialRole

  useEffect(() => {
    setChecked(undefined)
  }, [board, initialRole])

  const refresh = useCallback(async () => {
    if (!board) return

    const currentRequest = ++request.current
    try {
      const sharing = await getBoardSharing()
      if (currentRequest === request.current) {
        setChecked({
          board,
          role: sharing.sharedBoards.find((share) => share.user.id === board)?.role ?? 'missing',
        })
      }
    } catch {
      if (currentRequest === request.current) {
        setChecked({ board, role: 'unknown' })
      }
    }
  }, [board])

  useEffect(() => {
    if (!board) return

    const refreshVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    window.addEventListener('focus', refreshVisible)
    document.addEventListener('visibilitychange', refreshVisible)
    const interval = window.setInterval(refreshVisible, 15_000)
    return () => {
      ++request.current
      window.removeEventListener('focus', refreshVisible)
      document.removeEventListener('visibilitychange', refreshVisible)
      window.clearInterval(interval)
    }
  }, [board, refresh])

  return { role, refresh }
}
