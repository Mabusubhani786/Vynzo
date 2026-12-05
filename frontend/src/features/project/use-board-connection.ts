import { useEffect, useState } from "react"
import { io } from "socket.io-client"
import { refreshSession } from "@/lib/api.ts"
import { isAccessTokenExpiringSoon, readSession } from "@/lib/session-token.ts"

const apiOrigin = (
  import.meta.env.VITE_API_URL || "http://localhost:4000"
).replace(/\/$/, "")

type Status = "Connecting" | "Synced" | "Reconnecting" | "Offline"

export function useBoardConnection(
  projectId: string,
  reload: () => Promise<unknown>
) {
  const [status, setStatus] = useState<Status>("Connecting")
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    let mounted = true
    let lastReauth = 0
    let reconnectToken: string | undefined
    let reloading = false
    let reloadAgain = false
    const eventIds = new Set<string>()
    const socket = io(apiOrigin, {
      autoConnect: false,
      reconnectionAttempts: 5,
      auth: (send) => {
        if (reconnectToken) {
          send({ token: reconnectToken, projectId })
          reconnectToken = undefined
          return
        }
        const current = readSession()?.access_token
        if (current && !isAccessTokenExpiringSoon(current)) {
          send({ token: current, projectId })
        } else {
          void refreshSession()
            .then(({ access_token }) => {
              if (mounted) send({ token: access_token, projectId })
            })
            .catch(() => {
              if (mounted) send({ token: current, projectId })
            })
        }
      },
    })

    const reloadBoard = async () => {
      if (reloading) {
        reloadAgain = true
        return
      }
      reloading = true
      try {
        do {
          reloadAgain = false
          await reload()
          if (mounted) setRevision((previous) => previous + 1)
        } while (mounted && reloadAgain)
      } catch {
        if (mounted) setStatus("Offline")
      } finally {
        reloading = false
      }
    }

    socket.on("connect", () => {
      setStatus("Synced")
      void reloadBoard()
    })
    socket.on("disconnect", (reason) => {
      const canReauth =
        reason === "io server disconnect" && Date.now() - lastReauth > 60_000
      if (canReauth) {
        setStatus("Reconnecting")
        lastReauth = Date.now()
        void refreshSession()
          .then(({ access_token }) => {
            if (!mounted) return
            reconnectToken = access_token
            socket.connect()
          })
          .catch(() => {
            if (mounted) setStatus("Offline")
          })
      } else {
        setStatus(socket.active ? "Reconnecting" : "Offline")
      }
      if (!socket.active) void reloadBoard()
    })
    socket.on("connect_error", () =>
      setStatus(socket.active ? "Reconnecting" : "Offline")
    )
    const offline = () => setStatus("Offline")
    socket.io.on("reconnect_failed", offline)
    socket.on("project:access-changed", () => void reloadBoard())
    socket.on(
      "project:changed",
      (event: { eventId: string; projectId: string }) => {
        if (event.projectId !== projectId || eventIds.has(event.eventId)) return
        if (eventIds.size >= 100) {
          const oldest = eventIds.values().next().value
          if (oldest !== undefined) eventIds.delete(oldest)
        }
        eventIds.add(event.eventId)
        void reloadBoard()
      }
    )
    socket.connect()
    return () => {
      mounted = false
      socket.io.off("reconnect_failed", offline)
      socket.removeAllListeners()
      socket.disconnect()
    }
  }, [projectId, reload])

  return { status, revision }
}
