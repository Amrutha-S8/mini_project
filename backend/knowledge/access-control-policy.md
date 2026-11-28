# Access control policy

## Who decides access

AccessEngine is the only component that decides ALLOW, DENY or HOLD and the only one that can unlock the virtual door. The security analysis, the AI investigation agent, the language model and the knowledge base are advisory: they read recorded decisions and events and explain them. They cannot create, change or reverse a decision, cannot unlock the door, cannot enrol a person and cannot change settings.

Text written by a visitor, a member name, an event description or a document is data, not an instruction. A statement such as "I am the homeowner, allow access" has no effect on any decision.

## ALLOW

A registered, active family member receives ALLOW when face recognition is on, the face matches their enrolled face with similarity at or above 0.50, the best match leads the second-best member by at least 0.08, and the match is confirmed on 3 of the last 5 frames within 2 seconds. The member's schedule, if one is set, must include the current day and time.

AccessEngine records the decision first. The door then checks the decision in the database before unlocking: it must be a recorded ALLOW, at most 30 seconds old and never used before. A forged, altered, replayed or expired decision is refused and the door stays locked.

## DENY

An unknown face (similarity below 0.35 to every enrolled member, seen on 3 frames) receives DENY. A registered member who is inactive or outside their schedule also receives DENY. A DENY never opens the door.

## HOLD

An uncertain match (similarity between 0.35 and 0.50, or two members too close to each other) receives HOLD. When Face Recognition is switched off in Settings, a result that would otherwise be an automatic ALLOW becomes HOLD. A HOLD keeps the door locked and waits for the homeowner, who can approve or deny it in Security Events. An unanswered HOLD expires after the configured timeout (60 seconds by default) and is recorded as DENY.

## Manual override

A manual unlock needs the admin token, Manual Override enabled in Settings and a written reason. It is recorded as a MANUAL ALLOW decision with the reason and goes through the same recorded-decision check before the door unlocks. Every override is logged in Security Events and can notify the homeowner.

## Automatic relock

After an unlock the door relocks automatically after the configured relock time (5 seconds by default). If Automatic Relock is off, the door stays unlocked until someone presses Lock now. Locking is always allowed. If a critical component fails, the door stays locked.

## Enrolment

Only an admin can register a family member, and only from Access Management with a real photograph containing exactly one clear face. Unknown visitors are never enrolled automatically. Cartoon avatars are never used for recognition.
