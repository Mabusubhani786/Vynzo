import { Skeleton } from "@/components/ui/skeleton"
import { useEffect, useState, type FormEvent } from "react"
import { FormCombobox } from "@/components/form-combobox"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { cancelTeamInvitation, inviteTeamMember, listTeamInvitations, type PendingTeamInvitation } from "../api.ts"

export function ProjectTeamInvitations({ projectId, teamId, candidates, revision }: {
  projectId: string
  teamId: string
  candidates: ReadonlyMap<string, string>
  revision: number
}) {
  const [data, setData] = useState<{ pending: PendingTeamInvitation[]; eligible_member_ids?: string[] } | null>(null)
  const items = data?.pending
  const [memberId, setMemberId] = useState("")
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const pendingIds = new Set(items?.map((item) => item.invited_member_id))
  const options = [...candidates].filter(([id]) => !pendingIds.has(id) && (!data?.eligible_member_ids || data.eligible_member_ids.includes(id)))
    .map(([value, label]) => ({ value, label }))

  useEffect(() => {
    let current = true
    void listTeamInvitations(projectId, teamId).then((data) => {
      if (current) setData(data)
    }).catch((cause: unknown) => {
      if (current) setError(cause instanceof Error ? cause.message : "Unable to load pending invitations.")
    })
    return () => { current = false }
  }, [projectId, teamId, attempt, revision])

  const update = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true)
    setError("")
    setNotice("")
    try {
      await action()
      setData(await listTeamInvitations(projectId, teamId))
      setMemberId("")
      setNotice(message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to save the invitation.")
    } finally {
      setBusy(false)
    }
  }

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!busy && options.some(({ value }) => value === memberId)) {
      void update(() => inviteTeamMember(projectId, teamId, memberId), "Invitation sent to the member’s notifications.")
    }
  }

  return (
    <section aria-label="Team invitations" className="grid gap-3">
      <div>
        <h3 className="text-sm font-semibold">Invite project members</h3>
        <p className="text-sm text-muted-foreground">Members join the team after accepting in Notifications.</p>
      </div>
      {items && options.length > 0 && (
        <form onSubmit={submit} className="flex flex-wrap items-end gap-2">
          <Field className="min-w-0 flex-1 basis-44">
            <FieldLabel htmlFor="invite-team-member">Project member</FieldLabel>
            <FormCombobox id="invite-team-member" value={memberId} onValueChange={setMemberId} options={options} />
          </Field>
          <Button type="submit" size="sm" disabled={busy || !memberId}>Send invitation</Button>
        </form>
      )}
      {items?.length ? (
        <ul className="divide-y border-y">
          {items.map((item) => (
            <li key={item.invitation_id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <div className="min-w-0">
                <p className="wrap-anywhere">{candidates.get(item.invited_member_id) ?? item.email}</p>
                <p className="text-xs text-muted-foreground">Pending · expires {new Date(item.expires_at).toLocaleDateString()}</p>
              </div>
              <Button size="sm" variant="outline" disabled={busy}
                onClick={() => void update(() => cancelTeamInvitation(projectId, teamId, item.invitation_id), "Invitation cancelled.")}>
                Cancel invitation
              </Button>
            </li>
          ))}
        </ul>
      ) : items && !options.length ? <p className="text-sm text-muted-foreground">No project members are available to invite.</p> : null}
      {!items && !error && <Skeleton className="h-12 w-full" role="status" aria-label="Loading invitations" />}
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {error && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
          {!items && <Button size="sm" variant="outline" onClick={() => { setError(""); setAttempt(attempt + 1) }}>Try again</Button>}
        </Alert>
      )}
    </section>
  )
}
