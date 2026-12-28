---
slug: ecosystem-overview
lang: en
title: "The full map: skill-first design, multi-client UI and E2E relay"
description: "Connect all nine earlier chapters into the complete Alma architecture: skill + CLI evolution, Go+MyGo desktop/WASM builds, and end-to-end encrypted mobile relay."
collection: alma
order: 90
kind: lesson
status: published
tags: [Alma, Skill-first, MyGo, E2E Encryption, Architecture]
---

## Why does Alma avoid piling up built-in tools?

Across the previous nine chapters you traced the agent loop, tool discovery, compaction, client reconciliation, SQLite transactions and dual-backend routing. Step back now and read the headline rule in `CLAUDE.md`:

> **Alma must be skill-first architecture! Never depend on or add any built-in tools — this is how it evolves itself.**

Traditional agents often hard-code a new tool schema for every integration. Tool catalogs bloat the prompt, and changing one parameter requires a new release. Alma takes a different path:

- **Keep a tiny set of general executors** at the runtime layer (such as `Bash`, `Read` and `Write`).
- **Package domain workflows as self-contained skills** (`electron/skills/bundled/*/SKILL.md`) that instruct the agent when to run CLI commands (like `alma browser` or `alma send file`) through `Bash`.
- **Unify multiple agents in one client**: beyond its own agent, Alma acts as the GUI for `herdr`, displaying Claude Code, Codex and pi sessions as chats and surfacing whichever agent needs your input.

## Five surfaces in one repository

Mapping the top-level directories gives a clean picture of the whole project:

| Directory | Stack | Responsibility |
| --- | --- | --- |
| `desktop-native/` | Go + MyGo (GPU-drawn) | macOS / Windows / Linux desktop app; the exact same Go UI compiles to `GOOS=js GOARCH=wasm` for the browser Web UI |
| `server-go/` + `electron/` | Go + TypeScript (Node) | Local `alma-server` dual backend on port 23001 handling model turns, SQLite, skills, MCP and channel bots |
| `shared/` | TypeScript / JSON | Shared cross-client contracts: locales, thread ledger reference spec, themes and relay crypto vectors |
| `ios-native/`, `android-native/` | SwiftUI / Jetpack Compose | Mobile apps for approvals and replies away from your desk |
| `relay-server/` | Cloudflare Workers / Durable Objects | Public relay bridging phone and desktop — **forwards ciphertext only** |

<div class="alma-figure-scroll"><svg viewBox="0 0 640 220" role="img" aria-label="Alma E2E encrypted relay handshake diagram: the phone sends an ephemeral P-256 public key and nonce, the desktop computes ECDH and derives directional AES keys and confirm tags via HKDF salted with the pairing code; the relay only forwards ciphertext while a 1024-frame sliding window drops replays"><text x="320" y="20" fill="var(--ink)" font-size="12" font-weight="700" text-anchor="middle">Phone to desktop: blind relay forwarding with ECDH + pairing-code keys</text><rect x="14" y="46" width="152" height="122" rx="8" fill="var(--soft)" stroke="var(--diagram-line)"/><text x="90" y="68" fill="var(--ink)" font-size="10.5" font-weight="700" text-anchor="middle">Phone (Initiator)</text><text x="90" y="90" fill="var(--muted)" font-size="9" text-anchor="middle">iOS / Android App</text><text x="90" y="110" fill="var(--ink)" font-size="8.5" text-anchor="middle">Ephemeral epk_i + n_i</text><text x="90" y="130" fill="var(--ink)" font-size="8.5" text-anchor="middle">Verifies confirm-r → ok</text><text x="90" y="152" fill="var(--accent)" font-size="8.5" font-weight="600" text-anchor="middle">Holds pairing Code</text><rect x="236" y="54" width="168" height="106" rx="8" fill="var(--card)" stroke="var(--diagram-line)" stroke-dasharray="5 3"/><text x="320" y="78" fill="var(--muted)" font-size="10.5" font-weight="700" text-anchor="middle">relay-server (blind)</text><text x="320" y="100" fill="var(--ink)" font-size="9" text-anchor="middle">Matches RoutingToken only</text><text x="320" y="118" fill="var(--muted)" font-size="8.5" text-anchor="middle">No code · No private key</text><text x="320" y="138" fill="var(--muted)" font-size="8.5" text-anchor="middle">Sees AEAD ciphertext only</text><rect x="474" y="46" width="152" height="122" rx="8" fill="var(--accent)"/><text x="550" y="68" fill="var(--on-accent)" font-size="10.5" font-weight="700" text-anchor="middle">Desktop (Responder)</text><text x="550" y="90" fill="var(--on-accent)" font-size="9" text-anchor="middle">server-go/relaye2e</text><text x="550" y="110" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">ECDH(sk_r, epk_i)</text><text x="550" y="130" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">HKDF → C2S / S2C keys</text><text x="550" y="152" fill="var(--on-accent)" font-size="8.5" text-anchor="middle">1024-frame replay window</text><path d="M166 86 H234" stroke="var(--accent)" stroke-width="1.5"/><path d="M229 82 L236 86 L229 90" fill="none" stroke="var(--accent)" stroke-width="1.5"/><path d="M404 86 H472" stroke="var(--accent)" stroke-width="1.5"/><path d="M467 82 L474 86 L467 90" fill="none" stroke="var(--accent)" stroke-width="1.5"/><text x="200" y="79" fill="var(--accent)" font-size="8.5" text-anchor="middle">hi</text><text x="438" y="79" fill="var(--accent)" font-size="8.5" text-anchor="middle">hi</text><path d="M474 128 H406" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M411 124 L404 128 L411 132" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M236 128 H168" stroke="var(--diagram-arrow)" stroke-width="1.5"/><path d="M173 124 L166 128 L173 132" fill="none" stroke="var(--diagram-arrow)" stroke-width="1.5"/><text x="438" y="143" fill="var(--muted)" font-size="8.5" text-anchor="middle">AEAD</text><text x="200" y="143" fill="var(--muted)" font-size="8.5" text-anchor="middle">AEAD</text><text x="320" y="200" fill="var(--muted)" font-size="9.5" text-anchor="middle">Even a compromised relay cannot read messages or kill a live session by replaying old frames</text></svg></div>
<p class="alma-figure-caption">Figure 10.1 · End-to-end encrypted relay channel and replay protection</p>

