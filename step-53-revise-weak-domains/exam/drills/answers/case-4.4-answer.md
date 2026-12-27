# Sealed Answer — Case 4.4

## Flaw (objective 4.4)

The worker is not durable/safe for side effects. It uses in-memory state, so eviction loses the "already sent" marker. It has no idempotency key saved before the outside SMS call, so duplicate clicks/retries send the SMS twice. Conversation actions are also not serialized per conversation/clinic state, causing race/conflicting state updates.

## Why it matters

SMS is a real side effect. After eviction/retry, the system cannot know what already happened, so it duplicates or corrupts handoff state. This breaks trust and can cause operational harm.

## Fix

- Run each conversation/clinic worker in its own Durable Object (named from verified company/clinic identity), handling messages one at a time.
- Before the SMS side effect, save an idempotency key (e.g., via `api.memo()` / durable stored step result) keyed to the handoff action; on retry/restart, reuse the saved result instead of sending again.
- Persist state in durable storage (DO/SQLite/Neon as appropriate), not memory.
- Resume after crash/eviction from durable state; keep approval/wait steps durable/hibernating where needed.

## Harmless detail

The slow SMS provider dashboard refresh is noise; the real fault is missing durable idempotency and per-conversation serialization.

## Step/key concept reference

Step 18 (durable worker on Pi Durable + Durable Objects): one DO per conversation, serialize messages, `api.memo()` idempotency before side effects, resume after eviction/crash.
