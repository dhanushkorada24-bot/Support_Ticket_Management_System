from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Ticket
from ..schemas import TicketOut, UserOut
from ..security import require_role

router = APIRouter(prefix="/agent", tags=["Agent"])

@router.get("/tickets", response_model=list[TicketOut])
def assigned_tickets(db: Session = Depends(get_db), agent: User = Depends(require_role("AGENT"))):
    return db.query(Ticket).filter(Ticket.assigned_agent_id == agent.id).order_by(Ticket.id.desc()).all()

@router.get("/agents", response_model=list[UserOut])
def list_agents(db: Session = Depends(get_db), agent: User = Depends(require_role("AGENT"))):
    return db.query(User).filter(User.role == "AGENT", User.id != agent.id).order_by(User.name).all()
