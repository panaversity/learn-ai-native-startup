# Incident drills

**No person has done one yet.** The step asks for a partner or a friend who follows only the runbook. Below is what the AI tried by itself before that, so that the commands work on the day.

## A rehearsal by the AI, 2026-12-25

On the local demo, with made-up shops. **It wrote the runbook itself, so it can't show whether somebody else would understand it.**

| What | Result |
| --- | --- |
| The database was switched off | `/health` said `{"ok":false,"part":"database"}` at the next look |
| The ten-minute look ran | After 5 seconds and a second try, the alarm rang. The email named chapter 1 and how to stop, and no shop |
| `npm run stop -- stop all`, with the database still off | It worked, in under a second. Before, nobody had tried that |
| A new close while everything was stopped | After a minute it still hadn't asked the owner anything, as it should be |
| The database came back | `/health` said ok again after 8 seconds, most of it for starting our demo |

**The slowest part is hearing of it: up to ten minutes,** plus the time until somebody reads an email. A watcher outside, which phones, is what makes that shorter.

## The drill with a person, one hour

The founder plays the outage and says nothing. The other person has the runbook, a terminal and the local demo (`demo.md`). They have never seen the code.

1. Start the demo. Start a close as Olive.
2. Without a word, stop the database: end the process whose number is the first line of `.demo/postgres/postmaster.pid`.
3. Say only: "An owner writes that nothing works." Start the clock.
4. Write down when they found the right chapter, when they stopped or decided not to, when they wrote to customers, and **each time they were stuck or asked you something.** Each of those is a hole in the runbook.
5. Mend the runbook on the same day. Do it again with chapter 3.

### The commands, on Windows

Tried by the AI on Linux on 2026-12-31, and not yet on Windows. `--drill` looks for trouble every minute, so the alarm rings soon.

| Who | Window | Command | What happens |
| --- | --- | --- | --- |
| Founder | 1 | `npm run demo -- --local --fresh --ready --drill` | wait for "CloseBook is running". Emails show here, the alarm too |
| Friend | 2 | `. .\.demo\drill.ps1` | sets the address and the key for this window |
| Friend | 2 | `curl.exe http://127.0.0.1:8791/health` | `{"ok":true}` |
| Founder | 3 | `Stop-Process -Id (Get-Content .demo\postgres\postmaster.pid -TotalCount 1) -Force` | the database is gone. Say nothing |
| Friend | 2 | *whatever the runbook says* | the founder only writes down times and places where they are stuck |
| Founder | 1 | Ctrl+C, then `npm run demo -- --local --drill` | "Neon is back". Only after the friend has said what they would do |

| Date | Who (role, no name) | Which chapter | Found after | Told customers after | Where they got stuck | What we changed |
| --- | --- | --- | --- | --- | --- | --- |
| *none yet* | | | | | | |
