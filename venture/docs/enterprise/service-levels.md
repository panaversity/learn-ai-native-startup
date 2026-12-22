# Service levels offered (step 47)

> Each one is backed by what step 35 measures (`product/docs/service-levels.md`). **Measured values: unknown so far**, because the measurement started with migration 016 and the pilot is days old. Do not promise any of these to a customer until four weeks of measurements meet them.

| Service level | Offered | Backed by | If we miss it |
| --- | --- | --- | --- |
| Reply to an entry within 1 minute | 95% of entries in a month | `usage_events.duration_ms`, `npm run service-levels` | that month's fee reduced by 10% (the founder's choice to confirm) |
| Night list queued by 12:45 AM Karachi | 95% of shop-nights in a month | `owner_messages` keys with `-dailylist-` | same |
| Support first response | as in `support-playbook.md` | the support log (to start) | an apology and the fix date in writing |

Not offered: an uptime percentage (Cloudflare and Neon free plans make no promise we could pass on), and any guarantee about WhatsApp delivery (Meta's service).
