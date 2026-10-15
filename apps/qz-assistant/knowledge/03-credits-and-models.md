# Cost and models

## How credits are kept low
The harness runs a deterministic path for everything that can be decided by code: the ticket readiness check, routing, test design, scaffolding, lint, unit tests, compliance and the handoff records. Those stages use no model and cost no credits. A model is used only for the creative stages, such as requirements, design, code and review.

## Model routing
A router scores each work item for complexity using signals such as the number of endpoints, user interface work, audio, integrations, security and the number of acceptance criteria. The score picks a tier. Small items run on the smallest model, medium items on a mid-size model, and only complex design work goes to the largest model. The router is a script, so the choice of model is itself deterministic and recorded.

## Credit ledger
Each run has a credit ledger in the observability folder. It lists every stage, whether it ran as a command or on a model, which model, the estimated credits from the routing weights, and the measured number of model turns once the stage has run. The actual figure from the Kiro status bar is recorded next to the estimate.
