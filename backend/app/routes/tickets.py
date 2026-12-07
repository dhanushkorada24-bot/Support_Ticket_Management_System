from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from ..database import get_db
from ..models import User, Ticket, ReassignmentHistory
from ..schemas import TicketCreate, TicketOut, StatusUpdate, ReassignIn, HistoryOut
from ..security import require_role, get_current_user

router = APIRouter(prefix="/tickets", tags=["Tickets"])

def choose_agent(db: Session) -> User:
    agent = db.query(User).filter(User.role == "AGENT").order_by(User.id).first()
    if not agent:
        raise HTTPException(409, "No agents are registered yet. Register an agent first.")
    return agent

@router.post("", response_model=TicketOut, status_code=201)
def create_ticket(data: TicketCreate, db: Session = Depends(get_db),
                  customer: User = Depends(require_role("CUSTOMER"))):
    agent = choose_agent(db)
    ticket = Ticket(customer_id=customer.id, assigned_agent_id=agent.id,
                    title=data.title, description=data.description, status="OPEN")
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket

@router.get("/my-tickets", response_model=list[TicketOut])
def my_tickets(db: Session = Depends(get_db), customer: User = Depends(require_role("CUSTOMER"))):
    return db.query(Ticket).filter(Ticket.customer_id == customer.id).order_by(Ticket.id.desc()).all()

@router.patch("/{ticket_id}/status", response_model=TicketOut)
def update_status(ticket_id: int, data: StatusUpdate, db: Session = Depends(get_db),
                  agent: User = Depends(require_role("AGENT"))):
    ticket = db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket not found")
    if ticket.assigned_agent_id != agent.id:
        raise HTTPException(403, "This ticket is not assigned to you")
    ticket.status = data.status
    db.commit()
    db.refresh(ticket)
    return ticket

@router.post("/{ticket_id}/reassign", response_model=TicketOut)
def reassign(ticket_id: int, data: ReassignIn, db: Session = Depends(get_db),
             agent: User = Depends(require_role("AGENT"))):
    try:
        ticket = db.execute(
            select(Ticket).where(Ticket.id == ticket_id).with_for_update()
        ).scalar_one_or_none()
        if not ticket:
            raise HTTPException(404, "Ticket not found")
        if ticket.assigned_agent_id != agent.id:
            raise HTTPException(403, "This ticket is not assigned to you")
        if ticket.reassignment_count >= 1:
            raise HTTPException(409, "A ticket can only be reassigned once")
        new_agent = db.get(User, data.new_agent_id)
        if not new_agent or new_agent.role != "AGENT":
            raise HTTPException(400, "Target user is not a valid agent")
        if new_agent.id == agent.id:
            raise HTTPException(400, "Choose a different agent")
        history = ReassignmentHistory(ticket_id=ticket.id, from_agent_id=agent.id, to_agent_id=new_agent.id)
        ticket.assigned_agent_id = new_agent.id
        ticket.reassignment_count = 1
        db.add(history)
        db.commit()
        db.refresh(ticket)
        return ticket
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "This ticket has already been reassigned")
    except Exception:
        db.rollback()
        raise

@router.get("/{ticket_id}/history", response_model=list[HistoryOut])
def ticket_history(ticket_id: int, db: Session = Depends(get_db),
                   user: User = Depends(get_current_user)):
    ticket = db.get(Ticket, ticket_id)
    if not ticket:
        raise HTTPException(404, "Ticket not found")
    history = db.query(ReassignmentHistory).filter(ReassignmentHistory.ticket_id == ticket_id).all()
    involved_agent_ids = {h.from_agent_id for h in history} | {h.to_agent_id for h in history}
    if user.role == "CUSTOMER":
        allowed = ticket.customer_id == user.id
    else:
        allowed = ticket.assigned_agent_id == user.id or user.id in involved_agent_ids
    if not allowed:
        raise HTTPException(403, "You cannot view this ticket history")
    return history
