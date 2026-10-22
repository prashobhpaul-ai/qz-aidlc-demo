# Tool tiers

## What are the tool tiers
Every tool an AI agent can use belongs to one of four tiers. Tier 0 is reading files and searching. Tier 1 is writing inside the stage the agent was given. Tier 2 is harness actions under the harness identity, such as branches, commits and pull requests. Tier 3 is for people only: approving a gate, answering a question, pushing to main, merging and releasing.

## Who can use tier 3
Only people. An agent that tries a tier 3 action is refused by the guard before the action runs, and the refusal is recorded in the audit log.

## Why tiers matter
Tiers keep the fast work automatic and the decisions human. The higher the tier, the more a mistake would cost, so the more control it gets.
