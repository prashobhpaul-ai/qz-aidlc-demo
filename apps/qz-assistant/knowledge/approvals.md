# Approvals

## Who approves a gate
A person approves every gate. Gate 1 is the plan approval before any code is written. Gate 2 is the merge approval before a change reaches main. The person who asked for a story cannot approve it, and an agent can never approve its own work.

## How to approve in Kiro
Type APPROVE G1 or APPROVE G2 in the Kiro chat. To send the work back, type REJECT G1 or REJECT G2 followed by what should change.

## What happens after Gate 2
The harness posts the reviewer agent's note and the approval on the pull request. A person then merges the pull request on GitHub, and the harness tags the release and closes the Jira story.
