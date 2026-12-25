# Artifact Types

The main kinds of document, the question each one answers, and when to create one.

| Type | Question | Lives in | Create it when |
| --- | --- | --- | --- |
| Spec | What must the game do? | `spec/project/`, `spec/domain/` | A behaviour or rule is stable and no existing spec owns it |
| ADR | Why did we choose this? | `adr/` | A later change should not reverse the choice without knowing the reason |
| Epic | Which features make up a large piece of work? | `plans/epics/EP-XXX-name/` | The work needs several features in an order |
| Feature | What will be delivered, and how will we know it works? | `plans/epics/<epic>/features/FT-XXXX-name/` | A slice can be played and checked on its own |
| Scenario | How do we prove a critical flow still works? | `spec/testing/scenarios/` | A break in the flow would spoil the game |
| Seed | What state does a check start from? | `spec/testing/seeds/` | Two or more checks need the same starting state |
| Index | What is in this folder? | every folder | Always; a document no index links to is lost |

## What each one contains

- **Spec:** rules in the present tense. No history, no reasons; link the ADR for those.
- **ADR:** the decision, why, and the trade-offs. When it is reversed, mark it `Deprecated` and link the one that replaces it; do not rewrite it.
- **Epic and feature:** value, deliverables, context links, acceptance. When it lands, the spec takes over as the source of truth.
- **Scenario and seed:** steps somebody else can repeat and get the same result.

## Which one do I need?

1. It says what happens on screen: a spec.
2. It starts with "because": an ADR.
3. It says what we will do next: a plan.
4. It is a fact about how one function works: a comment in the code.

Related documents:

- [Writing format](format.md): The markdown shape and naming rules for all of these. Read this while writing one.
- [Examples](examples.md): A short example of each. Read this for a starting point to copy.
