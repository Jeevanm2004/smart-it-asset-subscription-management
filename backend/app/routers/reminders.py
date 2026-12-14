from email.message import EmailMessage
import smtplib

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User, UserRole
from app.schemas import ReminderRequest, ReminderResponse
from app.security import require_roles
from app.services.dashboard import get_upcoming_renewals

router = APIRouter(prefix="/reminders", tags=["Email Reminders"])


@router.post("/send-upcoming", response_model=ReminderResponse)
def send_upcoming_renewal_reminders(
    payload: ReminderRequest | None = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.ADMIN, UserRole.MANAGER)),
):
    upcoming = get_upcoming_renewals(db)
    recipients = (
        [str(e) for e in payload.recipient_emails]
        if payload and payload.recipient_emails
        else [current_user.email]
    )
    subject = (
        f"[Smart IT Asset & Subscription Management System] {len(upcoming.upcoming_renewals)} "
        f"Subscription Renewal(s) Due Within 30 Days (as of {upcoming.as_of_date_ist})"
    )

    if not upcoming.upcoming_renewals:
        body = (
            f"Hello,\n\n"
            f"There are no active subscriptions renewing between "
            f"{upcoming.as_of_date_ist} and {upcoming.window_end_date_ist} (IST).\n\n"
            f"— PayAssured Smart IT Asset & Subscription Management System"
        )
    else:
        lines = [
            "Hello,",
            "",
            f"The following active subscriptions are due for renewal within 30 days "
            f"({upcoming.as_of_date_ist} to {upcoming.window_end_date_ist} IST):",
            "",
        ]
        for sub in upcoming.upcoming_renewals:
            auto_str = "Auto-Renew ON" if sub.auto_renewal else "Manual Renewal"
            lines.append(
                f"- {sub.subscription_name} ({sub.service_provider}): "
                f"INR {sub.subscription_cost} / {sub.billing_cycle.value} | "
                f"Due {sub.next_renewal_date} ({sub.days_until_renewal} days) | {auto_str}"
            )
        lines.extend(["", "— PayAssured Smart IT Asset & Subscription Management System"])
        body = "\n".join(lines)

    # Graceful dry-run preview when SMTP is not configured
    if not settings.smtp_configured:
        return ReminderResponse(
            mode="dry_run_preview",
            sent=False,
            recipients=recipients,
            subject=subject,
            renewal_count=len(upcoming.upcoming_renewals),
            message=(
                "SMTP is not configured in .env, so this reminder ran in dry-run preview mode. "
                "Configure SMTP_HOST, SMTP_USERNAME, and SMTP_PASSWORD to send real emails."
            ),
            preview_text=body,
        )

    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from_email
    msg["To"] = ", ".join(recipients)
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            if settings.smtp_use_tls:
                server.starttls()
            if settings.smtp_username and settings.smtp_password:
                server.login(settings.smtp_username, settings.smtp_password)
            server.send_message(msg)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send reminder email via SMTP: {exc}",
        )

    return ReminderResponse(
        mode="smtp",
        sent=True,
        recipients=recipients,
        subject=subject,
        renewal_count=len(upcoming.upcoming_renewals),
        message=f"Reminder email sent to {', '.join(recipients)}.",
        preview_text=body,
    )
