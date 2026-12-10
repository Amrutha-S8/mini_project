# System guide

## Pages

Dashboard shows the security status, total attempts, the ALLOW, DENY and HOLD split and the latest activity. Live Monitoring runs the webcam, face boxes and decisions. Access Management registers and enrols family members. Security Events lists every event, the findings and AI investigations, and lets the homeowner resolve HOLDs. Analytics shows trends, distribution, time of day and member statistics with CSV export. Settings holds access, camera, notification, alert, admin and system options.

## Data and privacy

All data stays on the laptop in backend/data: the SQLite database, member photos and event snapshots. Face embeddings are stored in the database and are never returned by any API. Snapshots are deleted after the retention period. Phone numbers are shown with only the last digits. The AI module sends only event text to the language model, never photos, snapshots, embeddings, phone numbers or tokens; member names are replaced by labels when the provider is not on this computer.

## Admin token

Changes need the admin token (SHS_ADMIN_TOKEN in backend/.env). Programs on the laptop itself can read data without it; other devices on the network need the token for every request.

## Using a phone on the local network

Add the laptop's network address to SHS_ALLOWED_HOSTS and SHS_ALLOWED_ORIGINS, start the backend with --host 0.0.0.0, allow port 8000 in Windows Firewall, and enter the admin token on the phone. Use HTTPS if the network is not trusted.

## When the internet is down

Recognition, AccessEngine, the virtual door, the event log, analytics and the rule-based security monitor work offline. WhatsApp and SMS (TextBee) alerts and a cloud language model need the internet (alerts wait in the queue until it is back); a local model (Ollama) keeps AI explanations working offline. Without any model, investigations use rule-based summaries.
