"""MOCK OpenAI-compatible language-model server for browser tests (no internet in the test environment).

    python tests/mock_llm_server.py 8099      then SHS_LLM_BASE_URL=http://127.0.0.1:8099/v1 SHS_LLM_MODEL=mock-model

Answers investigations with JSON that cites the first evidence id it finds in the prompt, and reports with a
fixed text. Every answer starts with "MOCK MODEL" so it can never be mistaken for a real model's output.
Never used by the application itself.
"""

from __future__ import annotations

import json
import re
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers.get("content-length", 0))) or b"{}")
        if not self.path.endswith("/chat/completions"):
            return self._send(404, {"error": {"message": "not found"}})
        system, user = body["messages"][0]["content"], body["messages"][1]["content"]
        if system.startswith("You write a short security report"):
            content = "MOCK MODEL report: attempts and findings as listed in the input [S1]. Keep the door locked for unknown visitors."
        else:
            m = re.search(r'<data name="evidence">\s*\{"events": \[\{"id": (\d+)', user)
            eid = int(m.group(1)) if m else 0
            content = json.dumps({
                "risk": "high",
                "summary": f"MOCK MODEL summary: the recorded attempts in event #{eid} match the rule finding.",
                "explanation": f"MOCK MODEL explanation citing #{eid} and the retrieved policy [S1].",
                "recommendation": "MOCK MODEL: check the snapshots before opening the door.",
                "cited_events": [eid], "cited_sources": [1], "more": [],
            })
        self._send(200, {"choices": [{"message": {"role": "assistant", "content": content}}]})

    def _send(self, status, obj):
        data = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 8099), Handler).serve_forever()
