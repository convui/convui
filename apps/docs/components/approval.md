# Approval

<script setup>
import { reactive } from 'vue'
import { GenerativeBlockSkeleton, Approval } from '@convui/ui'

const pending = {
  id: 'blk_appr_1',
  type: 'custom',
  data: {
    name: 'approval',
    payload: {
      state: 'pending',
      title: 'Deploy to production?',
      message: 'This will roll out build 1.4.2 to the edge fleet.',
      approveLabel: 'Approve',
      rejectLabel: 'Reject',
      actionId: 'deploy_prod',
    },
  },
}

const approved = {
  id: 'blk_appr_2',
  type: 'custom',
  data: {
    name: 'approval',
    payload: {
      state: 'approved',
      title: 'Deploy to production?',
      detail: {
        code: 'deploy.prod',
        meta: { build: '1.4.2', env: 'production' },
      },
      doneLabel: 'Done',
    },
  },
}

const rejected = {
  id: 'blk_appr_3',
  type: 'custom',
  data: {
    name: 'approval',
    payload: {
      state: 'rejected',
      title: 'Deploy to production?',
      reviseLabel: 'Revise request',
    },
  },
}

const last = reactive({ default: '', dark: '' })
// Simulated host. A real one takes the id from `runAction` and the result from
// `confirmAction` / `cancelAction`.
const waiting = { status: 'pending', invocationId: 'inv_demo' }
const host = reactive({ default: waiting, dark: waiting })

function note(theme, kind) {
  last[theme] = kind
}

function decide(theme, status) {
  host[theme] = { status, invocationId: 'inv_demo' }
  note(theme, status)
}

function restart(theme, kind) {
  host[theme] = waiting
  note(theme, kind)
}
</script>

Approve / reject panel from generative `approval` payloads. It keeps three things
apart: the **intent** (the user pressed Approve), the **consent** (the host
resolved a pending invocation) and the **result** (what the registry returned).
AI-generated approval is **not** user consent. **Implemented**
(pending review and visual approval).

Related: protocol [ConfirmationBlock](./confirmation-block) ·
[Security](/guide/security) ·
[Generative Blocks](/design-system/generative-blocks).

## Demo

Pending (Figma Approval `34:324` — no detail block), with a simulated host:

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Approval
        :block="pending"
        :host-state="host[theme]"
        @approve="() => decide(theme, 'approved')"
        @reject="() => decide(theme, 'rejected')"
        @done="() => restart(theme, 'done')"
        @revise="() => restart(theme, 'revise')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## States

Approved (detail + Done) and Rejected (Revise request), as reported by the host
through `hostState`:

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Approval
        :block="approved"
        :host-state="{ status: 'approved' }"
        @done="() => note(theme, 'done')"
      />
      <Approval
        :block="rejected"
        :host-state="{ status: 'rejected' }"
        @revise="() => note(theme, 'revise')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

Header icons: info (pending, unverified), check (approved), close (rejected).
Detail is shown when present (typical for approved).

| `hostState` | Shows |
| --- | --- |
| `pending` + `invocationId` | Approve / Reject |
| `executing` + `invocationId` | Approve loading, Reject unavailable (`aria-disabled`, keeps focus) |
| `approved` / `rejected` | Result and Done / Revise |
| `error` | `message` as an alert and Revise |
| omitted or without a valid `invocationId`, payload `pending` | Approve / Reject disabled |
| omitted, payload `approved` / `rejected` | Unverified report |

### Request not bound yet

A pending payload alone offers nothing to approve. The layout stays, with both
decisions disabled, until the host provides the pending invocation:

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Approval :block="pending" />
  </div>
</ThemeCompare>

### Result claimed by the model

A payload with `state: 'approved'` proves nothing. Without `hostState` the block
says so, and its `approvedMessage` / `rejectedMessage` are not shown:

<ThemeCompare direction="column">
  <div class="convui-demo__stack convui-demo__stack--wide">
    <Approval :block="approved" />
  </div>
</ThemeCompare>

## Custom envelope

```json
{
  "id": "blk_appr_1",
  "type": "custom",
  "data": {
    "name": "approval",
    "payload": {
      "state": "pending",
      "title": "Deploy to production?",
      "message": "This will roll out build 1.4.2 to the edge fleet.",
      "approveLabel": "Approve",
      "rejectLabel": "Reject",
      "actionId": "deploy_prod"
    }
  }
}
```

## Usage

