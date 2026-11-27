# MCP Apps host contract and the ext-apps AppBridge

Research for wayfinder ticket alvistar/orca#4 (map: alvistar/orca#3). Read on 2026-11-27.

## Sources and versions

| Source                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Version read                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Spec, stable: [`specification/2026-01-26/apps.mdx`](https://github.com/modelcontextprotocol/ext-apps/blob/87bcdc8cb626d214917f7485595169d1540db61d/specification/2026-01-26/apps.mdx) (SEP-1865)                                                                                                                                                                                                                                                                                                                                                                                           | ext-apps `main` @ `87bcdc8` (2026-11-25)                                                            |
| Spec, draft: [`specification/draft/apps.mdx`](https://github.com/modelcontextprotocol/ext-apps/blob/87bcdc8cb626d214917f7485595169d1540db61d/specification/draft/apps.mdx)                                                                                                                                                                                                                                                                                                                                                                                                                 | same SHA                                                                                            |
| SDK source: [`src/app-bridge.ts`](https://github.com/modelcontextprotocol/ext-apps/blob/87bcdc8cb626d214917f7485595169d1540db61d/src/app-bridge.ts), [`src/message-transport.ts`](https://github.com/modelcontextprotocol/ext-apps/blob/87bcdc8cb626d214917f7485595169d1540db61d/src/message-transport.ts), [`src/server/index.ts`](https://github.com/modelcontextprotocol/ext-apps/blob/87bcdc8cb626d214917f7485595169d1540db61d/src/server/index.ts)                                                                                                                                    | same SHA; npm `@modelcontextprotocol/ext-apps` 2.1.0 and 1.7.5 tarballs                             |
| Reference host 1, VS Code: [`chatMcpAppModel.ts`](https://github.com/microsoft/vscode/blob/c30f00e4c9f5c20d6f93f40f6bfe6925dda0c45f/src/vs/workbench/contrib/chat/browser/widget/chatContentParts/toolInvocationParts/chatMcpAppModel.ts), [`mcpServerRequestHandler.ts`](https://github.com/microsoft/vscode/blob/c30f00e4c9f5c20d6f93f40f6bfe6925dda0c45f/src/vs/workbench/contrib/mcp/common/mcpServerRequestHandler.ts), [`mcpToolCallUI.ts`](https://github.com/microsoft/vscode/blob/c30f00e4c9f5c20d6f93f40f6bfe6925dda0c45f/src/vs/workbench/contrib/mcp/browser/mcpToolCallUI.ts) | `microsoft/vscode` `main` @ `c30f00e`                                                               |
| Reference host 2, Claude (web, Desktop, iOS): Claude connector docs ([getting started](https://claude.com/docs/connectors/building/mcp-apps/getting-started.md), [quickstart](https://claude.com/docs/connectors/building/mcp-apps/quickstart.md), [troubleshooting](https://claude.com/docs/connectors/building/mcp-apps/troubleshooting.md), [send messages](https://claude.com/docs/connectors/building/mcp-apps/send-messages.md))                                                                                                                                                     | docs as served 2026-11-27; closed source, so behaviour is as documented, not as read                |
| SDK reference host example: [`examples/basic-host`](https://github.com/modelcontextprotocol/ext-apps/tree/87bcdc8cb626d214917f7485595169d1540db61d/examples/basic-host)                                                                                                                                                                                                                                                                                                                                                                                                                    | ext-apps @ `87bcdc8`                                                                                |
| Orca code                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `origin/main` @ `14c6146516c`; the visual and MCP files are unchanged since the map's `ef0d064b08f` |

Markers: **[spec]** normative text, **[src]** read in source code, **[doc]** vendor documentation, **[inferred]** my reading, not tested, **[unverified]** not checked against a primary source.

## 1. Spec version: which one is stable

- `2026-01-26` is the stable version. Its header reads "Status: Stable (2026-01-26)" **[spec]**. The SDK pins `LATEST_PROTOCOL_VERSION = "2026-01-26"` (`src/spec.types.ts:29`) and `AppBridge` accepts only that version (`SUPPORTED_PROTOCOL_VERSIONS = [LATEST_PROTOCOL_VERSION]`, `app-bridge.ts:221`) **[src]**.
- The `draft` adds, compared with stable: `_meta.ui` metadata on `resources/list` entries too (content item wins), `object-src 'none'` in the default CSP, the **sandbox-proxy requirement relaxed** to "any framing that meets general criteria" (ext-apps PR #717, released in v2.1.0 on 2026-11-10), bidirectional `tools/call` / `tools/list` (app-registered tools, WebMCP interop), `ui/notifications/request-teardown` and `ui/download-file` **[spec]**.
- The SDK already ships the draft messages: both 1.7.5 and 2.1.0 `app-bridge.js` contain `ui/download-file` and `ui/notifications/request-teardown` **[src]**.
- npm: `2.1.0` is the newest version (GitHub release "Latest", 2026-11-10); `npm view … version` still returned `2.0.4` on 2026-11-27, so the `latest` dist-tag may lag **[src: npm registry]**.

## 2. Client capability at `initialize`, and server reaction when absent

- The host declares the extension in the MCP `initialize` request **[spec]** (stable §"Client (Host) Capabilities"):

  ```json
  "capabilities": { "extensions": { "io.modelcontextprotocol/ui": { "mimeTypes": ["text/html;profile=mcp-app"] } } }
  ```

  `mimeTypes` is REQUIRED. The extension id is `io.modelcontextprotocol/ui`.

- Orca's SDK `@modelcontextprotocol/sdk@1.32.1` already types `ClientCapabilities.extensions` as `z.record(z.string(), object)` (`dist/esm/types.js:456,534`) **[src]**, so the field passes schema validation without an SDK upgrade.
- VS Code declares exactly this object on every MCP connection (`mcpServerRequestHandler.ts` lines 128-133) **[src]**.
- Server reaction when absent **[spec]**: "Servers SHOULD check client capabilities before registering UI-enabled tools", "SHOULD provide text-only fallback", "MAY register different tool variants". The SDK gives `getUiCapability(clientCapabilities)` for this.
- In practice **[src]**: `registerAppTool` does not check the capability, and none of the 27 servers in `examples/` call `getUiCapability`. The SDK's own `basic-host` example does not declare the capability either. So most servers built on the SDK expose `_meta.ui` to every client. Servers that do gate on it would show no UI to a client that omits it. Orca's own connection must declare it; the agent's connection does not need to.

## 3. Tool `_meta.ui` and the `ui://` resource format

### Tool metadata (`McpUiToolMeta`) **[spec]**

| Field         | Meaning                                                                                                                                                                                                                                            |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `resourceUri` | `ui://…` URI of the view. MUST start with `ui://`; the SDK helper `getToolUiResourceUri` throws otherwise **[src]**. Deprecated flat key `_meta["ui/resourceUri"]` still read and still written by `registerAppTool` **[doc: Claude quickstart]**. |
| `visibility`  | `Array<"model" \| "app">`, default `["model","app"]`. Host MUST NOT list tools without `"model"` to the agent. Host MUST reject a view's `tools/call` for a tool without `"app"`. Cross-server calls are always blocked for app-only tools.        |

CSP, permissions, domain and border are **not** on the tool. They are on the resource.

### Resource **[spec]**

- URI scheme `ui://`; `mimeType` MUST be `text/html;profile=mcp-app` (SDK constant `RESOURCE_MIME_TYPE`); content in `text` or base64 `blob`; MUST be a valid HTML5 document.
- Host MUST fetch it with `resources/read`; MAY prefetch and cache. Servers MAY omit UI resources from `resources/list`.
- `_meta.ui` (`UIResourceMeta`) on the `resources/read` content item. Draft: also on the `resources/list` entry; the content item wins and the host MUST check both.

| `_meta.ui` field      | Meaning                                                                                                                                        |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `csp.connectDomains`  | origins for fetch/XHR/WebSocket → `connect-src`. Omitted = none.                                                                               |
| `csp.resourceDomains` | origins for scripts, styles, images, fonts, media → `script-src style-src img-src font-src media-src`. Wildcard subdomains allowed.            |
| `csp.frameDomains`    | nested iframes → `frame-src`; omitted = `'none'`.                                                                                              |
| `csp.baseUriDomains`  | `base-uri`; omitted = `'self'`.                                                                                                                |
| `permissions`         | `camera`, `microphone`, `geolocation`, `clipboardWrite` (each `{}`). Host MAY honour via iframe `allow`. View must feature-detect.             |
| `domain`              | dedicated sandbox origin. Format is host-defined (Claude: `{sha256(serverUrl)[0:32]}.claudemcpcontent.com` **[doc]**). Omitted = host default. |
| `prefersBorder`       | `true` / `false` / omitted (host decides).                                                                                                     |

Host CSP rules **[spec]**: Host MUST build CSP from the declared domains; MUST NOT allow undeclared domains ("No Loosening"); MAY restrict further; SHOULD log the CSP. Restrictive default when `csp` is omitted:

```
default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' data:; media-src 'self' data:; connect-src 'none';
```

(draft adds `object-src 'none'`). The spec's full construction example adds `font-src 'self'`, `frame-src`, `base-uri`, `object-src 'none'`.

## 4. The postMessage protocol (host ↔ view)

Transport: JSON-RPC 2.0 over `postMessage`. The view is the client; the host acts as an MCP server that proxies the real server **[spec]**.

### Lifecycle

1. View → host request `ui/initialize` `{ protocolVersion, appInfo, appCapabilities }`. `appCapabilities`: `tools?{listChanged}`, `availableDisplayModes?`, `experimental?`.
2. Host → view result `McpUiInitializeResult` `{ protocolVersion, hostCapabilities, hostInfo, hostContext }`.
3. View → host notification `ui/notifications/initialized`. **Host MUST NOT send any request or notification to the view before this.**
4. Host sends `tool-input-partial` (0..n), then `tool-input` (once), then `tool-result` or `tool-cancelled`.
5. Interactive phase (below).
6. Host → view request `ui/resource-teardown` `{reason}` before removing the frame; host SHOULD wait for the reply.

`hostCapabilities` **[spec]**: `openLinks`, `serverTools{listChanged}`, `serverResources{listChanged}`, `logging`, `sandbox{permissions, csp}` (what the host actually granted), `experimental`. The draft adds `downloadFile`, `updateModelContext` and `message` (each lists the content modalities it accepts: `text`, `image`, `audio`, `resource`, `resourceLink`, `structuredContent`) and `sampling{tools}` **[spec]**. The draft does not say which keys gate which view request. So a draft view may check `message`/`updateModelContext` before it calls `ui/message`/`ui/update-model-context`.

`hostContext` (all optional) **[spec]**: `toolInfo{id, tool}`, `theme`, `styles{variables, css.fonts}`, `displayMode`, `availableDisplayModes`, `containerDimensions` (fixed `height`/`width` or flexible `maxHeight`/`maxWidth`), `locale`, `timeZone`, `userAgent`, `platform` (`web|desktop|mobile`), `deviceCapabilities{touch,hover}`, `safeAreaInsets`.

### Message table

| Method                                                                     | Direction | Kind         | Host obligation                                                                                                                                            |
| -------------------------------------------------------------------------- | --------- | ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ui/initialize`                                                            | V→H       | request      | **Required** (answer it).                                                                                                                                  |
| `ui/notifications/initialized`                                             | V→H       | notification | **Required** gate before any host send.                                                                                                                    |
| `ping`                                                                     | both      | request      | Required (trivial).                                                                                                                                        |
| `ui/notifications/tool-input`                                              | H→V       | notification | **MUST**, once, complete arguments, before `tool-result`.                                                                                                  |
| `ui/notifications/tool-input-partial`                                      | H→V       | notification | MAY, 0..n while arguments stream; best-effort closed JSON; MUST stop after `tool-input`.                                                                   |
| `ui/notifications/tool-result`                                             | H→V       | notification | **MUST** when the tool completes (if the view is shown); params = full `CallToolResult` incl. `structuredContent` and `_meta`.                             |
| `ui/notifications/tool-cancelled`                                          | H→V       | notification | **MUST** if cancelled, `{reason}`.                                                                                                                         |
| `ui/resource-teardown`                                                     | H→V       | request      | **MUST** before teardown; SHOULD await reply.                                                                                                              |
| `ui/notifications/host-context-changed`                                    | H→V       | notification | MAY (partial `HostContext`, e.g. theme, size).                                                                                                             |
| `ui/notifications/size-changed`                                            | V→H       | notification | **MUST** listen when dimensions are flexible; `{width, height}`.                                                                                           |
| `tools/call`                                                               | V→H(→S)   | request      | Only if `serverTools` advertised; MUST enforce `visibility` includes `"app"`.                                                                              |
| `resources/read`                                                           | V→H(→S)   | request      | Only if `serverResources` advertised.                                                                                                                      |
| `notifications/message`                                                    | V→H       | notification | Logging; only if `logging` advertised.                                                                                                                     |
| `ui/open-link`                                                             | V→H       | request      | Only if `openLinks`; `{url}` → `{}` or error `-32000`.                                                                                                     |
| `ui/message`                                                               | V→H       | request      | Optional. `{role:"user", content}`; host SHOULD add to conversation, MAY ask consent.                                                                      |
| `ui/update-model-context`                                                  | V→H       | request      | Optional. `{content?, structuredContent?}`; each call overwrites; host SHOULD give the last one to the model on the next turn.                             |
| `ui/request-display-mode`                                                  | V→H       | request      | Optional. `{mode}` → `{mode}` actually set; MUST NOT pick a mode the view did not declare. `AppBridge` answers with the current mode by default **[src]**. |
| `ui/notifications/request-teardown`                                        | V→H       | notification | Draft only; MAY ignore; if accepted, MUST run `ui/resource-teardown`.                                                                                      |
| `ui/download-file`                                                         | V→H       | request      | Draft only (in SDK) **[src]**.                                                                                                                             |
| `tools/call`, `tools/list` on the view; `notifications/tools/list_changed` | H→V       | request      | Draft only: app-registered tools.                                                                                                                          |
| `ui/notifications/sandbox-proxy-ready`, `…/sandbox-resource-ready`         | proxy↔H   | notification | Only for a double-iframe proxy; never forwarded to the view.                                                                                               |

Display modes: `inline | fullscreen | pip` **[spec]**. Inline-only is a valid host: declare `availableDisplayModes: ["inline"]` and the default handler returns `inline`.

"Required vs optional" summary: a minimal conforming host implements initialize/initialized, ping, tool-input, tool-result, tool-cancelled, resource-teardown, size-changed, and enforces CSP and visibility. Everything the view can ask for (`tools/call`, `resources/read`, open-link, message, model-context, display mode, logging) is gated by what `hostCapabilities` advertises **[inferred from spec structure]**.

## 5. Sandbox requirements

### What the spec says

- **Stable (2026-01-26)** **[spec]**: "If the Host is a web page, it MUST wrap the View and communicate with it through an intermediate Sandbox proxy." Host and Sandbox MUST have different origins; the Sandbox MUST have `allow-scripts` **and** `allow-same-origin`; the Sandbox loads the view HTML with the declared CSP. The lifecycle diagram, however, shows a separate branch "Desktop/Native hosts: Render View in an iframe (HTML from the ui:// resource)" without a proxy. So for a desktop host the stable text is ambiguous: the proxy is mandatory only for "a web page".
- **Draft (since PR #717, v2.1.0)** **[spec]**: no framing architecture is required. The general rules are: if the host is a web page, wrap the view in an iframe; host and iframe MUST have **different origins**; the iframe MUST have `allow-scripts` and `allow-same-origin`; host MUST NOT send before `initialized`; the document "must be served with CSP headers" that enforce the declared domains, `frame-src`, `base-uri`, `object-src 'none'`. A warning adds that the document "MUST be served by a server the Host controls" so CSP is set by HTTP headers. Non-normative options: single sandboxed iframe (a host-controlled shim that turns posted bytes into a `blob:` URL and navigates to it, like Gemini's SafeContentFrame; or a host-controlled cross-origin endpoint), or the original double iframe.

### Comparison with a `srcdoc` iframe, `sandbox="allow-scripts"`, no `allow-same-origin`

| Property                         | Spec intent                                           | `srcdoc` + `allow-scripts` only                                                                                                                                                                   |
| -------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Isolation from the host          | different origin                                      | Opaque origin: stronger isolation than the spec asks **[inferred]**.                                                                                                                              |
| `allow-same-origin`              | MUST                                                  | Absent. The view has no `localStorage`, `sessionStorage`, IndexedDB or cookies; access throws `SecurityError` **[inferred, standard browser behaviour]**. Views that persist state locally break. |
| Stable, real origin              | `domain` field, per-server or per-conversation origin | None. An opaque origin sends `Origin: null`; servers whose CORS allowlist expects a host origin refuse `connectDomains` requests **[inferred]**. OAuth inside the view is impossible.             |
| CSP via HTTP header              | draft: MUST be headers from a host-controlled server  | Meta tag only (no response). VS Code also uses a meta tag, see §7, so the meta tag is accepted practice in a shipped host **[src]**.                                                              |
| `'self'` in the default CSP      | refers to the sandbox origin                          | Matches no useful origin for an opaque document **[inferred]**; harmless since views are self-contained.                                                                                          |
| `document.write` / srcdoc quirks | n/a                                                   | The SDK's own basic-host proxy uses `document.write` because "CesiumJS Map won't work with" srcdoc (`examples/basic-host/src/sandbox.ts:98`) **[src]**. Some views fail under srcdoc.             |
| Messaging                        | postMessage                                           | Works: the SDK's `App` posts to `window.parent` with target `"*"` and filters by `event.source` (`message-transport.ts`) **[src]**; it needs no origin.                                           |

Conclusion: a `srcdoc` + `allow-scripts` frame is more isolated than the spec requires, but it does **not** meet the letter of either version (`allow-same-origin` on a different origin), and it breaks the subset of views that use storage, a stable origin, or `document.write`-hostile libraries. The basic message protocol works in it unchanged.

## 6. `AppBridge`: what it covers

`AppBridge` (`@modelcontextprotocol/ext-apps/app-bridge`) extends the MCP SDK `Protocol` class. One instance per view **[src]**.

Covers **[src]**:

- the `ui/initialize` handshake (version negotiation, returns `hostCapabilities` / `hostInfo` / `hostContext`), `ping`, a default `ui/request-display-mode` handler;
- typed senders: `sendToolInput`, `sendToolInputPartial`, `sendToolResult`, `sendToolCancelled`, `setHostContext` (diffs and sends `host-context-changed`), `teardownResource`, `sendSandboxResourceReady`, plus `callTool` / `listTools` on app-registered tools;
- typed handler setters: `onsizechange`, `oninitialized`, `onmessage`, `onopenlink`, `ondownloadfile`, `onrequestteardown`, `onrequestdisplaymode`, `onloggingmessage`, `onupdatemodelcontext`, `oncalltool`, `onreadresource`, `onlistresources`, `onlistresourcetemplates`, `onlistprompts`, `oncreatesamplingmessage`, `onsandboxready`;
- automatic forwarding: if the constructor gets a connected MCP `Client`, `connect()` wires `tools/call`, `resources/*`, `prompts/list` and the `list_changed` notifications straight to that client. With `null`, the host registers handlers itself.
- helpers: `getToolUiResourceUri`, `isToolVisibilityAppOnly`, `isToolVisibilityModelOnly`, `buildAllowAttribute`, and `PostMessageTransport`.

Does **not** cover **[src]** (contrary to the overview page's "handles rendering apps in sandboxed iframes … and security policy enforcement" [doc]):

- creating the iframe, the sandbox proxy, or any CSP. That code lives only in the `basic-host` example.
- **`visibility` enforcement.** The auto-forwarding `oncalltool` passes every call to the client unchecked (`app-bridge.ts`, `connect()`). The host must check `"app"` visibility itself.
- the "no send before `initialized`" rule. It only logs a warning for inbound calls before `initialized`; outbound sends are not blocked.

Transport assumptions **[src]**: `PostMessageTransport(eventTarget, eventSource)` adds a `message` listener on the global `window`, ignores messages whose `event.source` is not the given window, ignores non-JSON-RPC data silently, and posts with target origin `"*"`. So it needs a DOM `window` and a `contentWindow` reference: the bridge runs in the renderer that owns the iframe. It cannot run in the Electron main process unless a custom `Transport` is written.

Bundle size and licence **[src: npm tarballs]**:

| Version | Peer deps                                                                      | `dist/src/app-bridge.js`           | gzip     |
| ------- | ------------------------------------------------------------------------------ | ---------------------------------- | -------- |
| 2.1.0   | `@modelcontextprotocol/client` ^2, `@modelcontextprotocol/core` ^2, `zod` ^4.2 | 34,286 B (minified, deps external) | 8,771 B  |
| 1.7.5   | `@modelcontextprotocol/sdk` ^1.29, `zod` ^3.25 \|\| ^4                         | 42,938 B                           | 11,139 B |

Plus the shared `Protocol` code and zod from the peer, which Orca's bundle may already contain or not **[unverified: renderer bundle not measured]**. Licences: ext-apps MIT; MCP SDK v1 MIT; v2 `client`/`core` Apache-2.0.

Fit with Orca: Orca pins `@modelcontextprotocol/sdk` 1.32.1 and `zod` ~4.6.7, so **ext-apps 1.7.5 fits without new MCP packages**; 2.x needs the v2 split SDK. Both speak protocol `2026-01-26`. Claude's own docs pair 1.x with SDK 1.x ("install the 1.x line … which pairs with the 1.x MCP SDK") **[doc]**.

Electron renderer: no Node API in `app-bridge.js` or `message-transport.js`; v2 `client` ships a `browser` shim and keeps stdio in a separate subpath **[src]**. It should run in Orca's renderer **[inferred, not executed]**. Because Orca's MCP connection lives in the main process, the bridge would be built with `client = null` and handlers that relay over IPC.

## 7. Reference hosts

### VS Code (open source, read at `c30f00e`) **[src]**

- Capability: declares `extensions["io.modelcontextprotocol/ui"].mimeTypes = ["text/html;profile=mcp-app"]` on every server connection.
- Frame: not an `<iframe srcdoc>`. It uses VS Code's own webview (`createWebviewOverlay`) with an **origin per server**: persisted per local server via `WebviewOriginStore`; `allowScripts: true`, `allowForms: true`, `disableServiceWorker: true`. This gives the view a real, stable, distinct origin.
- CSP: a `<meta http-equiv="Content-Security-Policy">` injected into the HTML, built from the resource `_meta.ui.csp` (adds `'unsafe-eval'` to `script-src`/`style-src`). Comment: the CSP and the HTML come from the same server, so they share one trust boundary; it only escapes HTML characters.
- Bridge: **does not use `AppBridge`**. It has its own JSON-RPC switch (`_handleWebviewMessage`) for `ui/initialize`, `tools/call`, `resources/read`, `sampling/createMessage`, `ping`, `size-changed`, `open-link`, `download-file`, `request-display-mode`, `initialized`, `tools/list_changed`, `ui/message`, `update-model-context`, `notifications/message`, plus a private `ui/notifications/sandbox-wheel`. It injects a shim that rewires `window.parent.postMessage` to `acquireVsCodeApi().postMessage`.
- Visibility: `tools/call` from a view is refused unless the tool has the `App` visibility bit (`mcpToolCallUI.ts:131`).
- `ui/message`: puts the text in the chat input box and attaches images/resource links; refuses (`isError: true`) when the input already has text. It does not auto-send.
- `ui/update-model-context`: replaces this server's prior context attachments in the chat input model.
- Display modes: `inline` and `fullscreen` (fixed height in fullscreen, `maxHeight` inline).

### Claude (closed source; from Anthropic's docs) **[doc]**

- Web and Desktop render a **double iframe**: "look for an iframe nested inside another iframe. Your app is loaded as the content of the inner iframe." iOS renders the view in a `WKWebView`.
- Origin: `{hash}.claudemcpcontent.com`; with `_meta.ui.domain` the hash is the first 32 hex chars of SHA-256 of the connector URL and Claude validates it; local stdio servers have no URL, so `domain` is unavailable for them.
- Requires the user to allow the app the first time ("Allow once" / "Always allow").
- `ui/message`: acted on only with user agreement; Claude either asks to allow it or places the text in the message box; never replaces an existing draft; text blocks only, at most 8,000 characters; rate-limited. A success result does not mean the user agreed.
- Supports side panel and fullscreen display modes, app tools (draft), embedded sites (`frameDomains`), downloads (`ui/download-file`).
- Tool results above ~150,000 characters are spilled to a file when code execution is active, and the view then never hydrates.
- Claude Code renders no UI: it is a text-only client.

## 8. Orca fit: can `::orca-visual` host an MCP App view and the AppBridge?

Code read: `src/shared/native-chat/visuals/native-chat-visual-shell.ts`, `src/renderer/src/components/native-chat/media/visuals/NativeChatVisualFrame.tsx`, `src/main/window/security/host-frame-navigation-guard.ts`, `src/main/window/security/host-frame-permission-policy.ts`, and the plugin-frame precedent under `src/main/plugins/panels/guest-isolation/` and `src/shared/plugins/frames/`, all at `origin/main` `14c6146516c`.

**Answer: partly.** The frame can carry the message protocol with small changes. It cannot meet the spec's sandbox rule (`allow-same-origin` on a distinct origin) and must not reuse the visual CSP as-is. Two paths follow.

### What already fits

- **Message channel.** The host listener checks `event.source === frame.contentWindow` and the shell tags its own messages with a per-document `channel`. The SDK's `App` sends untagged JSON-RPC to `window.parent` with `"*"`, and `PostMessageTransport` on the host side also filters by source and ignores non-JSON-RPC. So Orca's shell traffic (`orca-visual-*`) and the MCP Apps JSON-RPC can share the same frame without collisions **[src + inferred]**.
- **Size.** Orca already fits height through `createNativeChatVisualHeightGovernor` and `clampNativeChatVisualHeight` (80-2000 px). `ui/notifications/size-changed {width,height}` can feed the same governor. Advertise `containerDimensions: { width, maxHeight: 2000 }`.
- **Open link.** `ui/open-link` maps to the existing `openHttpLink(url, { forceSystemBrowser: true })` with the same focus, user-activation and 5 s cooldown checks; reply `{}` or a `-32000` error.
- **Theme.** The frame already pushes theme changes in place; the MCP path sends `host-context-changed { theme, styles.variables }` instead. A mapping from Orca tokens to the spec's standardized `--color-*` / `--font-*` variables is needed (stable spec §"Current Standardized Variables").
- **Navigation containment.** `HostFrameNavigationRegistry` allows only the first `about:srcdoc` commit and blocks every other navigation of, or initiated by, a registered frame.

### What must change (srcdoc path, smallest diff)

1. **CSP: build it per resource, do not reuse `NATIVE_CHAT_VISUAL_CSP`.** The visual CSP allows six fixed CDN origins (`NATIVE_CHAT_VISUAL_CDN_ORIGINS`) for every visual. The spec's "No Loosening" rule forbids origins the resource did not declare. An MCP App CSP is: `default-src 'none'`, `script-src`/`style-src` `'unsafe-inline'` + `resourceDomains`, `img-src`/`media-src` `data:` + `resourceDomains`, `font-src` `resourceDomains`, `connect-src` `connectDomains` or `'none'`, `frame-src` `frameDomains` or `'none'`, `object-src 'none'`, `base-uri` `baseUriDomains` or `'none'`, `form-action 'none'`. The declared domain strings need escaping/validation before they enter a meta tag (VS Code escapes only HTML characters).
2. **Bootstrap script.** Keep the shell script for ping/pong, containment and scroll forwarding, but drop its height reporter (the view sends `size-changed`) and the anchor-click link path (use `ui/open-link`), or keep them as a fallback. It is inline and runs before the view, so the MCP CSP must keep `'unsafe-inline'` (the spec default has it).
3. **Frame kind.** Register a new prefix (for example `orca-mcp-app:`) in `HOST_FRAME_KINDS`, so main can give MCP App frames their own permission policy. Today `isPluginFramePermissionRequest` refuses only `plugin-panel`; chat visuals "keep their permissions". An MCP App should get only the declared `permissions` (camera, microphone, geolocation, clipboard-write), also expressed as the iframe `allow` attribute (`buildAllowAttribute`).
4. **Nested frames.** `HostFrameNavigationRegistry.shouldBlock` blocks any navigation whose initiator is a registered frame, so a view's own `<iframe>` from `frameDomains` would be blocked **[inferred from code; not tested]**. Either reject `frameDomains` (allowed: hosts MAY restrict further) or allow child navigations to declared origins.
5. **Bridge.** Mount an `AppBridge(null, hostInfo, hostCapabilities, { hostContext })` per frame with `PostMessageTransport(frame.contentWindow, frame.contentWindow)`, and route `oncalltool` / `onreadresource` over IPC to Orca's own MCP client in main, which must check `visibility` includes `"app"` and that the tool belongs to the same server. Send nothing before `oninitialized`. Use ext-apps **1.7.5** to stay on Orca's SDK 1.32.1.
6. **Teardown.** The frame unmounts with no hook today. MCP Apps need `ui/resource-teardown` with a bounded wait before the frame is removed (pane close, transcript virtualisation).
7. **Capability.** Orca's own client must send `capabilities.extensions["io.modelcontextprotocol/ui"] = { mimeTypes: ["text/html;profile=mcp-app"] }`; `shared-mcp-peer.ts` sends `capabilities: {}` today.

Known limits of this path: no `localStorage`/IndexedDB/cookies inside views; `Origin: null` on `connectDomains` requests (CORS-gated APIs fail); no `domain` support; some libraries that dislike `srcdoc` (Cesium per the SDK example). These do not break the protocol; they break a subset of views.

### Spec-conformant path: reuse the plugin-frame isolation precedent

Plugin frames already moved to isolated guests: a privileged custom scheme registered as `standard` + `secure` (`plugin-frame-scheme.ts`) gives each plugin a real origin with storage, responses carry a `Content-Security-Policy` **header** (`plugin-frame-responses.ts`), and a per-session request policy blocks undeclared network (`plugin-frame-blocked-requests.ts`, `plugin-frame-session-policies.ts`), behind the switch `PLUGIN_ISOLATED_FRAMES_DEFAULT = true`. Serving the `ui://` HTML from a similar host-controlled scheme with one origin per MCP server meets the draft rules: distinct origin, `allow-scripts allow-same-origin`, CSP by header from a server the host controls, and network blocking enforced by the session rather than by CSP alone. It costs more new code (a scheme, a session, a guest registry), and it changes how the frame is embedded (webview guest versus iframe), so the transport and the theme push would follow the plugin bridge rather than `NativeChatVisualFrame` **[inferred; plugin guest internals not read in full]**.

## 9. Findings that contradict or refine the map's Notes (alvistar/orca#3)

1. **The map treats `::orca-visual` as the host surface "once extended".** Both spec versions require `allow-same-origin` on an origin distinct from the host. A `srcdoc` frame without `allow-same-origin` does not conform (stable: only arguably, through the "desktop/native" branch of the diagram). Reference hosts give views a real per-server origin (VS Code webview origin, Claude `*.claudemcpcontent.com`). Orca's plugin isolated-guest frames are a closer precedent than `::orca-visual`.
2. **The visual CSP cannot be reused.** Its fixed CDN allowlist violates "No Loosening"; MCP Apps need a per-resource CSP, `connect-src` from `connectDomains`, and `frame-src` from `frameDomains`.
3. **`AppBridge` does not render, sandbox, apply CSP, or enforce tool visibility**, despite the overview page's wording. Orca must do all four. VS Code does not use `AppBridge` at all.
4. **Version pairing.** ext-apps 2.x needs the v2 split MCP SDK (`@modelcontextprotocol/client`/`core`, Apache-2.0); Orca's SDK 1.32.1 pairs with ext-apps 1.7.5. Same wire protocol `2026-01-26`.
5. **Capability declaration on the agent's path does not matter much.** The SDK's `registerAppTool` and all 27 example servers expose `_meta.ui` whether or not the client declares the extension. Only servers that call `getUiCapability` hide it. This supports the map's choice of a separate Orca connection, and suggests that tool definitions seen by the agent usually carry `resourceUri` as well **[inferred]**.
6. **`ui/message` precedent for the open question "how a view's `ui/message` enters the conversation":** both reference hosts put the text in the user's input box (VS Code; Claude unless already allowed) rather than auto-sending, and refuse to overwrite a draft. Neither auto-submits without consent.
