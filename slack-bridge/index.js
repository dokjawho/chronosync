// Slack Socket Mode bridge. Connects OUT to Slack over a websocket (no public URL, no tunnel, no inbound ports)
// and forwards message events to the n8n webhook in the same shape the Slack Events API would send.
import { SocketModeClient } from "@slack/socket-mode";

const appToken = process.env.SLACK_APP_TOKEN;
const target = process.env.N8N_WEBHOOK_TARGET;

if (!appToken) {
  console.log("SLACK_APP_TOKEN is empty. Bridge is idle. Fill it in .env and restart this service.");
  setInterval(() => {}, 1 << 30);
} else {
  const client = new SocketModeClient({ appToken });
  const forward = async ({ body, ack }) => {
    await ack();
    // Only message events reach here (message.im, app_mention). The workflow drops bots and edits again.
    const payload = JSON.stringify(body);
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const r = await fetch(target, { method: "POST", headers: { "content-type": "application/json" }, body: payload });
        if (r.ok) return;
        console.log(`n8n returned ${r.status} (attempt ${attempt})`);
      } catch (e) { console.log(`forward failed (attempt ${attempt}): ${e.message}`); }
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
    }
  };
  client.on("message", forward);
  client.on("app_mention", forward);
  client.on("connected", () => console.log("slack bridge connected"));
  client.on("disconnected", () => console.log("slack bridge disconnected, reconnecting"));
  await client.start();
}
