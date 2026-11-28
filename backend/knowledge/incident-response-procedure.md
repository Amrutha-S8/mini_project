# Incident response procedure

## First steps for any security alert

1. Open Security Events and read the finding and its evidence events.
2. Look at the camera snapshots attached to the events.
3. Open Live Monitoring to see who is at the door now.
4. Do not open the door for someone you cannot identify. A DENY or HOLD already keeps the door locked.
5. If you know the person and they are a family member, register or re-enrol them in Access Management with a clear photograph.

## Repeated unknown visitors

Keep the door locked. Compare the snapshots: the same face several times suggests a determined visitor; different faces suggest a group or passers-by. If the person is threatening or tries to force the door, contact the local emergency number. Keep the snapshots: they are deleted automatically after the retention period (30 days by default).

## Possible photo or screen spoofing

This system has no liveness check. A printed photograph or a phone screen showing a member's face could be recognised. If snapshots show a flat image, a phone, or a face that does not move, treat recent ALLOW decisions for that member as suspicious, lock the door, and review the decision history. Do not connect a real lock to this demonstration system.

## Repeated HOLD decisions

Check the lighting and camera position first (see camera troubleshooting). If a real family member keeps receiving HOLD, add a clearer enrolment photograph. If the HOLDs are for someone you do not know, deny them.

## Unexpected manual override

Every manual override records the reason and the device. If you did not perform it, change SHS_ADMIN_TOKEN in backend/.env, restart the backend, and forget the token in every browser tab.

## After an incident

Mark the AI investigation as reviewed or dismissed in Security Events. Reviewed investigations are kept as past incidents and help explain similar events later. Export the events as CSV if you need a record outside the app.

## Daily review

Each day, check the number of attempts, any DENY and HOLD decisions, unanswered HOLDs, and whether alerts were delivered. A sudden rise in unknown visitors compared with the previous week deserves attention even if no single rule fired.
