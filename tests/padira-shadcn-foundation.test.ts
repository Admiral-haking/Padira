import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import postcss from 'postcss';
import { describe, expect, it } from 'vitest';
import { cn } from '@/lib/utils';
import { designTokens } from '@/theme/design-system';
import { light } from '@/theme/schema/light';

const brandColors = {
  vanilla: '#FFF8EC',
  espresso: '#2C1A16',
  cherry: '#A93643',
  butter: '#E5B94F',
  pistachio: '#8FA477',
  shell: '#E7DCCF',
};

const cssPath = 'src/styles/tailwind.css';
const read = (file: string) => readFileSync(resolve(file), 'utf8');

describe('Padira shadcn foundation', () => {
  it('exports the approved brand palette and bridges semantic values to CSS and MUI', async () => {
    expect(existsSync('src/theme/padira-tokens.ts'), 'the token module exists').toBe(true);
    const { padiraBrandTokens } = await import('@/theme/padira-tokens');
    const { primitive, semantic, component } = padiraBrandTokens;

    expect(primitive.colors).toMatchObject(brandColors);
    expect(semantic).toMatchObject({
      background: '#FFF8EC',
      foreground: '#2C1A16',
      primary: '#2C1A16',
      accent: '#A93643',
      warning: '#E5B94F',
      success: '#8FA477',
      border: '#E7DCCF',
      ring: '#A93643',
    });

    const css = postcss.parse(read(cssPath));
    const variables = new Map<string, string>();
    css.walkDecls((decl) => {
      variables.set(decl.prop, decl.value);
    });

    for (const [name, value] of Object.entries(brandColors)) {
      expect(variables.get(`--padira-${name}`)?.toLowerCase()).toBe(value.toLowerCase());
    }

    for (const name of Object.keys(semantic)) {
      expect(variables.get(`--color-${name}`)).toBe(`var(--${name})`);
      const cssValue = variables.get(`--${name}`);
      const primitiveName = cssValue?.match(/^var\((--padira-[\w-]+)\)$/)?.[1];
      const resolvedValue = primitiveName ? variables.get(primitiveName) : cssValue;
      expect(resolvedValue?.toLowerCase()).toBe(
        semantic[name as keyof typeof semantic].toLowerCase(),
      );
    }

    expect(component.control.focusColor).toBe(semantic.ring);
    expect(variables.get('--padira-control-focus-color')).toBe('var(--ring)');
    expect(light.palette).toMatchObject({
      primary: { main: semantic.primary, contrastText: semantic['primary-foreground'] },
      secondary: { main: semantic.accent, contrastText: semantic['accent-foreground'] },
      background: { default: semantic.background, paper: semantic.card },
      text: { primary: semantic.foreground, secondary: semantic['muted-foreground'] },
      divider: semantic.border,
      success: { main: semantic.success, contrastText: semantic['success-foreground'] },
      warning: { main: semantic.warning, contrastText: semantic['warning-foreground'] },
      error: { main: semantic.destructive, contrastText: semantic['destructive-foreground'] },
    });
  });

  it('loads Tailwind globally for Persian RTL using the bundled Peyda font without preflight', () => {
    const layout = read('src/app/layout.tsx');
    const styles = read(cssPath);

    expect(designTokens.direction).toBe('rtl');
    expect(designTokens.typography.family).toBe('Peyda');
    expect(layout).toMatch(/<html\s+lang="fa"\s+dir="rtl"/);
    expect(layout).toContain("import '@/styles/tailwind.css'");
    expect(layout).toContain('defaultFont.variable');
    expect(read('src/theme/theme.ts')).toContain('Peyda-Regular.woff2');
    expect(styles).toMatch(/--font-sans:\s*var\(--font-default/);
    const imports: string[] = [];
    postcss.parse(styles).walkAtRules('import', (rule) => {
      imports.push(rule.params);
    });
    expect(imports).toEqual(
      expect.arrayContaining([
        "'tailwindcss/theme.css' layer(theme)",
        "'tailwindcss/utilities.css' layer(utilities)",
      ]),
    );
    expect(imports).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/^['"]tailwindcss(?:['"]|\/preflight)/)]),
    );
  });

  it('configures the shadcn CLI for Tailwind v4 and the existing shared aliases', () => {
    expect(existsSync('components.json'), 'the shadcn config exists').toBe(true);
    expect(JSON.parse(read('components.json'))).toMatchObject({
      $schema: 'https://ui.shadcn.com/schema.json',
      style: 'new-york',
      tsx: true,
      rsc: true,
      rtl: true,
      tailwind: { config: '', css: cssPath, cssVariables: true },
      aliases: { components: '@/components', ui: '@/components/ui', utils: '@/lib/utils' },
    });
    expect(cn('px-2', { 'text-start': true }, 'px-4')).toBe('text-start px-4');
  });

  it('exposes the required primitives and their public entry points', async () => {
    const entryPoints = {
      alert: ['Alert', 'AlertTitle', 'AlertDescription'],
      checkbox: ['Checkbox'],
      command: ['Command', 'CommandDialog', 'CommandInput', 'CommandList', 'CommandItem'],
      dialog: ['Dialog', 'DialogTrigger', 'DialogContent', 'DialogTitle'],
      drawer: ['Drawer', 'DrawerTrigger', 'DrawerContent', 'DrawerTitle'],
      'dropdown-menu': [
        'DropdownMenu',
        'DropdownMenuTrigger',
        'DropdownMenuContent',
        'DropdownMenuItem',
      ],
      form: ['Form', 'FormField', 'FormControl', 'FormMessage'],
      input: ['Input'],
      label: ['Label'],
      'navigation-menu': ['NavigationMenu', 'NavigationMenuList', 'NavigationMenuLink'],
      pagination: ['Pagination', 'PaginationContent', 'PaginationPrevious', 'PaginationNext'],
      'radio-group': ['RadioGroup', 'RadioGroupItem'],
      select: ['Select', 'SelectTrigger', 'SelectContent', 'SelectItem'],
      separator: ['Separator'],
      sheet: ['Sheet', 'SheetTrigger', 'SheetContent', 'SheetTitle'],
      skeleton: ['Skeleton'],
      switch: ['Switch'],
      table: ['Table', 'TableHeader', 'TableBody', 'TableRow', 'TableCell'],
      tabs: ['Tabs', 'TabsList', 'TabsTrigger', 'TabsContent'],
      textarea: ['Textarea'],
    };
    const modules = (
      import.meta as ImportMeta & {
        glob: <T>(pattern: string) => Record<string, () => Promise<T>>;
      }
    ).glob<Record<string, unknown>>('/src/components/ui/*.tsx');
    const paths = Object.keys(entryPoints).map((name) => `/src/components/ui/${name}.tsx`);
    expect(
      paths.filter((file) => !modules[file]),
      'required component files',
    ).toEqual([]);

    for (const [name, exports] of Object.entries(entryPoints)) {
      const component = await modules[`/src/components/ui/${name}.tsx`]();
      expect(Object.keys(component), name).toEqual(expect.arrayContaining(exports));
    }
  });
});
