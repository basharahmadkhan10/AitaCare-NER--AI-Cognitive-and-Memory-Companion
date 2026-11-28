"""
Mailtrap SMTP notification service for family cognitive alerts.
Sends alerts to ALL connected family members on extraordinary performance
or critical decline, and logs every alert in MongoDB.
"""
import smtplib
import threading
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
    caregiver_email: str = '',
) -> Dict[str, Any]:
    """
    Sends an email report via Mailtrap SMTP on EVERY training session
    with in-depth cognitive metrics, adaptive progress, and caregiver guidance.
    Recipients: all connected family emails + the active caregiver email.
    """
    raw_emails = list(patient.get('connected_family_emails', []))
    if caregiver_email:
        raw_emails.append(caregiver_email)

    family_emails = list({
        e.strip()
        for e in raw_emails
        if e and '@' in e
    })

    if alert_type == 'extraordinary_performance':
        subject_prefix = '🌟 [COGNITIVE MILESTONE]'
        badge_color = '#059669'
    elif alert_type == 'critical_decline':
        subject_prefix = '⚠️ [ATTENTION NEEDED]'
        badge_color = '#dc2626'
    else:
        subject_prefix = '📊 [SESSION REPORT]'
        badge_color = '#0284c7'

    subject = f"{subject_prefix} {patient.get('name', 'Patient')} — {title}"

    game_label = str(metrics.get('game_type', 'Cognitive Session')).replace('_', ' ').title()
    accuracy_val = metrics.get('accuracy_pct', 0)
    diff_val = metrics.get('difficulty_level', patient.get('current_difficulty', 2))
    prev_diff = metrics.get('previous_difficulty')
    reaction_val = metrics.get('avg_reaction_sec', 'N/A')
    tier_val = metrics.get('criticality_tier', patient.get('criticality_tier', 'Mild'))

    diff_change_str = f"Level {diff_val}/5"
    if prev_diff is not None and prev_diff != diff_val:
        diff_change_str = f"Level {prev_diff} → Level {diff_val}/5 ({'Harder ↑' if diff_val > prev_diff else 'Easier ↓'})"

    rec_lines = '\n'.join(f'- {r}' for r in recommendations)
    text_body = (
        f"AitaCare NER Cognitive Training Report\n"
        f"Patient: {patient.get('name')} | State: {patient.get('state', 'NER, India')}\n"
        f"Session Type: {game_label}\n"
        f"Status: {title}\n\n"
        f"Summary: {summary}\n\n"
        f"Performance Details:\n"
        f"- Recall Accuracy: {accuracy_val}%\n"
        f"- Avg Reaction Time: {reaction_val}s per question\n"
        f"- Adaptive Difficulty: {diff_change_str}\n"
        f"- Clinical Tier: {tier_val}\n\n"
        f"Care Recommendations:\n{rec_lines}\n"
    )

    rec_html = ''.join(f'<li style="margin-bottom: 6px;">{r}</li>' for r in recommendations)
    html_body = f"""
    <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; background: #ffffff;">
      <div style="background: {badge_color}; color: white; padding: 20px 24px;">
        <div style="font-size: 12px; text-transform: uppercase; letter-spacing: 0.05em; opacity: 0.9;">AitaCare NER • AI Cognitive Companion</div>
        <h2 style="margin: 6px 0 2px; font-size: 20px;">{subject_prefix} {title}</h2>
        <p style="margin: 0; font-size: 13px; opacity: 0.92;">
          Patient: <strong>{patient.get('name')}</strong> ({patient.get('state', 'North East India')}) • Language: {patient.get('primary_language', 'Assamese')}
        </p>
      </div>

      <div style="padding: 24px; color: #1e293b; line-height: 1.6;">
        <p style="font-size: 15px; margin-top: 0;">{summary}</p>

        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px 20px; margin: 18px 0;">
          <h4 style="margin: 0 0 10px; color: #334155; font-size: 14px; text-transform: uppercase;">Session Performance Breakdown:</h4>
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Game Activity:</td>
              <td style="padding: 4px 0; font-weight: 700; text-align: right;">{game_label}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Recall Accuracy:</td>
              <td style="padding: 4px 0; font-weight: 700; text-align: right; color: {badge_color};">{accuracy_val}%</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Response Speed:</td>
              <td style="padding: 4px 0; font-weight: 700; text-align: right;">{reaction_val}s / question</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Adaptive Level:</td>
              <td style="padding: 4px 0; font-weight: 700; text-align: right;">{diff_change_str}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Longitudinal Tier:</td>
              <td style="padding: 4px 0; font-weight: 700; text-align: right;">{tier_val}</td>
            </tr>
          </table>
        </div>

        <h4 style="margin: 18px 0 8px; color: #0f172a;">AI Guidance & Next Steps:</h4>
        <ul style="padding-left: 20px; margin: 0; color: #334155;">{rec_html}</ul>

        <div style="margin-top: 24px; padding-top: 14px; border-top: 1px solid #f1f5f9; font-size: 12px; color: #94a3b8; text-align: center;">
          Sent automatically by AitaCare NER AI Deciding Brain to registered caregivers & family.
        </div>
      </div>
    </div>
    """

    delivery_status = 'logged_only'
    delivery_error = None

    alert_id = str(uuid.uuid4())
    alert_doc = {
        'id': alert_id,
        'patient_id': patient.get('id'),
        'caregiver_id': patient.get('caregiver_id'),
        'alert_type': alert_type,
        'title': title,
        'summary': summary,
        'recommendations': recommendations,
        'metrics': metrics,
        'recipients': family_emails,
        'delivery_status': 'sent_via_mailtrap' if family_emails and settings.MAILTRAP_USER and settings.MAILTRAP_PASS else ('no_family_emails' if not family_emails else 'logged_only'),
        'delivery_error': None,
        'created_at': datetime.now(timezone.utc).isoformat(),
    }
    get_collection('alerts').insert_one(dict(alert_doc))

    if family_emails and settings.MAILTRAP_USER and settings.MAILTRAP_PASS:
        def _dispatch_smtp_bg(target_recipients, mail_subj, mail_txt, mail_html, doc_id):
            try:
                msg = MIMEMultipart('alternative')
                msg['Subject'] = mail_subj
                msg['From'] = settings.FROM_EMAIL
                msg['To'] = ', '.join(target_recipients)
                msg.attach(MIMEText(mail_txt, 'plain'))
                msg.attach(MIMEText(mail_html, 'html'))

                with smtplib.SMTP(settings.MAILTRAP_HOST, settings.MAILTRAP_PORT, timeout=12) as server:
                    server.starttls()
                    server.login(settings.MAILTRAP_USER, settings.MAILTRAP_PASS)
                    server.sendmail(settings.FROM_EMAIL, target_recipients, msg.as_string())
                get_collection('alerts').update_one(
                    {'id': doc_id},
                    {'$set': {'delivery_status': 'sent_via_mailtrap'}}
                )
            except Exception as exc:
                get_collection('alerts').update_one(
                    {'id': doc_id},
                    {'$set': {'delivery_status': 'smtp_failed', 'delivery_error': str(exc)}}
                )

        threading.Thread(
            target=_dispatch_smtp_bg,
            args=(family_emails, subject, text_body, html_body, alert_id),
            daemon=True
        ).start()

    return alert_doc
