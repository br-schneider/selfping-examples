# SelfPing for coding agents

Ask your agent to text your phone when a specific task finishes. For example, “Run the test suite and text me the result.” Sending a text uses a SelfPing credit.

## Connect once

[Add SelfPing to Claude](https://claude.ai/customize/plugins/id/bffcd03e-eef2-419c-9aa1-b164b1fd8b25%40anthropic-plugin-directory?via=directory). Choose Add, then enter your [SelfPing API key](https://www.selfping.com/dashboard) in the plugin settings. Your key can only text the phone that created it. Keep it out of chat.

To install from Claude Code instead, run this inside Claude Code and enter your key when prompted.

```text
/plugin install selfping --marketplace br-schneider/selfping-examples
```

## Check the connection

Open the MCP tools list and look for `send_ping` and `get_replies`. In Claude Code, run `/mcp`. Checking the list uses no credits.

## Receive texts

You can text first. Ask the running agent to check for new messages with `get_replies`. Reads are free and share the account inbox. The plugin cannot wake a stopped agent.

For ongoing delivery, ask your agent to [set up a listener or a verified webhook](https://www.selfping.com/docs#receive). Confirm where your texts will go before enabling forwarding. Keep secrets out of chat.

[Privacy](https://www.selfping.com/privacy)
