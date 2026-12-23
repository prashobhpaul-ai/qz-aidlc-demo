---
name: qz-go
description: Carry on until a person is needed
disable-model-invocation: true
---

Carry on with the running story: run `node harness/run.js next`, show its output, start the sub-agent it names, run `node harness/run.js done <stage>` when that agent replies DONE, then `next` again. Stop only when the harness needs a person, or prints STOP or a refusal.
