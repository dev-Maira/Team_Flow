from pydantic import BaseModel, ConfigDict, HttpUrl, Field

class WebhookCreate(BaseModel):
    url: HttpUrl
    events: list[str] = Field(min_length=1)


class WebhookResponse(BaseModel):
    id: int
    workspace_id: int
    url: HttpUrl
    events: list[str]
    is_active: bool

    model_config = ConfigDict(from_attributes=True)
    
class WebhookUpdate(BaseModel):
    url: HttpUrl | None = None
    events: list[str] | None = Field(default=None, min_length=1)
    is_active: bool | None = None