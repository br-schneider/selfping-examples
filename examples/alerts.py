import os
from selfping import check_setup, send_ping


def check_alerts():
    if not os.getenv("SELFPING_API_KEY", "").strip():
        return "Set your key"
    try:
        status = check_setup()
        if status.plan_remaining is None:
            return "Connected · Unlimited"
        left = status.plan_remaining + status.extra_remaining
        return f"Connected · {left} left" if left else "Connected · No texts left"
    except Exception:
        return "Check failed. Check your key and connection."


def notify(message: str):
    if os.getenv("SELFPING_ALERTS") != "1":
        return "off"
    if not os.getenv("SELFPING_API_KEY", "").strip():
        return "missing key"
    try:
        send_ping(message, timeout=5)
        return "accepted"
    except Exception:
        return "unconfirmed"
