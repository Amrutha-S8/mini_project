# Architecture rules (agreed with the project owner)

## Access authority
- `AccessEngine` is the only component that decides ALLOW, DENY or HOLD and the only path that unlocks the
  virtual door. Nothing else (analytics, AI, notifications) may write `access_decisions` or change the door.

## Page 5 Analytics
- Analytics are calculated from the database only: SQL queries plus deterministic Python
  (`backend/app/security/analytics.py`). Pandas may be used for aggregation if it is added as a tested dependency.
- Never use LangChain, LangGraph or any LLM to calculate analytics or produce statistics.
- Every number shown must come from recorded data and add up to the totals. No dummy data or placeholder percentages.

## Page 4 security analysis
- The rule-based analysis in `backend/app/security/analysis.py` is the reliable baseline. Do not replace it.

## Planned AI layer (after all six pages are done, optional and advisory only)
- LangChain: AI-based explanations of security events.
- LangGraph: coordinating the security analysis workflow.
- The AI layer only explains and recommends. It never approves access, never unlocks the door, never enrolls faces,
  and the rule-based analysis keeps working when it is disabled or unavailable.
