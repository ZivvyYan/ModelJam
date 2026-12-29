"""Small local bridge for the already signed-in Gemini Relay installation.

The DPAPI-protected credential stays inside the Python process. The Electron
adapter receives only model lists or response text over stdin/stdout.
"""

from __future__ import annotations

import json
import os
import queue
import sys


GEMINI_ROOT = os.environ.get("GEMINI_RELAY_ROOT", "")


def main() -> int:
    try:
        if not os.path.isabs(GEMINI_ROOT):
            raise ValueError("Set GEMINI_RELAY_ROOT to the local installation directory")
        sys.path.insert(0, GEMINI_ROOT)
        from relay_chat import GeminiTurn, fetch_models

        request = json.loads(sys.stdin.read() or "{}")
        action = request.get("action")
        if action == "models":
            print(json.dumps({"ok": True, "models": [{"id": item, "label": item} for item in fetch_models()]}, ensure_ascii=False))
            return 0
        if action != "run":
            print(json.dumps({"ok": False, "code": "invalid-request", "message": "Unknown Gemini bridge action."}))
            return 0

        model = request["model"]
        events: queue.Queue = queue.Queue()
        turn = GeminiTurn(
            [{"role": "user", "text": str(request.get("prompt") or "")}],
            events,
            model=model,
            reasoning="default",
            stream=False,
        )
        turn.run()
        while not events.empty():
            kind, value = events.get()
            if kind == "done":
                text = value[0] if isinstance(value, tuple) else value
                print(json.dumps({"ok": True, "text": text}, ensure_ascii=False))
                return 0
            if kind == "error":
                print(json.dumps({"ok": False, "code": "provider", "message": "Gemini could not complete this request."}, ensure_ascii=False))
                return 0
        print(json.dumps({"ok": False, "code": "empty", "message": "Gemini returned no text."}, ensure_ascii=False))
        return 0
    except Exception:
        print(json.dumps({"ok": False, "code": "process", "message": "Gemini local account adapter failed."}, ensure_ascii=False))
        return 0


if __name__ == "__main__":
    raise SystemExit(main())
