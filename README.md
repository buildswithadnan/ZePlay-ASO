# ZePlay ASO

ZePlay ASO creates Google Play Store screenshots and listing content. Its AI
workflows can run through Gemini or a locally hosted model with an
OpenAI-compatible API. The project also provides an MCP stdio server for using
those workflows from an MCP client.

## Local model setup

1. Install dependencies with `npm install`.
2. Start a local inference runtime that provides an OpenAI-compatible chat
   completions endpoint, such as Ollama or LM Studio. For Ollama, download a
   model suited to your hardware; screenshot analysis needs a vision-capable
   model.
3. Configure the server environment (in `.env` or the MCP client's environment):

   ```dotenv
   AI_PROVIDER=openai-compatible
   OPENAI_COMPATIBLE_BASE_URL=http://127.0.0.1:11434/v1
   OPENAI_COMPATIBLE_MODEL=<installed-model-name>
   # Set only if the runtime requires an API key.
   OPENAI_COMPATIBLE_API_KEY=
   ```

4. For the web app, run `npm run dev`. The existing AI routes use the selected
   provider. Firebase authentication is still required for the web app.

When `AI_PROVIDER` is unset or set to `gemini`, the existing Gemini provider is
used and requires `GEMINI_API_KEY`. The OpenAI-compatible provider sends
structured JSON requests to `/chat/completions`; local runtimes differ in their
JSON-mode, vision, context-size, and model-quality support. Requests time out
after 30 seconds. Only use this provider for fully local inference when the
configured endpoint and model are local; a remote compatible endpoint will
receive prompts and images.

Gemini is the default AI provider, not a requirement for using the MCP server.
Set `AI_PROVIDER=openai-compatible` and configure the local model variables
above to use a local inference runtime instead.

## MCP client setup

Start the app with `npm run dev`. The Streamable HTTP MCP endpoint is available
at `http://localhost:3000/mcp` (or `http://127.0.0.1:3000/mcp`). Configure an
MCP client to connect to that URL and set the `AI_PROVIDER` and model variables
in the app server's environment. The URL is also shown on the app's sign-in
screen and printed in the server terminal. If you set a custom `PORT`, use that
port in the URL. The server exposes tools for screenshot
analysis, creative directions, marketing-suite generation, listing
localization, and SVG artwork. Tool calls accept the app data and screenshot
images as arguments, and their generated results are returned to the connected
MCP client for the agent to use and display.

The Vercel deployment serves the web app and does not expose this local
Express MCP endpoint. Start the server with `npm run dev` on the same computer
as your MCP client to connect locally; the hosted sign-in screen shows this
local-only setup instead of presenting the Vercel URL as an MCP endpoint.

The HTTP endpoint is stateless: every tool call is a separate request and the
agent should include the required app data with each action. It accepts local
loopback connections only. An HTTP MCP client configuration generally uses:

```json
{
  "mcpServers": {
    "zeplay-aso": {
      "type": "http",
      "url": "http://localhost:3000/mcp"
    }
  }
}
```

For clients that support stdio instead, configure:

```json
{
  "mcpServers": {
    "zeplay-aso": {
      "command": "npm",
      "args": ["--prefix", "/absolute/path/to/ZePlay-ASO", "run", "mcp"],
      "env": {
        "AI_PROVIDER": "openai-compatible",
        "OPENAI_COMPATIBLE_BASE_URL": "http://127.0.0.1:11434/v1",
        "OPENAI_COMPATIBLE_MODEL": "<installed-model-name>"
      }
    }
  }
}
```

The MCP tools return results to the MCP client; they do not automatically
change the browser app's IndexedDB project or create a publish-ready ZIP.
Screenshot data is passed to the configured model endpoint, so use a local MCP
client and local inference endpoint if the data must remain on your machine.
Large screenshot inputs, slower local hardware, and models without vision or
reliable JSON output can limit or prevent some workflows. Artwork generation
returns sanitized SVG concepts rather than binary image files.
