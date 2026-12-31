# Motion

<script setup>
import { ref } from 'vue'
import { Button, Skeleton, StreamingIndicator } from '@convui/ui'
const replay = ref(0)
</script>

Interface transitions and continuous animations have separate tokens.


<ThemeCompare direction="column">
  <Button variant="secondary" size="sm" @click="replay++">Replay animations</Button>
  <div :key="replay" class="convui-demo__stack">
    <Button state="loading" loading-label="Saving">Save changes</Button>
    <StreamingIndicator />
    <Skeleton :lines="3" />
  </div>
</ThemeCompare>

- **Button loading** turns once every 900ms, linearly. The label stays in the layout
  (hidden) and alone decides the width; the spinner and loading label are laid over it,
  so the button keeps its width when loading starts or ends, even with a long loading
  label.
- **Skeleton** breathes in opacity only (1 → 0.6 → 1) over 1800ms, ease-in-out. It never
  moves or changes size.
- **StreamingIndicator** runs a 1200ms cycle. Each dot starts one sixth of a cycle after
  the previous one (200ms), with a small 2px lift.

### Reduced motion

Under `prefers-reduced-motion: reduce`, `--convui-duration-fast` and
`--convui-duration-normal` become `0ms`, so transitions are instant. Continuous
animations are switched off with `animation: none` instead of a 0ms duration (an
infinite animation with zero length would loop endlessly). Loading states stay
recognizable: the spinner rests as an open ring, skeleton lines stay solid, streaming
dots stay dimmed, and indeterminate progress shows a full, faded bar. No animation
library is used.

Use the fast duration for hover and press feedback and the normal duration for larger changes. Choose the standard easing for position and surface transitions, linear for continuous rotation, and ease-in-out for a pulse. Browse **Motion** in [Design Tokens](./design-tokens) for current timing and easing values.

See [Loading & Feedback](../guide/loading-feedback) for fetch, mutation,
refetch, progress, streaming and background operation patterns.
