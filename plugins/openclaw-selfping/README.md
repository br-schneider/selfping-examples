# SelfPing for OpenClaw

Text your OpenClaw agent from your phone and get its answer as a text. You need one SelfPing API key. There is no phone number to rent, no carrier registration and no public webhook.

Texts only go to the phone that created the key, and only that phone can text your agent through this channel.

## Set it up

1. Sign in at [selfping.com](https://www.selfping.com/login?utm_source=openclaw_plugin&utm_medium=owned) with your phone number and create a key in the [dashboard](https://www.selfping.com/dashboard?utm_source=openclaw_plugin&utm_medium=owned). You get 10 free texts a month, no card needed.
2. Install the plugin and add your key:

   ```bash
   openclaw plugins install @br-schneider/openclaw-selfping
   openclaw channels add --channel selfping --api-key <key>
   openclaw gateway restart
   ```

   OpenClaw asks you to approve the plugin before it installs.

3. Reply to any text you have had from SelfPing. Your agent answers in the same conversation.

`openclaw channels status --probe` checks your key without sending a text.

If `SELFPING_API_KEY` is already set where the gateway runs, use `openclaw config set channels.selfping.enabled true` in place of the `channels add` line.

## Good to know

- **Each answer uses one text from your plan.** Reading your texts is free. Slash commands such as `/status` get an answer too, so they also use one.
- **Long answers are cut at 456 characters**, about three standard text messages. Text "more" and the agent carries on. Emoji in long answers are removed or spelled out, and answers in alphabets such as Chinese or Arabic are cut sooner, because they take more room.
- **The first text can take up to 30 seconds to reach your agent.** While you are texting, it checks every 5 seconds.
- **Every text you send to SelfPing goes to the agent**, including replies to alerts from your other scripts. Turn off any other SelfPing listener that acts on the same replies.
- **Don't text STOP, CANCEL, END, QUIT or UNSUBSCRIBE on its own.** Words like these can unsubscribe you from all SelfPing texts. Use `/stop` to interrupt the agent. If it happens, text START.
- If OpenClaw was off, it picks up texts from the last 24 hours when it starts. If it stops while sending an answer, that answer can be lost, so ask again.

## Before you give it powerful tools

A text message is not strong proof of who sent it, because phone numbers can be faked or taken over. Don't let a text alone approve payments, deletions or access changes. Limit what this agent can do with [OpenClaw's tool and approval settings](https://docs.openclaw.ai/gateway/security).

## Settings

These go under `channels.selfping` in your OpenClaw config.

| Setting | Default | What it does |
| --- | --- | --- |
| `apiKey` | `SELFPING_API_KEY` | Your SelfPing key |
| `maxChars` | `456` | Longest reply, from 60 to 1600 characters |
| `enabled` | `true` | Turns the channel on or off |

## If texts don't arrive

- **"This key has no texts left"** in `openclaw logs`: your plan refills on the 1st. See [billing](https://www.selfping.com/billing?utm_source=openclaw_plugin&utm_medium=owned) for more texts.
- **"That API key was rejected"**: copy your current key from the dashboard and run `openclaw channels add --channel selfping --api-key <key>` again.
- **Anything else**: [contact us](https://www.selfping.com/contact).
