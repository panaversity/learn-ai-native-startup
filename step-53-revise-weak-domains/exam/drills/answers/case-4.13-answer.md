# Sealed answer: case 4.13 (open only after writing your diagnosis)

> Co-founder's draft, 20 Dec 2026. If it contradicts the exam guide or step 44, the guide and the step win: note that.

**The flaw:** the lesson that was released is not the lesson that passed the gate. The founder changed L-7's text at 09:10, after the eval at 21:40, and built release R-12 from the edited text. "Mark it urgent" is new behaviour that no held-out case and no judge ever checked. The gate's result applies only to the exact version it tested.

**Why it matters:** the canary is a safety net, not a test. It watches one signal, a rise in lawyer corrections, and 5% of firms for 48 hours may never meet a case where a false "urgent" does harm. An untested change can reach every firm.

**The fix:** any edit makes it a new candidate. Run the edited L-7 through the same gate (5 of 5 held-out cases, a judge from a different model). Only then freeze it as an immutable release and canary it. The order is gate, then immutable release, then canary, then everyone.

**The harmless detail:** a 5% canary for 48 hours with automatic rollback at a 20% rise in corrections is a normal set-up. Nothing in it is wrong.

**Rests on:** steps 43 and 44 (the gate, immutable releases, canary and rollback). Objective 4.13.
