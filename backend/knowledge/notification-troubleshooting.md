# WhatsApp and SMS notification troubleshooting

## How alerts are sent

Alerts go through Twilio. WhatsApp is tried first; if WhatsApp fails, SMS is tried. The same alert is sent at most once per repeat-limit period (2 minutes by default). Alert preferences in Settings decide which events send a message; every event is still recorded.

## Delivery statuses

Accepted (queued) means Twilio received the request; it does not mean the phone received it. Sent means Twilio handed the message to the carrier or WhatsApp but delivery is not confirmed. Delivered means the provider confirmed delivery. Failed or undelivered means the message did not arrive; the error is shown in Settings, Last message, and in Security Events.

## Not configured

"Alert not sent: notifications are not configured" means TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, a sender number (TWILIO_WHATSAPP_FROM or TWILIO_SMS_FROM) or HOMEOWNER_PHONE is missing from backend/.env. Add them and restart the backend. Use Send test in Settings to check.

## WhatsApp sandbox

With the Twilio WhatsApp sandbox, the homeowner's phone must first send the join code to the sandbox number. Messages to a phone that has not joined fail.

## Authentication errors

HTTP 401 from Twilio means the account SID or auth token is wrong. Copy them again from the Twilio console.

## Internet down

Without internet, alerts cannot be sent and are recorded as failed. Face recognition, access decisions, the door and the event log keep working locally.
