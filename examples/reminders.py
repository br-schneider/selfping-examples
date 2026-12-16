import json
import sys
from datetime import date, datetime, timezone
from pathlib import Path

TASKS = {"A1": "Return the library books", "B2": "Water the plants"}
FILE = Path(__file__).with_name("reminders.json")


def save(state):
    temp = FILE.with_suffix(".tmp")
    temp.write_text(json.dumps(state), encoding="utf-8")
    temp.replace(FILE)


def run(today, now, read, send):
    state = json.loads(FILE.read_text(encoding="utf-8")) if FILE.exists() else {"since": now, "tasks": {}}
    tasks = state["tasks"]
    while True:
        page = read(since=state["since"])
        if not page.replies:
            break
        if not page.next_since or page.next_since == state["since"]:
            raise RuntimeError("Reply cursor did not advance")
        for reply in page.replies:
            parts = reply.text.upper().split()
            if len(parts) != 2 or parts[1] not in tasks:
                continue
            command, key = parts
            if command == "DONE":
                tasks[key]["done"] = True
            if command == "SNOOZE":
                tasks[key]["skip"] = True
        state["since"] = page.next_since
        save(state)
    for key, label in TASKS.items():
        task = tasks.setdefault(key, {})
        if task.get("done") or task.get("day") == today:
            continue
        task["day"] = today
        skip = task.pop("skip", False)
        save(state)
        if not skip:
            send(f"{label}. Reply DONE {key} or SNOOZE {key}.")


if __name__ == "__main__":
    if sys.argv[1:] == ["--send"]:
        from selfping import get_replies, send_ping

        run(date.today().isoformat(), datetime.now(timezone.utc).isoformat(), get_replies, send_ping)
    else:
        for key, label in TASKS.items():
            print(f"{label}. Reply DONE {key} or SNOOZE {key}.")
