import { NoData } from "@/components/no-data.tsx";
import { Button } from "@/components/ui/button";
import type { Team } from "../api.ts";

interface Props {
  teams: Team[];
  onAssociate?: (teamId: string) => Promise<void>;
  associatedIds?: string[];
}

export function TeamList({ teams, onAssociate, associatedIds = [] }: Props) {
  if (teams.length === 0) return <NoData text="No teams yet. Create one in the workspace." />;
  return (
    <div className="flex flex-col gap-2">
      {teams.map((team) => (
        <div key={team.team_id} className="vynzo-row">
          <div>
            <p className="font-medium">{team.name}</p>
            <p className="font-mono text-xs text-muted-foreground">{team.team_id}</p>
          </div>
          {onAssociate ? (
            <Button
              type="button"
              className="vynzo-btn vynzo-btn-secondary"
              disabled={associatedIds.includes(team.team_id)}
              onClick={() => void onAssociate(team.team_id)}
            >
              {associatedIds.includes(team.team_id) ? "Added" : "Add to project"}
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
