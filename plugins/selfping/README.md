# SelfPing for coding agents

Ask your agent to text your phone when a specific task finishes. For example, “Run the test suite and text me the result.” Sending a text uses a SelfPing credit.

In Claude Code, run `/plugin install selfping --marketplace br-schneider/selfping-examples`.

Connect your existing [SelfPing API key](https://www.selfping.com/dashboard) in the plugin configuration. Claude Code prompts for the key when you enable the plugin. In Cursor, configure the SELFPING_API_KEY variable. The plugin connects directly to SelfPing and only sends texts to the phone linked to your key.

To check the connection without using a credit, open the client's MCP tools list and look for send_ping. Listing the tools does not send a text.

[Privacy](https://www.selfping.com/privacy)
