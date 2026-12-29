from pydantic import BaseModel


class DashboardSummaryResponse(BaseModel):
    total_workspaces: int
    total_tasks: int
    my_assigned_tasks: int
    tasks_by_status: dict[str, int]
    total_team_members: int
