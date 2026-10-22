# Credits and tokens

## How are credits kept low
Most stages run as scripts that use no model at all. A router picks the smallest model that can do each agent stage well, each agent gets only the context its stage needs, and stories that are not ready are sent back before any agent starts.

## Where do I see token spend
Run node harness/run.js tokens in Kiro. It shows the estimated tokens for every stage and phase, the total, and how the run compares with doing every stage on the largest model.

## What is a credit
Kiro bills model use in credits. The harness estimates tokens from what it measures and records the credits a person reads off the chat.
