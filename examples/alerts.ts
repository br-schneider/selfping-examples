import { checkSetup, sendPing } from "selfping";

export async function checkAlerts() {
  if (!process.env.SELFPING_API_KEY?.trim()) return "Set your key";
  try {
    const { planRemaining, extraRemaining } = await checkSetup();
    if (planRemaining === null) return "Connected · Unlimited";
    const left = planRemaining + extraRemaining;
    return left === 0 ? "Connected · No texts left" : `Connected · ${left} left`;
  } catch {
    return "Check failed. Check your key and connection.";
  }
}

export async function notify(message: string) {
  if (process.env.SELFPING_ALERTS !== "1") return "off";
  if (!process.env.SELFPING_API_KEY?.trim()) return "missing key";
  try {
    await sendPing(message, { timeout: 5000 });
    return "accepted";
  } catch {
    return "unconfirmed";
  }
}
