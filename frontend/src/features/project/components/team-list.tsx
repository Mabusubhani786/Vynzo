import { NoData } from "@/components/no-data.tsx"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import type { Team } from "../api.ts"
import { ConfirmAction } from "./confirm-action.tsx"

interface Props {
  teams: Team[]
  onAssociate?: (teamId: string) => void
  onDetach?: (teamId: string) => Promise<void>
  associatedIds?: string[]
  busy?: boolean
}

export function TeamList({
  teams,
  onAssociate,
  onDetach,
  associatedIds = [],
  busy,
}: Props) {
  if (teams.length === 0)
    return (
      <NoData text="Create a team in the workspace to add it to this project." />
    )
  return (
    <ul className="flex flex-col gap-2">
      {teams.map((team) => {
        const associated = associatedIds.includes(team.team_id)
        return (
          <li key={team.team_id}>
            <Card className="py-3">
              <CardContent className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium break-words">{team.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {team.member_ids.length}{" "}
                    {team.member_ids.length === 1 ? "member" : "members"}
                  </p>
                </div>
                {associated && onDetach ? (
                  <ConfirmAction
                    label="Remove team"
                    detail="This team will remain in the workspace. A project needs at least one active team."
                    onConfirm={() => onDetach(team.team_id)}
                    disabled={busy || associatedIds.length < 2}
                  />
                ) : onAssociate && !associated ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => onAssociate(team.team_id)}
                  >
                    Add to project
                  </Button>
                ) : null}
              </CardContent>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}
