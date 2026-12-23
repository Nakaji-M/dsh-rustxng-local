# dsh-rustxng-local

Registers a RustXNG metasearch server that you already run (for example, in a
podman container) as the DSH web search provider.

- It downloads no binary and executes no downloaded code.
- Every search is one HTTP request to the configured `baseUrl`:
  `${baseUrl}/search?q=...&format=json`.
- The shipped anonymous HTTP fetcher (`fetchProvider: http`) remains the
  `web_fetch` backend.

## Configuration

The bundle patch pins `web.searchProvider` to `rustxng-local`. Open **Plugins >
Installed plugins > Local RustXNG web search**, open the `rustxng-local` row's
**Configure** page, and change **Base URL** there; saving writes the override to
that device's profile, so the default in this package stays untouched. The row
config can also be overridden in a profile patch:

```yaml
- id: rustxng-local
  config:
    baseUrl: http://rustxng.example:29483
```

The fields are:

| Field | Default | Meaning |
| --- | --- | --- |
| `baseUrl` | `http://127.0.0.1:29483` | Base URL of the RustXNG HTTP server |
| `searchTimeoutMs` | `30000` | Per-search timeout in milliseconds |
| `maxResults` | `10` | Default result count requested from RustXNG |
| `language` | `""` | Optional SearXNG-style language code; empty uses the engine default |
| `safesearch` | `1` | Safe search level (0, 1, 2) |

The provider appears as **RustXNG (local)** in **Plugins > Built-in plugin
settings > Web search and fetch** under Search.

## Use from another device

The bundle only needs the RustXNG HTTP endpoint, so another device running DSH
can install the same bundle and point it at this host. Copy this directory (or
the packed `.tgz` beside it) to the other device, then install it there with
**Plugins > Add plugin** (or `plugin_manager` `install_bundle` with the local
path). The bundle patch pins `web.searchProvider` automatically.

Install from the `.tgz` when possible: its dependency on the DSH config-schema
package is fetched automatically. If you copy the directory instead, run
`pnpm install --prod` inside it once before installing so that dependency is
present.

The default `baseUrl` is `http://127.0.0.1:29483` (a RustXNG server on the same
machine). For another device, set **Base URL** in that device's plugin settings
to the address that reaches port 29483 on the RustXNG host, such as its LAN
address or an external URL.
