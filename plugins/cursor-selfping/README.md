# SelfPing for coding agents

Ask your agent to text your phone when a specific task finishes. For example, “Run the test suite and text me the result.” Sending a text uses a SelfPing credit.

Connect your existing [SelfPing API key](https://www.selfping.com/dashboard) in the plugin configuration. Set the SELFPING_API_KEY variable in Cursor. The plugin connects directly to SelfPing and only sends texts to the phone linked to your key.

To check the connection without using a credit, open the client's MCP tools list and look for `send_ping` and `get_replies`. Listing the tools does not send a text.

## Receive texts

You can text first. Ask the running agent to check for new messages with `get_replies`. Reads are free and share the account inbox. The plugin cannot wake a stopped agent.

For ongoing delivery, ask your agent to [set up a listener or a verified webhook](https://www.selfping.com/docs#receive). Confirm where your texts will go before enabling forwarding. Keep secrets out of chat.

[Privacy](https://www.selfping.com/privacy)
