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

## MCP client setup

Start the MCP stdio server with `npm run mcp`. Configure your MCP client to run
that command from this project directory, or use its equivalent absolute-path
configuration, and provide the same `AI_PROVIDER` and model environment
variables. The server exposes tools for screenshot analysis, creative
directions, marketing-suite generation, listing localization, and SVG artwork.
For example, an MCP client configuration may look like:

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

The MCP server uses stdio and runs as a local process; it does not expose a
network listener or access Firebase projects. Screenshot data is passed to the
configured model endpoint, so use a local MCP client and local inference
endpoint if the data must remain on your machine. Large screenshot inputs,
slower local hardware, and models without vision or reliable JSON output can
limit or prevent some workflows. The MCP tool does not create binary image
assets; artwork generation returns sanitized SVG concepts.
