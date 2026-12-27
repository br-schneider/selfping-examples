import os
import runpy
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import Mock, patch


class OptionalAlerts(unittest.TestCase):
    @patch.dict(os.environ, {"SELFPING_API_KEY": "fixture"}, clear=True)
    def test_setup_and_send(self):
        sdk = Mock()
        with patch.dict(sys.modules, {"selfping": sdk}):
            helpers = runpy.run_path(str(Path(__file__).parents[1] / "examples" / "alerts.py"))
        notify = helpers["notify"]
        check = helpers["check_alerts"]
        self.assertEqual(notify("off"), "off")
        os.environ["SELFPING_ALERTS"] = "1"
        os.environ["SELFPING_API_KEY"] = " "
        self.assertEqual(notify("missing"), "missing key")
        self.assertEqual(check(), "Set your key")
        self.assertEqual(sdk.mock_calls, [])
        os.environ["SELFPING_API_KEY"] = "fixture"
        balance = SimpleNamespace(plan_remaining=0, extra_remaining=0)
        sdk.check_setup.return_value = balance
        self.assertEqual(check(), "Connected · No texts left")
        balance.extra_remaining = 2
        self.assertEqual(check(), "Connected · 2 left")
        balance.plan_remaining = None
        self.assertEqual(check(), "Connected · Unlimited")
        sdk.send_ping.assert_not_called()
        self.assertEqual(notify("test"), "accepted")
        sdk.send_ping.side_effect = TimeoutError()
        self.assertEqual(notify("timeout"), "unconfirmed")
        self.assertEqual(sdk.send_ping.call_count, 2)
        self.assertEqual(sdk.check_setup.call_count, 3)
