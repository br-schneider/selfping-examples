import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from examples import reminders


class ReminderTests(unittest.TestCase):
    def test_replies_apply_once_across_scheduled_runs(self):
        sent = []
        replies = []

        def read(since):
            return SimpleNamespace(replies=replies[int(since):], next_since=str(len(replies)))

        with tempfile.TemporaryDirectory() as folder, patch.object(reminders, "FILE", Path(folder) / "state.json"):
            for day in ["Mon", "Mon"]:
                reminders.run(day, "0", read, sent.append)
            self.assertEqual(len(sent), 2)
            replies.extend(SimpleNamespace(text=t) for t in ["DONE", "done A1", "SNOOZE B2"])
            reminders.run("Tue", "0", read, sent.append)
            self.assertEqual(len(sent), 2)
            reminders.run("Wed", "0", read, sent.append)
            self.assertEqual(len(sent), 3)
            self.assertIn("DONE B2", sent[-1])
