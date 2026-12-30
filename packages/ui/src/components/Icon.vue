<script setup lang="ts">
import alertIcon from '../assets/icons/alert.svg'
import checkIcon from '../assets/icons/check.svg'
import chevronRightIcon from '../assets/icons/chevron-right.svg'
import closeIcon from '../assets/icons/close.svg'
import codeIcon from '../assets/icons/code.svg'
import conversationIcon from '../assets/icons/conversation.svg'
import copyIcon from '../assets/icons/copy.svg'
import infoIcon from '../assets/icons/info.svg'
import minusIcon from '../assets/icons/minus.svg'
import reportIcon from '../assets/icons/report.svg'
import retryIcon from '../assets/icons/retry.svg'
import sendIcon from '../assets/icons/send.svg'
import stopIcon from '../assets/icons/stop.svg'
import systemIcon from '../assets/icons/system.svg'
import toolIcon from '../assets/icons/tool.svg'
import userIcon from '../assets/icons/user.svg'

export type IconName =
  | 'send'
  | 'stop'
  | 'retry'
  | 'check'
  | 'close'
  | 'alert'
  | 'user'
  | 'conversation'
  | 'code'
  | 'report'
  | 'chevron-right'
  | 'copy'
  | 'tool'
  | 'system'
  | 'minus'
  | 'info'

const props = withDefaults(
  defineProps<{
    name: IconName
    size?: 'sm' | 'md' | 'lg'
  }>(),
  {
    size: 'md',
  },
)

const icons: Record<IconName, string> = {
  send: sendIcon,
  stop: stopIcon,
  retry: retryIcon,
  check: checkIcon,
  close: closeIcon,
  alert: alertIcon,
  user: userIcon,
  conversation: conversationIcon,
  code: codeIcon,
  report: reportIcon,
  'chevron-right': chevronRightIcon,
  copy: copyIcon,
  tool: toolIcon,
  system: systemIcon,
  minus: minusIcon,
  info: infoIcon,
}
</script>

<template>
  <span class="convui-icon" :class="`convui-icon--${size}`" aria-hidden="true">
    <img :src="icons[props.name]" alt="" />
  </span>
</template>
