import * as React from 'react';
import { Box, Collapse, Link, Paper, Stack, Typography } from '@mui/material';
import { useFormContext } from 'react-hook-form';
import ReactMarkdown from 'react-markdown';
import CodeBlock from '@/components/code';
import { ImageUploader } from '@/components/image-uploader';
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
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          px: 1,
          cursor: 'pointer',
          flexDirection: 'column',
          my: 2,
        }}
      >
        <Box
          sx={{
            '& p,a, li': {
              fontSize: 12,
            },
          }}
        >
          <ReactMarkdown
            components={{
              p: Typography,
              a: Link,
            }}
          >
            {text}
          </ReactMarkdown>
        </Box>
        {tools.map((x) =>
          x.function.name !== 'set_variant_mediaIds' ? (
            <Box key={x.id}>
              <Stack
                direction="row"
                alignItems="center"
                gap={1}
                sx={{ cursor: 'pointer' }}
                onClick={() => setShow((last) => !last)}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width={16} height={16} viewBox="0 0 24 24">
                  <g fill="none" stroke="currentColor" strokeWidth={1.5}>
                    <path
                      d="M7 10c0-1.414 0-2.121.44-2.56C7.878 7 8.585 7 10 7h4c1.414 0 2.121 0 2.56.44c.44.439.44 1.146.44 2.56v4c0 1.414 0 2.121-.44 2.56c-.439.44-1.146.44-2.56.44h-4c-1.414 0-2.121 0-2.56-.44C7 16.122 7 15.415 7 14z"
                      opacity={0.5}
                    ></path>
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12.429 10L11 12h2l-1.429 2"
                    ></path>
                    <path d="M4 12c0-3.771 0-5.657 1.172-6.828S8.229 4 12 4s5.657 0 6.828 1.172S20 8.229 20 12s0 5.657-1.172 6.828S15.771 20 12 20s-5.657 0-6.828-1.172S4 15.771 4 12Z"></path>
                    <path
                      strokeLinecap="round"
                      d="M4 12H2m20 0h-2M4 9H2m20 0h-2M4 15H2m20 0h-2m-8 5v2m0-20v2M9 20v2M9 2v2m6 16v2m0-20v2"
                      opacity={0.5}
                    ></path>
                  </g>
                </svg>
                <Typography variant="caption" color="text.secondary">
                  فراخوانی متد: {translateFunctions(x.function.name)}
                </Typography>
              </Stack>

              <Collapse in={show} unmountOnExit>
                <CodeBlock
                  language="bash"
                  children={
                    typeof x.function.arguments === 'object'
                      ? JSON.stringify(x.function.arguments)
                      : x.function.arguments
                  }
                />
              </Collapse>
            </Box>
          ) : (
            <Box key={x.id}>
              <ImageUploader
                multiple
                value={getValues(`variants.${(x.function.arguments as any).index}.mediaIds`)}
                maxFiles={10}
                label="تصویر"
                scope="attachment"
                onChange={(values) => {
                  setValue(`variants.${(x.function.arguments as any).index}.mediaIds`, values);
                  send?.({
                    message: {
                      role: 'tool',
                      tool_call_id: x.id,
                      content: JSON.stringify(getValues()),
                    },
                    model: 'deepseek-v4-flash',
                    tool_choice: 'auto',
                  });
                }}
              />
            </Box>
          ),
        )}
      </Box>
    );
  }

  if (role === 'tool') {
    return (
      <Box
        sx={{
          display: 'flex',
          justifyContent: 'flex-end',
          px: 1,
          cursor: 'pointer',
          flexDirection: 'column',
          my: 2,
        }}
        onClick={() => setShow((last) => !last)}
      >
        <Stack direction="row" alignItems="center" gap={1}>
          <svg xmlns="http://www.w3.org/2000/svg" width={16} height={16} viewBox="0 0 24 24">
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="m20.352 10.52l-1.716 5.15c-1.21 3.63-1.816 5.446-2.703 5.962c-.844.49-1.887.49-2.73 0c-.888-.516-1.493-2.331-2.703-5.962c-.195-.583-.292-.874-.455-1.118a2.2 2.2 0 0 0-.597-.597c-.244-.163-.535-.26-1.118-.454c-3.63-1.21-5.446-1.816-5.962-2.703a2.72 2.72 0 0 1 0-2.731C2.884 7.18 4.7 6.575 8.33 5.364l5.15-1.716c4.498-1.5 6.747-2.25 7.934-1.062s.438 3.436-1.062 7.935"
              clipRule="evenodd"
              opacity={0.5}
            ></path>
            <path
              fill="currentColor"
              d="M13.046 10.902a.75.75 0 0 1 .006-1.06l4.21-4.164a.75.75 0 0 1 1.055 1.066l-4.21 4.164a.75.75 0 0 1-1.061-.006"
            ></path>
          </svg>

          <Typography variant="caption" color="text.secondary">
            فراخوانی متد انجام شد. برای دیدن نتایج اینجا کلیک کنید.
          </Typography>
        </Stack>
        <Collapse in={show} unmountOnExit>
          <CodeBlock
            language="bash"
            children={typeof text === 'string' ? text : JSON.stringify(text)}
          />
        </Collapse>
      </Box>
    );
  }
  const isUser = role === 'user';
  return (
    <Box
      sx={{
        display: 'flex',
        px: 1,
        width: '100%',
      }}
    >
      <Paper
        elevation={2}
        sx={{
          px: 2,
          py: 1.25,
          borderRadius: '1rem',
          width: '100%',
          bgcolor: !isUser ? 'primary.contrastText' : 'info.main',
          color: !isUser ? 'primary.main' : 'info.contrastText',
          '& p,a, li': {
            fontSize: 14,
          },
        }}
      >
        <ReactMarkdown
          components={{
            p: Typography,
            a: Link,
          }}
        >
          {text}
        </ReactMarkdown>
      </Paper>
    </Box>
  );
}
