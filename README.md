# Gym support agent: the agentic loop and `stop_reason`

A small TypeScript example of an agentic loop, written by hand with the Claude
Messages API. The assistant looks up bookings, issues refunds, finds class times
and hands work to a person.

The bookings and refunds are in-memory sample data. The Claude API calls are real
and use your API credits.

## Run it

You need Node 24 or later and a Claude API key.

```sh
npm install
cp .env.example .env    # then put your key in .env
npm start               # uses the default message
npm start -- "Please refund booking BK-9999. My email is maya@example.com."
npm run typecheck
```

## Files

- `src/agent.ts`: the loop (`runAgent`), plus `runTool` and `textOf`
- `src/tools.ts`: tool definitions, handlers and sample data
- `src/index.ts`: the command line
- `runs/`: saved output from real runs

## How the loop works

Each round sends the conversation to Claude and checks `stop_reason`:

| `stop_reason` | What the code does |
| --- | --- |
| `end_turn` | Returns Claude's text. |
| `tool_use` | Adds Claude's message unchanged, runs every tool call, and sends all the results back in one user message. Then it starts the next round. |
| anything else | Throws an error that names the `stop_reason`. |

The loop stops with an error after `MAX_ROUNDS` rounds.

If a handler throws, the error goes back to Claude as a `tool_result` with
`is_error: true`, so Claude can choose another step.

## Rules kept in code

Claude asks for actions, but the handlers decide what is allowed:

- Every booking tool checks that the booking belongs to the verified member.
- The refund amount comes from the booking, not from Claude.
- A refund above `REFUND_LIMIT` (€50) fails and points Claude to `hand_off_to_human`.
- A booking can be refunded only once.

To keep the example short, any email in the data counts as verified. A real app
needs a proper sign-in.

## Saved runs

Each file is the unedited output of one run. Claude's wording and choice of tools
can differ when you run it again.

| File | Message | Changed constant | Result |
| --- | --- | --- | --- |
| `default.txt` | default | none | Refund is over the limit, so it goes to staff |
| `higher-limit.txt` | default | `REFUND_LIMIT = 100` | Refund is issued |
| `unknown-booking.txt` | refund BK-9999 | none | The booking is not found |
| `no-tools.txt` | "What can you help me with?" | none | Claude answers in one round |
| `max-tokens.txt` | default | `MAX_TOKENS = 20` | Error: `max_tokens` |
| `max-rounds.txt` | default | `MAX_ROUNDS = 1` | Error: no answer |
