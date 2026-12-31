# Approval

<script setup>
import { reactive } from 'vue'
import { ProtocolBlockSkeleton, Approval } from '@convui/ui'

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
      approvedMessage: 'This action was authorized by you.',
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
      rejectedMessage: 'No action was executed.',
      reviseLabel: 'Revise request',
    },
  },
}

const last = reactive({ default: '', dark: '' })

function note(theme, kind) {
  last[theme] = kind
}
</script>

Approve / reject panel from generative `approval` payloads. Emits `approve` /
`reject` as UI intents — hosts must bind them to `ActionRegistry` / engine
flows. AI-generated approval is **not** user consent. **Implemented**
(pending review and visual approval).

Related: protocol [ConfirmationBlock](./confirmation-block) ·
[Security](/guide/security) ·
[Generative Blocks](/design-system/generative-blocks).

## Demo

Pending (Figma Approval `34:324` — no detail block):

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Approval
        :block="pending"
        @approve="() => note(theme, 'approve')"
        @reject="() => note(theme, 'reject')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

## States

Approved (detail + Done) and Rejected (Revise request):

<ThemeCompare direction="column">
  <template #default="{ theme }">
    <div class="convui-demo__stack convui-demo__stack--wide">
      <Approval
        :block="approved"
        @done="() => note(theme, 'done')"
      />
      <Approval
        :block="rejected"
        @revise="() => note(theme, 'revise')"
      />
      <p class="convui-demo__meta" role="status">Last emit: {{ last[theme] || '—' }}</p>
    </div>
  </template>
</ThemeCompare>

Header icons: info (pending), check (approved), close (rejected). Detail is
shown when present (typical for approved).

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
import { Approval } from '@convui/ui'
import type { CustomBlock } from '@convui/protocol'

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

function onApprove(): void {
  // Host: ActionRegistry / confirmAction — not the generative payload alone.
}
</script>

<template>
  <Approval :block="block" @approve="onApprove" @reject="() => {}" />
</template>
```

## API

### Props

| Prop | Type | Default | Notes |
| --- | --- | --- | --- |
| `block` | `CustomBlock` | — | Prefer in streams |
| `data` | `ApprovalPayload` | — | Standalone when `block` is omitted |

`ApprovalPayload`: `state` (`pending` \| `approved` \| `rejected`), `title`,
optional `message`, `detail` (`code` + `meta`), result messages, button labels
(`approveLabel`, `rejectLabel`, `doneLabel`, `reviseLabel`), `actionId`
(hint only).

### Emits

| Event | Payload | Notes |
| --- | --- | --- |
| `approve` | — | Primary when `state === 'pending'` |
| `reject` | — | Secondary when `state === 'pending'` |
| `confirm` | — | Alias of `approve` |
| `cancel` | — | Alias of `reject`; also Done dismiss |
| `done` | — | Approved Done button |
| `revise` | — | Rejected Revise request |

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

## Usage guidelines

- Show approval only for work already gated by the registry and server policy.
- Prefer ConfirmationBlock when you need engine-bound confirm/cancel for a
  pending invocation id.
- Omit `detail` on pending specimens when the Figma master has none; include it
  on approved when the host has a code + meta summary.

## Limitations and security

- Does not call the engine; hosts wire emits.
- `actionId` is a UI hint, not authorization.
- Privileged operations require server-side checks.
- AI-generated confirmation is not user consent.

## Loading

Do not flash approve/reject until the host has a real decision to bind.
Approximate layout with ProtocolBlockSkeleton `confirmation`.

<ThemeCompare direction="column">
  <ProtocolBlockSkeleton kind="confirmation" label="Loading approval" />
</ThemeCompare>
