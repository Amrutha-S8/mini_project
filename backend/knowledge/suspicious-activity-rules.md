# Suspicious activity rules

The security monitor is deterministic: the same records always give the same findings. It reads the access_decisions and events tables. Medium and high findings are logged as security_alert events and can be sent by WhatsApp or SMS depending on the alert preferences.

## Repeated failed access attempts

Three or more DENY decisions for unrecognised faces within 10 minutes form a burst. Severity is high. This pattern fits someone trying the door repeatedly, a person holding up photographs, or a visitor who is not registered. Check the snapshots and the live camera before doing anything.

## Unknown visitor at night

An unrecognised face denied between 23:00 and 05:00 local time. Severity is medium. A single night-time unknown visitor is unusual for most homes but can be a delivery or a neighbour.

## Repeated uncertain matches (HOLD)

Three or more HOLD decisions within 15 minutes. Severity is medium. Common causes are poor lighting, a face partly turned away, a camera that is too far, or a person who resembles a family member. Repeated HOLDs from the same person can also mean someone is trying to pass as a member.

## Registered member denied

A recognised member who was denied (inactive or outside their schedule). Severity is low or medium. Check the member's schedule and active flag in Access Management.

## Access at an unusual time

A member's visit at an hour when fewer than 5 percent of their visits in the previous 30 days happened, once at least 10 earlier visits exist. Severity is low. It is a change in routine, not proof of a problem.

## Unanswered HOLD

A HOLD that expired because nobody answered. Severity is low. Someone waited at the door and was turned away automatically.

## Repeated manual overrides

Several manual unlocks in a short period. Severity is medium. Confirm that the admin token has not been shared and that each reason makes sense.

## Alerts that could not be delivered

WhatsApp or SMS alerts that failed or were not configured. Severity is medium when alerts failed. The homeowner may not know about earlier findings. See the notification troubleshooting guide.

## Too many wrong admin tokens

After 10 wrong admin tokens from one device within 5 minutes, further attempts from that device are refused for 5 minutes and a system warning is recorded. This can indicate someone guessing the token on the local network.