## Run the E2E crypto and replay tests locally

Run both `relaye2e` tests from the Alma repository root. The first checks byte-for-byte parity with TypeScript WebCrypto vectors; the second verifies that replayed frames are dropped without killing the session.

```bash
go -C server-go test ./internal/relaye2e -run '^Test(CryptoVectors|SessionDropsReplayedFrames)$' -count=1 -v
```

### Source walkthrough: binding session keys to the pairing code

<figure class="source-excerpt">
<figcaption>Alma · Go <code>server-go/<wbr>internal/<wbr>relaye2e/<wbr>crypto.go:99–135</code></figcaption>

```go
func DeriveSessionKeys(p DeriveParams) (*SessionKeys, error) {
	peer, err := ecdh.P256().NewPublicKey(p.PeerPublicRaw)
	if err != nil {
		return nil, err
	}
	shared, err := p.Private.ECDH(peer)
	if err != nil {
		return nil, err
	}
	h := sha256.New()
	h.Write([]byte(Protocol))
	h.Write(p.InitiatorPublicRaw)
	h.Write(p.ResponderPublicRaw)
	h.Write(p.InitiatorNonce)
	h.Write(p.ResponderNonce)
	transcript := h.Sum(nil)
	salt := []byte(p.Code)
	derive := func(label string) []byte {
		k, err := hkdf.Key(sha256.New, shared, salt, label+string(transcript), 32)
		if err != nil {
			panic(err)
		}
		return k
	}
	return &SessionKeys{
		C2S:              derive("c2s|"),
		S2C:              derive("s2c|"),
		ConfirmResponder: derive("confirm-r|"),
		ConfirmInitiator: derive("confirm-i|"),
	}, nil
}

// ReplayWindowSize is how far behind the newest accepted frame a late one
// may still arrive (a DTLS/IPsec-style sliding window). Senders number
// frames 0, 1, 2… per direction; a frame whose number was already accepted,
// or is older than the window, is a replay and is dropped.
const ReplayWindowSize = 1024
```

</figure>

Three details do the heavy lifting:

1. **Forward secrecy plus authentication**: ephemeral P-256 keys produce `shared`, the full handshake transcript is hashed, and the pairing code `p.Code` salts HKDF. Without the pairing code, a man-in-the-middle relay cannot forge `ConfirmResponder` or `ConfirmInitiator`.
2. **Separate directional keys**: `C2S` encrypts phone-to-desktop frames while `S2C` encrypts desktop-to-phone frames, preventing nonce collisions.
3. **No relay kill switch**: replayed or too-old frames return `ErrReplayed` and are silently dropped rather than tearing down the session.

<details><summary>If the relay never sees the pairing code, how does it match a phone to the right desktop?</summary><p>Both peers derive a one-way routing token via DeriveRoutingToken(code) (HKDF-SHA256). The relay pairs tunnels by that token without ever learning the pairing code or deriving the session keys.</p></details>

## Ten-chapter wrap-up: your first contribution to Alma

You now have both halves of the codebase: the **Agent harness core (Chapters 1–6)** and the **production engineering stack (Chapters 7–10)**. Three concrete ways to start modifying the repo:

1. **Write a small skill**: mirror `electron/skills/bundled/todo/SKILL.md` with clear steps and `allowedTools` to add a workflow without touching core runtime code.
2. **Add a regression test**: encode a race condition you want to guard against in `desktop-native/internal/ledger/ledger_test.go` or `server-go/internal/msgtree/msgtree_test.go` and run `go test`.
3. **Read another `postmortem/`**: pick a past incident, trace its commits and see how the regression fence keeps the bug from returning.

Return to the [ten-chapter learning path](learning-path.html) anytime to review.

Source excerpts from Alma 0.4.3043 · [e5e84ba58 · MIT](learning-path.html#source-notice)
