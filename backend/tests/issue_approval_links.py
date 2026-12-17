"""TEST HELPER for the browser tests: prints the signed APPROVE / REJECT links (tokens) for one waiting request, exactly as
the notifier puts them into the WhatsApp alert. It stands in for reading the WhatsApp message on a phone; the test
then sends the explicit POST with the admin token like the approval page does. Never used by the app.

    python tests/issue_approval_links.py <data dir> <database file> <hold id> <hold timeout s>
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.approvals import ApprovalLinks  # noqa: E402
from app.db import Database  # noqa: E402

data, dbfile, hold_id, timeout = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3]), float(sys.argv[4])
db = Database(dbfile)
hold = db.one("SELECT created_at FROM access_decisions WHERE id = ?", (hold_id,))
print(json.dumps(ApprovalLinks(db, data).issue(hold_id, (hold["created_at"] if hold else 0) + timeout)))
