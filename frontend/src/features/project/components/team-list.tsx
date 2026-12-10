import { NoData } from "@/components/no-data.tsx"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { Team } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"

interface Props {
  teams: Team[]
  onOpen: (teamId: string) => void
  onDetach?: (teamId: string) => Promise<void>
  associatedIds?: string[]
  busy?: boolean
}

export function TeamList({
  teams,
  onOpen,
  onDetach,
  associatedIds = [],
  busy,
}: Props) {
  if (teams.length === 0)
    return (
      <NoData text="No project teams available." />
    )
  return (
    <ul className="flex flex-col gap-2">
      {teams.map((team) => {
        const associated = associatedIds.includes(team.team_id)
        return (
          <li key={team.team_id}>
            <Card size="sm">
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{team.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {team.member_ids.length}{" "}
                    {team.member_ids.length === 1 ? "member" : "members"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => onOpen(team.team_id)}>View members</Button>
                  {associated && onDetach && (
                    <ConfirmAction
                      label="Remove team"
                      detail="Reassign its tasks before removal. A project needs at least one active team."
                      onConfirm={() => onDetach(team.team_id)}
                      disabled={busy || associatedIds.length < 2}
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}
