import type { Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENE } from './scene'

// Dusk over a pixel beach: violet surfaces, a sunset-coral accent.
const { theme, problems } = makeColors({
  label: 'Dusk Palms',
  only: 'dark',
  roles: { accent: '#ff8f6b', danger: '#ff5c7a', success: '#7fd6a0', warning: '#ffc266', pro: '#b98cff' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#140c22',
        'surface-1': '#1b112d',
        'surface-2': '#221636',
        'surface-3': '#281a3e',
        'text-primary': '#f6ecff',
        'text-secondary': '#d6c6ee',
        'text-muted': '#ad9bcb',
      },
    },
  },
})

const BASE: ThemeSetArgs = {
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'dusk-palms', glass: { blur: 14, tint: '#140c22', opacity: 0.58 } },
}

const LOOK: ThemeSetArgs = {
  ...BASE,
  style: {
    // A little more room between lines, so long replies read easily.
    Text: { lineHeight: 24 },
    // Section headings in sunset coral, so each section's start stands out.
    Heading: { color: '#ff9b7a', fontWeight: 'bold' },
    UserMessage: { backgroundColor: '#2c1a46b3', borderColor: '#ff8f6b', borderWidth: 1, radius: 4, paddingX: 14, paddingY: 10 },
    // Each run of Claude's words gets its own card: a violet edge to tell it from the coral one.
    AssistantMessage: { backgroundColor: '#1d1330b3', borderColor: '#9a7ad6', borderWidth: 1, radius: 4, paddingX: 16, paddingY: 12 },
    ToolUse: { backgroundColor: '#1b112d', radius: 2, paddingX: 8 },
  },
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    let set
    try {
      set = await $.theme.set(LOOK)
    } catch (error) {
      $.ui.log(String(error))
      set = await $.theme.set(BASE)
    }
    if (!set.isDrawn) {
      $.ui.status(set.reason)
    }

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') {
      return next(e)
    }
    const { Svg } = $.ui.resolve(e)
    return (
      <Svg
        source={SCENE}
        alt="Pixel-art dusk: a violet sky full of twinkling stars, the sun setting into the sea, and palm trees on the shore"
        isInteractive
      />
    )
  })
}
