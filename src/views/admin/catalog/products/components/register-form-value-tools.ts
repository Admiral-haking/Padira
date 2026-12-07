import type { AddToolProps } from 'easy-llm-call';
import { parseAIFormValue } from './product-form-value';

type RegisterTool = { registerTool: (name: string, tool: Omit<AddToolProps, 'name'>) => unknown };
type SetValue = (name: string, value: unknown, options?: { shouldTouch?: boolean }) => unknown;

export function registerFormValueTools(options: {
  llm: RegisterTool;
  setValue: SetValue;
  getValues: () => Record<string, any>;
  summarize: (values: Record<string, any>) => string;
  normalize?: (key: string, value: unknown) => unknown;
}) {
  const normalize = options.normalize ?? ((_key, value) => value);
  options.llm.registerTool('set_values', {
    desc: 'set several form fields at once. preferred over set_value. it will return a compact form snapshot.',
    props: {
      values: {
        type: 'object',
        desc: 'map of field path to value. json strings are parsed.',
        required: true,
      },
    },
    func: async ({ values }) => {
      for (const [key, raw] of Object.entries((values ?? {}) as Record<string, unknown>)) {
        if (!key) continue;
        options.setValue(key, normalize(key, parseAIFormValue(raw)), { shouldTouch: true });
      }
      return options.summarize(options.getValues());
    },
    type: 'auto',
  });

  options.llm.registerTool('set_value', {
    desc: 'set a single form field. prefer set_values when writing more than one. it will return a compact form snapshot.',
    props: {
      key: {
        type: 'string',
        desc: 'the key of the property you want to set',
        required: true,
      },
      value: {
        type: 'string',
        desc: 'the value of that field; JSON strings are parsed when possible',
        required: true,
      },
    },
    func: async ({ key, value }) => {
      options.setValue(key, normalize(key, parseAIFormValue(value)), { shouldTouch: true });
      return options.summarize(options.getValues());
    },
    type: 'auto',
  });
}
