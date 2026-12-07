from pydantic import BaseModel, EmailStr, Field, ConfigDict
from typing import Literal
from datetime import datetime

Role = Literal["CUSTOMER", "AGENT"]
Status = Literal["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"]

class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8)
    role: Role

class LoginIn(BaseModel):
    email: EmailStr
    password: str

class UserOut(BaseModel):
    id: int
    name: str
    email: EmailStr
    role: Role
    model_config = ConfigDict(from_attributes=True)

class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut

class TicketCreate(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    description: str = Field(min_length=5)

class StatusUpdate(BaseModel):
    status: Status

class ReassignIn(BaseModel):
    new_agent_id: int

class TicketOut(BaseModel):
    id: int
    customer_id: int
    assigned_agent_id: int
    title: str
    description: str
    status: Status
    reassignment_count: int
    created_at: datetime | None = None
    model_config = ConfigDict(from_attributes=True)

class HistoryOut(BaseModel):
    id: int
    ticket_id: int
    from_agent_id: int
    to_agent_id: int
    reassigned_at: datetime | None = None
    model_config = ConfigDict(from_attributes=True)
