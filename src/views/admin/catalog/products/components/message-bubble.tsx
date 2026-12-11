import * as React from 'react';
import ReactMarkdown from 'react-markdown';
import { ChevronDown, Wrench } from 'lucide-react';
import { useFormContext } from 'react-hook-form';
import CodeBlock from '@/components/code';
import { ImageUploader } from '@/components/image-uploader';
import { cn } from '@/lib/utils';
import { type LLMToolCall, translateFunctions } from './llm-text-helpers';

export function MessageBubble({
  role,
  text,
  tools,
  send,
}: {
  role: 'user' | 'assistant' | 'system' | 'tool';
  text: string;
  tools?: LLMToolCall[];
  send?: any;
}) {
  const [show, setShow] = React.useState(false);
  const { getValues, setValue } = useFormContext();

  if (tools?.length) {
    return (
      <div className="my-2 flex w-full flex-col justify-end gap-3 px-1">
        <div className="text-xs [&_a]:text-primary [&_a]:underline [&_li]:my-1 [&_p]:my-1">
          <ReactMarkdown
            components={{
              p: ({ children }) => <p>{children}</p>,
              a: ({ children, href }) => (
                <a href={href} target="_blank" rel="noreferrer">
                  {children}
                </a>
              ),
            }}
          >
            {text}
          </ReactMarkdown>
        </div>
        {tools.map((tool) =>
          tool.function.name !== 'set_variant_mediaIds' ? (
            <div key={tool.id} className="grid gap-2">
              <button
                type="button"
                aria-expanded={show}
                aria-controls={`product-tool-${tool.id}`}
                className="flex items-center gap-2 text-start text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setShow((last) => !last)}
              >
                <Wrench aria-hidden="true" className="size-4 shrink-0" />
                <span>فراخوانی متد: {translateFunctions(tool.function.name)}</span>
                <ChevronDown
                  aria-hidden="true"
                  className={cn('size-4 transition-transform', show && 'rotate-180')}
                />
              </button>
              {show ? (
                <div id={`product-tool-${tool.id}`}>
                  <CodeBlock language="bash">
                    {typeof tool.function.arguments === 'object'
                      ? JSON.stringify(tool.function.arguments)
                      : tool.function.arguments}
                  </CodeBlock>
                </div>
              ) : null}
            </div>
          ) : (
            <div key={tool.id}>
              <ImageUploader
                multiple
                value={getValues(`variants.${(tool.function.arguments as any).index}.mediaIds`)}
                maxFiles={10}
                label="تصویر"
                scope="attachment"
                onChange={(values) => {
                  setValue(`variants.${(tool.function.arguments as any).index}.mediaIds`, values);
                  send?.({
                    message: {
                      role: 'tool',
                      tool_call_id: tool.id,
                      content: JSON.stringify(getValues()),
                    },
                    model: 'deepseek-v4-flash',
                    tool_choice: 'auto',
                  });
                }}
              />
            </div>
          ),
        )}
      </div>
    );
  }

  if (role === 'tool') {
    return (
      <div className="my-2 grid gap-2 px-1">
        <button
          type="button"
          aria-expanded={show}
          className="flex items-center gap-2 text-start text-xs text-muted-foreground hover:text-foreground"
          onClick={() => setShow((last) => !last)}
        >
          <Wrench aria-hidden="true" className="size-4 shrink-0" />
          <span>فراخوانی متد انجام شد. برای دیدن نتایج اینجا کلیک کنید.</span>
          <ChevronDown
            aria-hidden="true"
            className={cn('size-4 transition-transform', show && 'rotate-180')}
          />
        </button>
        {show ? (
          <CodeBlock language="bash">
            {typeof text === 'string' ? text : JSON.stringify(text)}
          </CodeBlock>
        ) : null}
      </div>
    );
  }

  const isUser = role === 'user';
  return (
    <div className="flex w-full px-1">
      <div
        className={cn(
          'w-full rounded-2xl px-4 py-3 text-sm shadow-sm [&_a]:underline [&_li]:my-1 [&_p]:my-1',
          isUser ? 'bg-primary text-primary-foreground' : 'bg-muted text-foreground',
        )}
      >
        <ReactMarkdown
          components={{
            p: ({ children }) => <p>{children}</p>,
            a: ({ children, href }) => (
              <a href={href} target="_blank" rel="noreferrer">
                {children}
              </a>
            ),
          }}
        >
          {text}
        </ReactMarkdown>
      </div>
    </div>
  );
}
