# Stage 7: anomaly detection evaluation

Question: does a machine-learning anomaly detector find suspicious activity the rule-based monitor
(`security/analysis.py`) misses, without extra false alarms?

## Data

There is **no real labelled history** yet (the sandbox database only holds test records). The evaluation therefore
uses **scripted test scenarios** (`scripts/evaluate_anomaly.py`, written to a temporary database, never to
`backend/data`): 30 days of family traffic (3 members with daily routines, occasional uncertain matches, 0–2
daytime unknown visitors a day). The last 9 days contain 7 labelled incidents: a burst of unknown faces, an
unknown face at night, a HOLD storm, a member at 03:00, three manual overrides, a slow probe (one unknown face
every 25 min), and a split burst (two pairs 12 min apart). Unit: 1 hour. Models fit on days 1–21. 5 random seeds.

## Detectors

* Rules: the existing SecurityAnalyzer findings.
* Isolation Forest (pure Python, 100 trees, threshold = 99th percentile of training scores) on 8 hourly features.
* Z-score baseline: an hour is flagged when unknown faces, HOLDs, denied members or overrides are ≥ 2 and ≥ 4
  standard deviations above the home's own hourly mean.

## Results (5 seeds, test period)

| Detector | Precision | Recall | False positives per 9 days | Always missed |
|---|---|---|---|---|
| Rules, medium/high (what sends alerts) | 1.00 | 0.50 | 0 | overrides, slow probe, split burst |
| Rules, all severities | 1.00 | 0.63 | 0 | slow probe, split burst |
| Isolation Forest | 0.46 | 0.23 | 2.0 | most incidents |
| Z-score baseline | 1.00 | 0.65 | 0 | night unknown, odd-hour member |
| Rules + Isolation Forest | 0.75 | 0.70 | 2.0 | slow probe |
| **Rules + z-score (shipped)** | **1.00** | **0.90** | **0** | slow probe in 4 of 5 runs |

## Decision

* **Isolation Forest is not included.** It found fewer incidents than the rules and added about 2 false alarms per
  9 days. Its trees only split inside values seen in quiet training data, so a burst far above anything seen scores
  like a mildly busy hour, and hour-of-day features dominate its splits.
* **The z-score baseline is included** as one extra **low-severity, advisory** finding ("Unusual activity for this
  home (statistical)"). It caught the split burst the 10-minute rule misses, with no false alarms here. Low severity
  means it is shown in Security Events and passed to the AI investigation, but it never sends WhatsApp/SMS. It
  needs 14 days and 20 attempts of history; before that it stays silent. It reads records only.

## Limits of this evaluation (read before trusting the numbers)

* The scenarios and the detectors were written by the same developer. The incidents include patterns chosen to
  test the rules' gaps, so the numbers show the mechanisms work, not how often each would occur in a real home.
* Recall counts labelled hours; a real home's mix of incidents is unknown.
* On your laptop, after a few weeks of real use: `python scripts/evaluate_anomaly.py --db data/shs.db` reports how
  many hours each detector flags and how much they agree. Without labels it cannot give precision; read the
  flagged hours in Security Events and judge them yourself.
