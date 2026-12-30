# StatusBadge

Compact status tone for neutral, success, warning, danger, and info.

<script setup>
import { StatusBadge } from '@convui/ui'
</script>

<DemoFrame title="StatusBadge">
  <div class="convui-demo__row">
    <StatusBadge>Neutral</StatusBadge>
    <StatusBadge status="success">Success</StatusBadge>
    <StatusBadge status="warning">Warning</StatusBadge>
    <StatusBadge status="danger">Danger</StatusBadge>
    <StatusBadge status="info">Info</StatusBadge>
  </div>
</DemoFrame>