```vue
<script setup lang="ts">
import { Approval, type ApprovalHostState } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

const props = defineProps<{ hostState?: ApprovalHostState }>()
const emit = defineEmits<{ confirm: [invocationId: string]; cancel: [invocationId: string] }>()

const block: CustomBlock = {
  id: 'blk_appr_1',
  type: 'custom',
  data: {
    name: 'approval',
    payload: {
      state: 'pending',
      title: 'Deploy to production?',
      message: 'This will roll out build 1.4.2 to the edge fleet.',
      actionId: 'deploy_prod',
    },
  },
}

// Parent: confirmAction(invocationId) / cancelAction(invocationId), then a new hostState.
function onApprove(): void {
  if (props.hostState?.status === 'pending') emit('confirm', props.hostState.invocationId)
}

function onReject(): void {
  if (props.hostState?.status === 'pending') emit('cancel', props.hostState.invocationId)
}
</script>

<template>
  <Approval :block="block" :host-state="hostState" @approve="onApprove" @reject="onReject" />
</template>
```

### Binding to an invocation

1. The host decides which `actionId` values an approval may ask for, and
   registers each one with `requiresConfirmation: true`.
2. When the message completes, the host calls `runAction({ actionId, messageId,
   blockId })`. The registry answers `pending_confirmation` with an
   `invocationId`; nothing has run yet.
3. The host passes `{ status: 'pending', invocationId }` through `Message`
   [`block-states`](./message#host-state).
4. On `approve` / `reject`, the host checks that message, block, action and
   `invocationId` match its own pending record, removes the record, and calls
   `confirmAction` / `cancelAction`.
5. The returned status becomes the next `hostState`.

`done` and `revise` only dismiss or reopen the request in the UI. They must not
confirm or cancel an invocation.

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `ApprovalPayload` | — | Standalone when `block` is omitted |
| `hostState` | `ApprovalHostState` | — | State derived from `ActionRegistry`; never read from the payload |

`ApprovalHostState` with `pending` / `executing` and an `invocationId` may also carry
host-written consent text (`ConsentHostText`): `summary` (what will run), and
`approveLabel` / `rejectLabel`. When present, `summary` is shown above the model's
message and the labels replace the payload labels on the decision buttons. Without
them the payload labels are used, as before.

```ts
const hostState: ApprovalHostState = {
  status: 'pending',
  invocationId: pending.invocationId,
  // From your ActionRegistry entry, never from the model payload:
  summary: 'Delete 3 customer records',
  approveLabel: 'Delete records',
  rejectLabel: 'Keep records',
}
```

`ApprovalPayload`: `state` (`pending` \| `approved` \| `rejected`), `title`,
optional `message`, `detail` (`code` + `meta`), result messages, button labels
(`approveLabel`, `rejectLabel`, `doneLabel`, `reviseLabel`), `actionId`
(hint only).

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `approve` | — | Approve button; only while a pending invocation is bound |
| `reject` | — | Reject button; only while a pending invocation is bound |
| `done` | — | Done button; never answers an invocation |
| `revise` | — | Revise button; never answers an invocation |
| `interaction` | `{ intent, payload? }` | The same intents, for `Message`; `approve` / `reject` carry the bound `invocationId` |

**Breaking (F06.1):** the `confirm` and `cancel` aliases were removed. They were
indistinguishable from a [ConfirmationBlock](./confirmation-block) answer once
forwarded by `Message`. Listen to `approve` / `reject`.

### Slots

None. Uses [Button](./button) and [Icon](./icon).

## Tokens

| Token | Use |
| --- | --- |
| Button / Icon tokens | Actions and header |
| `--convui-success` | Approved result |
| `--convui-muted` | Rejected result / detail meta |
| `--convui-background` | Detail code panel |

## Accessibility

- Root is `role="group"` labeled with `title`.
- Result messages use `role="status"`.
- Buttons expose accessible names from labels.
- An unbound request says so in screen-reader-only text.

## Usage guidelines

- Show approval only for work already gated by the registry and server policy.
- Prefer ConfirmationBlock when you need engine-bound confirm/cancel for a
  pending invocation id.
- Omit `detail` on pending specimens when the Figma master has none; include it
  on approved when the host has a code + meta summary.

## Limitations and security

- Does not call the engine; hosts wire emits.
- `invocationId` in an intent is an echo of `hostState`. Compare it with the host
  record before acting on it.
- `actionId` is a UI hint, not authorization.
- Privileged operations require server-side checks.
- AI-generated confirmation is not user consent.
- **Everything in the payload is written by the model**: title, message, `detail` and
  the button labels. A manipulated model can label Approve as "Cancel" or describe a
  different action than the pending invocation. The click always answers the real
  invocation, so pass the host's own `summary`, `approveLabel` and `rejectLabel` in
  `hostState` for any action with consequences; the model text is then only a
  complement.

## Loading

Do not flash approve/reject until the host has a real decision to bind.
While the block is being fetched, use
[GenerativeBlockSkeleton](./skeleton#generative-blocks) `approval`. For a running
decision use `hostState.status: 'executing'`, not a skeleton.

<ThemeCompare direction="column">
  <GenerativeBlockSkeleton kind="approval" label="Loading approval" />
</ThemeCompare>
