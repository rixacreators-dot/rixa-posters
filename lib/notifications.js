import nodemailer from 'nodemailer';
import prisma from '@/lib/prisma';
import { isSmtpConfigured } from '@/lib/env';

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function isNotificationsEnabled() {
  if (!isSmtpConfigured()) return false;
  try {
    const cfg = await prisma.systemConfiguration.findUnique({
      where: { key: 'portalSettings' },
    });
    if (cfg?.value && cfg.value.emailNotificationsEnabled === false) {
      return false;
    }
    return true;
  } catch {
    return true;
  }
}

function createTransporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_SECURE || 'false').toLowerCase() === 'true',
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
  });
}

export async function sendPortalNotification({ to, subject, heading, bodyLines = [], requestNumber, requestId }) {
  try {
    if (!to) return { sent: false, reason: 'No recipient email.' };
    const enabled = await isNotificationsEnabled();
    if (!enabled) {
      return { sent: false, reason: 'SMTP not configured or notifications disabled.' };
    }

    const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || process.env.AUTH_URL || 'http://localhost:3000').replace(/\/+$/, '');
    const actionUrl = requestId ? `${baseUrl}/requests/${requestId}` : baseUrl;

    const text = [
      heading,
      requestNumber ? `Request ID: ${requestNumber}` : '',
      '',
      ...bodyLines,
      '',
      `View in RIXA Posters Portal: ${actionUrl}`,
    ]
      .filter(Boolean)
      .join('\n');

    const html = `
      <div style="font-family: Inter, Segoe UI, Arial, sans-serif; max-width: 560px; margin: 0 auto; color: #18222E; border: 1px solid #DCE5F0; border-radius: 12px; overflow: hidden;">
        <div style="background: #0B2239; color: #FFFFFF; padding: 18px 24px;">
          <div style="font-size: 16px; font-weight: 700;">RIXA Posters</div>
          ${requestNumber ? `<div style="font-size: 12px; color: #5CD0FA; margin-top: 2px;">Request ${escapeHtml(requestNumber)}</div>` : ''}
        </div>
        <div style="padding: 24px;">
          <h2 style="margin: 0 0 12px 0; font-size: 18px; color: #0B2239;">${escapeHtml(heading)}</h2>
          ${bodyLines.map((line) => `<p style="margin: 0 0 10px 0; font-size: 14px; line-height: 1.55; color: #586472;">${escapeHtml(line)}</p>`).join('')}
          <div style="margin-top: 20px;">
            <a href="${escapeHtml(actionUrl)}" style="display: inline-block; padding: 10px 18px; background: #159BD0; color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; border-radius: 8px;">Open Request in Portal</a>
          </div>
        </div>
      </div>
    `;

    const transporter = createTransporter();
    await transporter.sendMail({
      from: process.env.SMTP_FROM,
      to,
      subject,
      text,
      html,
    });

    return { sent: true };
  } catch (err) {
    console.warn('[RIXA Notification] Email send skipped:', err?.message || err);
    return { sent: false, reason: err?.message || 'Send failed' };
  }
}
