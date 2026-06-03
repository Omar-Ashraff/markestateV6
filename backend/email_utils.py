"""
Email utility — uses SMTP if configured, otherwise logs the link to console (dev mode).

Required .env variables for real email:
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=you@gmail.com
  SMTP_PASS=your_app_password
  FRONTEND_URL=http://localhost:5173
"""

import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

SMTP_HOST    = os.getenv("SMTP_HOST", "")
SMTP_PORT    = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER    = os.getenv("SMTP_USER", "")
SMTP_PASS    = os.getenv("SMTP_PASS", "")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")


def send_reset_email(to_email: str, name: str, token: str) -> str:
    """Send password reset email. Returns the reset link (useful in dev mode)."""
    reset_link = f"{FRONTEND_URL}/reset-password?token={token}"

    if not SMTP_HOST or not SMTP_USER:
        # Dev mode — print to console, return link for API response
        print(f"\n[DEV] Password reset link for {to_email}:\n{reset_link}\n")
        return reset_link

    subject = "Reset your MARKESTATE password"
    body = f"""
Hi {name},

You requested a password reset for your MARKESTATE account.

Click the link below to set a new password (expires in 1 hour):

{reset_link}

If you didn't request this, you can safely ignore this email.

— The MARKESTATE Team
"""
    msg = MIMEMultipart()
    msg["From"]    = SMTP_USER
    msg["To"]      = to_email
    msg["Subject"] = subject
    msg.attach(MIMEText(body, "plain"))

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
        server.starttls()
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(SMTP_USER, to_email, msg.as_string())

    return reset_link
