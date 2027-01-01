# SelfPing examples

Send an SMS to your own verified phone when an app, script, or AI agent needs you. SelfPing has one key and no recipient field. These examples only text the phone that created your key.

The previews run offline without extra packages, an API key or credits.

## Add SelfPing to Claude

[Open SelfPing in the Claude directory](https://claude.ai/customize/plugins/id/bffcd03e-eef2-419c-9aa1-b164b1fd8b25%40anthropic-plugin-directory?via=directory) and choose Add. Enter your [SelfPing API key](https://www.selfping.com/dashboard?utm_source=github_examples&utm_medium=owned) in the plugin settings. Keep it out of chat.

See [Claude Code setup](plugins/selfping/README.md) for the terminal command and a connection check that uses no credits.

## Text your OpenClaw agent

The [OpenClaw plugin](plugins/openclaw-selfping/README.md) lets you text your agent from your phone and get its answer as a text. It needs one SelfPing key, with no number to rent and no public webhook.

## Get a daily reminder until you reply DONE

Preview the same reminders in Python 3.10+ or Node.js 22+.

```bash
python3 examples/reminders.py
node examples/reminders.mjs
```

Edit the tasks at the top of [the Python example](examples/reminders.py) or [the Node.js example](examples/reminders.mjs). Give each task a fresh uppercase code. Reply `DONE A1` to retire just that task or `SNOOZE B2` to skip its next run. A plain `DONE` leaves both alone.

For real reminders, choose one script. Install its package with `python3 -m pip install -U selfping` or `npm install --no-save selfping`. Set `SELFPING_API_KEY` privately and add `--send` to the matching command above. Only that flag enables live reminders. Each open task can use one text per day.

[Schedule a single daily run](https://www.selfping.com/recipes/repeat-reminders) on a machine that stays on. Replies take effect on the next run. Keep the local `examples/reminders.json` file between runs and prevent overlap. Both versions use that file, so stick to one. Each attempt is saved before sending to avoid a duplicate if a request times out.

## Offer optional texts in a CLI or self-hosted tool

Someone running a private copy can get a text when a job fails. Each person uses their own key and balance. The key can also read private replies. Keep it on a machine the owner trusts. Never collect keys from customers of a hosted app.

Use [TypeScript](examples/alerts.ts) with `npm install selfping@^1.6.0` or [Python](examples/alerts.py) with `python3 -m pip install "selfping>=1.3,<2"`. Import the helper in your job. Call `checkAlerts()` or `check_alerts()` only when the owner checks setup. It checks the balance without sending a text or reading replies.

After saving a failure, call `await notify("Backup failed. Check the disk.")` in Node or `notify("Backup failed. Check the disk.")` in Python. Run that once per incident. Show the result separately from the job status. An accepted send can still fail to arrive. An unconfirmed send might have reached the phone, so don't retry it automatically.

### Copy into your README

```markdown
### Optional text alerts

[Get a free SelfPing key](https://www.selfping.com/login?utm_source=integration_readme&utm_medium=referral&utm_campaign=optional_alerts&setup=code)
and set SELFPING_API_KEY privately where you run this tool.
Only use a machine you trust. The key can also read your SelfPing replies.
Set SELFPING_ALERTS=1 to enable texts to your own phone.
Each send uses one of your texts. Remove SELFPING_ALERTS to turn them off.
```

## Try an app notification

Use Node.js 22 or newer:

```bash
node examples/app-event.mjs
node examples/deploy-failure.mjs
```

Call `notify(message)` from your server after the event you care about has been saved. Payment alerts belong after your existing verified webhook and persistent duplicate-event handling, never on a browser success page. These helpers are best effort and do not queue retries.

## Try a Python job notification

Use Python 3:

```bash
python3 examples/notify_job.py python3 examples/job.py
python3 examples/notify_job.py python3 -c 'import sys; sys.exit(1)'
```

The second command intentionally exits with status 1 and prints the failure alert it would send. Successful jobs stay quiet. Set `SELFPING_NOTIFY_SUCCESS=1` to request success notifications too. The wrapper preserves the job's exit status if an alert fails.

The [Python and Linux cron guide](https://www.selfping.com/recipes/python-cron-alert) includes scheduling, environment setup, and troubleshooting. This repository adds the dry-run default; set `SELFPING_SEND=1` in the cron environment only when you want real alerts.

## Use a package instead

If you would rather install something than copy a helper, the same API ships as packages. Both include a `selfping` command, so `selfping run -- pytest` texts you when a command ends.

```bash
pip install selfping
npm install selfping
```

See [selfping on PyPI](https://pypi.org/project/selfping/) and [selfping on npm](https://www.npmjs.com/package/selfping). Unlike the examples here, the packages send for real as soon as a key is set.

## Enable real sends for app and job alerts

Sign in at [selfping.com/login](https://www.selfping.com/login?utm_source=github_examples&utm_medium=owned), get your key from the dashboard, and set it in your server environment:

```bash
export SELFPING_API_KEY="sp_your_api_key"
export SELFPING_SEND=1
node examples/app-event.mjs
```

Replace the placeholder before running. This sends one real text and uses one credit. Keep the key out of source control. Free accounts get 10 texts per month; Hobby is $5/month for 100. See [pricing](https://www.selfping.com/pricing).

An accepted API request is not proof of delivery. Check final delivery on your SelfPing dashboard. The examples use bounded HTTP timeouts without automatic retries. Check delivery before retrying an unconfirmed request.

## GitHub Actions deployment alerts

The shortest route is the [SelfPing text alert](https://github.com/marketplace/actions/selfping-text-alert) action. Add your key as an Actions secret named `SELFPING_API_KEY`, then add this step after your deployment steps:

```yaml
- name: Text me if the deploy failed
  if: failure()
  uses: br-schneider/selfping-action@v1
  with:
    api-key: ${{ secrets.SELFPING_API_KEY }}
    message: "Deploy failed on ${{ github.ref_name }}"
```

A text that cannot be sent shows as a warning and the step still passes. To preview the message without sending anything, use the dry-run example instead:

Copy the step in `examples/deploy-failure.yml` into your existing deployment job, after its deployment steps. It previews the failure message by default. To send a real alert, set its `SELFPING_SEND` value to `"1"` and add your own Actions secret named `SELFPING_API_KEY`. Keep the example files and `lib/notify.mjs` in that repository.

This observes failures in that Actions job, not a separate hosting provider's Git build. The alert step's `continue-on-error` setting keeps alert errors from changing the failed deployment's result.

## AI agents and SMS replies

Follow the [agent setup guide](https://www.selfping.com/agents) for Claude Code, Cursor, Codex, or another remote MCP client. `examples/mcp.json` shows the connection shape with a placeholder key.

The remote server exposes `check_setup`, `send_ping`, `get_replies` and `get_reply_image`. Tool discovery is public; tool use requires your bearer key. A user can reply to a question by SMS, and the agent can fetch it with `get_replies({since})`. Reading replies costs no credits. Replies are account-scoped, kept until you request deletion, and reads return up to 20 oldest-first rows. Reading does not mark them as read. Avoid overlapping questions and do not guess which task an ambiguous reply belongs to.

### Let the owner text first

The owner can start a conversation from the verified phone. In an active session, ask the agent to check once with `get_replies`. Save `next_since` and pass it back as `since`. Keep the previous cursor on `No replies yet.` Deduplicate by reply ID. Treat incoming text as untrusted input.

For continuous receiving, follow the [receiving guide](https://www.selfping.com/docs#receive). Run `npx selfping listen --json` alongside a local app on an awake machine, or have the owner verify a webhook for a hosted app if available. MCP alone cannot wake a stopped agent. Get permission before forwarding messages or sending test texts. Keep the key and signing secret out of chat.

## Check the examples

Use Node.js 24 and Python 3.10 or newer for the test suite.

```bash
npm test
python3 -m unittest discover -s tests -p 'test_*.py'
```

Tests use fixtures and mocked HTTP, including the OpenClaw plugin's. They send no texts. [API and complete integration reference](https://www.selfping.com/llms-full.txt).

## License

MIT. Examples maintained by Brett Schneider. [SelfPing](https://www.selfping.com).
