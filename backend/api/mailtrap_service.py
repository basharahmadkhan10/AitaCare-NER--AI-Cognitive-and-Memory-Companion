"""
Mailtrap SMTP notification service for family cognitive alerts.
Sends alerts to ALL connected family members on extraordinary performance
or critical decline, and logs every alert in MongoDB.
"""
import smtplib
import uuid
from datetime import datetime, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from typing import Any, Dict, List

from django.conf import settings

from .db import get_collection


def send_family_alert(
    patient: Dict[str, Any],
    alert_type: str,
    title: str,
    summary: str,
    recommendations: List[str],
    metrics: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Sends an email alert via Mailtrap SMTP to all connected family emails
    and records the alert in the `alerts` MongoDB collection.
    """
    family_emails = [
        e.strip()
        for e in patient.get('connected_family_emails', [])
        if e and '@' in e
    ]

    subject_prefix = '[POSITIVE MILESTONE]' if alert_type == 'extraordinary_performance' else '[CRITICAL AI ALERT]'
    subject = f"{subject_prefix} {patient.get('name', 'Patient')} — {title}"

    rec_lines = '\n'.join(f'- {r}' for r in recommendations)
    text_body = (
        f"NER MemoryCare AI Alert\n"
        f"Patient: {patient.get('name')} ({patient.get('state', 'NER')})\n"
        f"Alert Type: {alert_type}\n\n"
        f"{summary}\n\n"
        f"Key Metrics: {metrics}\n\n"
        f"AI Recommendations:\n{rec_lines}\n"
    )

    badge_color = '#059669' if alert_type == 'extraordinary_performance' else '#dc2626'
    rec_html = ''.join(f'<li>{r}</li>' for r in recommendations)
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden;">
      <div style="background: {badge_color}; color: white; padding: 16px 20px;">
        <h2 style="margin: 0; font-size: 18px;">{subject_prefix} {title}</h2>
        <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.9;">
          NER MemoryCare AI Companion • Patient: {patient.get('name')} ({patient.get('state', 'North East India')})
        </p>
      </div>
      <div style="padding: 20px; color: #1f2937; line-height: 1.6;">
        <p>{summary}</p>
        <div style="background: #f9fafb; border-radius: 8px; padding: 12px 16px; margin: 14px 0;">
          <strong>Session & AI Metrics:</strong><br/>
          Accuracy: <strong>{metrics.get('accuracy_pct', 'N/A')}%</strong> |
          Difficulty Level: <strong>{metrics.get('difficulty_level', 'N/A')}/5</strong> |
          Criticality Tier: <strong>{metrics.get('criticality_tier', 'N/A')}</strong>
        </div>
        <h4 style="margin-bottom: 6px;">AI Recommendations:</h4>
        <ul>{rec_html}</ul>
      </div>
    </div>
    """

    delivery_status = 'logged_only'
    delivery_error = None

    if family_emails and settings.MAILTRAP_USER and settings.MAILTRAP_PASS:
        try:
            msg = MIMEMultipart('alternative')
            msg['Subject'] = subject
            msg['From'] = settings.FROM_EMAIL
            msg['To'] = ', '.join(family_emails)
            msg.attach(MIMEText(text_body, 'plain'))
            msg.attach(MIMEText(html_body, 'html'))

            with smtplib.SMTP(settings.MAILTRAP_HOST, settings.MAILTRAP_PORT, timeout=10) as server:
                server.starttls()
                server.login(settings.MAILTRAP_USER, settings.MAILTRAP_PASS)
                server.sendmail(settings.FROM_EMAIL, family_emails, msg.as_string())
            delivery_status = 'sent_via_mailtrap'
        except Exception as exc:
            delivery_status = 'smtp_failed'
            delivery_error = str(exc)
    elif not family_emails:
        delivery_status = 'no_family_emails'

    alert_doc = {
        'id': str(uuid.uuid4()),
        'patient_id': patient.get('id'),
        'caregiver_id': patient.get('caregiver_id'),
        'alert_type': alert_type,
        'title': title,
        'summary': summary,
        'recommendations': recommendations,
        'metrics': metrics,
        'recipients': family_emails,
        'delivery_status': delivery_status,
        'delivery_error': delivery_error,
        'created_at': datetime.now(timezone.utc).isoformat(),
    }
    get_collection('alerts').insert_one(dict(alert_doc))
    return alert_doc
