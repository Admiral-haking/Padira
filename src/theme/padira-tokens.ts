export const padiraBrandTokens = {
  primitive: {
    colors: {
      vanilla: '#FFF8EC',
      espresso: '#2C1A16',
      cherry: '#A93643',
      butter: '#E5B94F',
      pistachio: '#8FA477',
      shell: '#E7DCCF',
    },
  },
  semantic: {
    background: '#FFF8EC',
    foreground: '#2C1A16',
    card: '#FFFDF8',
    'card-foreground': '#2C1A16',
    primary: '#2C1A16',
    'primary-foreground': '#FFF8EC',
    secondary: '#E7DCCF',
    'secondary-foreground': '#2C1A16',
    muted: '#F3EBDD',
    'muted-foreground': '#6E5148',
    accent: '#A93643',
    'accent-foreground': '#FFF8EC',
    destructive: '#8F2638',
    'destructive-foreground': '#FFF8EC',
    border: '#E7DCCF',
    input: '#E7DCCF',
    ring: '#A93643',
    success: '#8FA477',
    'success-foreground': '#2C1A16',
    warning: '#E5B94F',
    'warning-foreground': '#2C1A16',
  },
  component: {
    control: {
      focusColor: '#A93643',
      radius: '0.5rem',
      minHeight: '2.75rem',
    },
    surface: {
      radius: '0.75rem',
      border: '#E7DCCF',
    },
  },
} as const;

export type PadiraSemanticToken = keyof typeof padiraBrandTokens.semantic;
