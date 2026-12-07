import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { chatCompletionWithRetry } from '@/utils/ai-proxy';
import { clampChatHistory } from '@/ai/prompt-payloads';
import { assistantAiDisabledError, loadAssistantAiProvider } from '@/services/ai/assistantProvider';
import { HttpError, requirePermission } from '@/lib/auth';
import { jsonError } from '@/lib/http';
import { actorFromUser, logAuditLater, requestContext } from '@/observability/audit-log';
import {
  createWorkflow,
  getWorkflowDashboard,
  listWorkflows,
  transitionWorkflow,
} from '@/services/wms/workflowService';
import { deleteBalance, listBalances, upsertBalance } from '@/services/wms/balanceService';
import {
  deleteLocation,
  generateLocations,
  listLocations,
  updateLocation,
  upsertLocation,
} from '@/services/wms/locationService';
import { getWmsVariantCatalog } from '@/services/wms/variantCatalogService';
import { connectMongoose } from '@/lib/mongoose';

export const runtime = 'nodejs';

const requestSchema = z.object({
  message: z.string().trim().min(1).max(4000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      }),
    )
    .optional(),
});

type AssistantAction =
  | 'create_workflow'
  | 'update_workflow_status'
  | 'delete_workflow'
  | 'upsert_balance'
  | 'delete_balance'
  | 'search_variants'
  | 'list_workflows'
  | 'list_balances'
  | 'generate_locations'
  | 'upsert_location'
  | 'update_location'
  | 'delete_location'
  | 'list_locations'
  | 'get_dashboard'
  | 'answer_only';

const assistantPlanSchema = z.object({
  action: z.string().default('answer_only'),
  args: z.record(z.string(), z.unknown()).default({}),
  reply: z.string().default(''),
});

const allowedActions: AssistantAction[] = [
  'create_workflow',
  'update_workflow_status',
  'delete_workflow',
  'upsert_balance',
  'delete_balance',
  'search_variants',
  'list_workflows',
  'list_balances',
  'generate_locations',
  'upsert_location',
  'update_location',
  'delete_location',
  'list_locations',
  'get_dashboard',
  'answer_only',
];

const systemPrompt = `You are a Persian WMS admin assistant for an ecommerce warehouse panel.
Return ONLY valid JSON. No markdown.
You can manage warehouse workflows, bin-level inventory, variants, dashboard and operational tasks.
Allowed actions:
- create_workflow: args may include type, notes, priority, warehouseCode, dockCode, lines[{sku,barcode,quantity,fromBinCode,toBinCode,lotNo,serialNo}]
- update_workflow_status: args {id,status}
- delete_workflow: args {id}
- upsert_balance: args {id?,binCode,productId,variantId,sku,barcode,quantity,reservedQuantity,status,lotNo,serialNo,ownerCode,warehouseCode}; id/identity/status are immutable on update and quantity is applied as an audited absolute target
- delete_balance: args {id}
- search_variants: args {q,status,stock,image,sort,limit}
- list_workflows: args {q,type,status,limit}
- list_balances: args {q,status,binCode,ownerCode,limit}
- generate_locations: args {warehouseCode,zoneCode,aisleCode,rackPrefix,startX,startZ,rackSpacing,tierSpacing,racks,bays,tiers,type,dimensions{width,height,depth},capacity{maxUnits,maxWeightKg},replaceAisle}
- upsert_location: args {warehouseCode,zoneCode,aisleCode,rackCode,bayCode,tierCode,binCode,type,position{x,y,z},dimensions{width,height,depth},capacity{maxUnits,maxWeightKg},traits,active}
- update_location: args {id, fields:{any upsert_location fields}}
- delete_location: args {id}
- list_locations: args {warehouseCode,q,zoneCode,aisleCode,active,limit}
- get_dashboard: args {}
- answer_only: no mutation, just explain.
If required IDs for mutation are missing, use answer_only and ask for the missing exact field.
For delete actions, only delete when the user clearly says حذف or پاک کن and provides an exact id.
For warehouse structure, prefer generate_locations when user asks to create a hall/aisle/rack/tier pattern.
Respond as {"action":"...","args":{...},"reply":"short Persian explanation of what you will do or did"}.`;

function parseAssistantJson(content: string): {
  action: AssistantAction;
  args?: any;
  reply?: string;
} {
  const trimmed = content
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  const jsonStart = trimmed.indexOf('{');
  const jsonEnd = trimmed.lastIndexOf('}');
  if (jsonStart < 0 || jsonEnd < jsonStart) {
    throw new Error(
      'پاسخ هوش مصنوعی ساختار عملیاتی معتبر نداشت. لطفاً دستور را کوتاه‌تر و دقیق‌تر بنویسید.',
    );
  }
  const parsed = assistantPlanSchema.parse(JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1)));
  return {
    ...parsed,
    action: allowedActions.includes(parsed.action as AssistantAction)
      ? (parsed.action as AssistantAction)
      : 'answer_only',
  };
}

async function askDeepSeek(
  message: string,
  history: Array<{ role: 'user' | 'assistant'; content: string }>,
) {
  // The assistant group is off by default; when on, it runs on whichever
  // backend the panel selects (Ollama, DeepSeek or OpenAI).
  const provider = await loadAssistantAiProvider();
  if (provider === 'off') throw assistantAiDisabledError();
  const { data } = await chatCompletionWithRetry(
    {
      model: 'deepseek-v4-flash',
      messages: [
        { role: 'system', content: systemPrompt },
        // Client-supplied history: bound per-turn length, not just turn count.
        ...clampChatHistory(history),
        { role: 'user', content: message },
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
    },
    { provider, retries: 1, cacheTask: 'wms-assistant', maxTokens: 1200 },
  );
  return parseAssistantJson(String(data?.choices?.[0]?.message?.content ?? '{}'));
}

async function executeAction(action: AssistantAction, args: any, userId: string) {
  await connectMongoose();
  if (action === 'create_workflow') {
    return createWorkflow({ ...args, createdBy: userId });
  }
  if (action === 'update_workflow_status') {
    if (!args.id || !args.status) throw new Error('شناسه عملیات و وضعیت لازم است.');
    return transitionWorkflow(args.id, args.status);
  }
  if (action === 'delete_workflow') {
    if (!args.id) throw new Error('شناسه عملیات لازم است.');
    return transitionWorkflow(args.id, 'cancelled');
  }
  if (action === 'upsert_balance') {
    return upsertBalance({ ...args, actorId: userId, source: 'api' });
  }
  if (action === 'delete_balance') {
    if (!args.id) throw new Error('شناسه موجودی مکانی لازم است.');
    return deleteBalance({
      id: args.id,
      actorId: userId,
      source: 'api',
      note: 'حذف تاییدشده توسط دستیار WMS',
    });
  }
  if (action === 'search_variants') {
    return getWmsVariantCatalog({
      ...args,
      page: 1,
      limit: Math.min(Number(args.limit ?? 10), 20),
    });
  }
  if (action === 'list_workflows') {
    return listWorkflows({ ...args, page: 1, limit: Math.min(Number(args.limit ?? 10), 30) });
  }
  if (action === 'list_balances') {
    return listBalances({ ...args, page: 1, limit: Math.min(Number(args.limit ?? 10), 30) });
  }
  if (action === 'generate_locations') {
    return generateLocations(args);
  }
  if (action === 'upsert_location') {
    return upsertLocation(args);
  }
  if (action === 'update_location') {
    if (!args.id) throw new Error('شناسه مکان انبار لازم است.');
    return updateLocation(args.id, args.fields ?? args);
  }
  if (action === 'delete_location') {
    if (!args.id) throw new Error('شناسه مکان انبار لازم است.');
    return deleteLocation(args.id);
  }
  if (action === 'list_locations') {
    return listLocations({ ...args, page: 1, limit: Math.min(Number(args.limit ?? 30), 100) });
  }
  if (action === 'get_dashboard') {
    return getWorkflowDashboard();
  }
  return null;
}

function needsDeleteConfirmation(action: AssistantAction) {
  return ['delete_workflow', 'delete_balance', 'delete_location'].includes(action);
}

const MUTATING_ACTIONS: AssistantAction[] = [
  'create_workflow',
  'update_workflow_status',
  'delete_workflow',
  'upsert_balance',
  'delete_balance',
  'generate_locations',
  'upsert_location',
  'update_location',
  'delete_location',
];

// Simple per-user fixed-window rate limit (in-memory; resets on redeploy). Keeps a
// runaway assistant loop from hammering the LLM + mutating the warehouse.
const RATE_LIMIT = 20;
const RATE_WINDOW_MS = 60_000;
const hits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(userId: string) {
  const now = Date.now();
  const entry = hits.get(userId);
  if (!entry || entry.resetAt < now) {
    hits.set(userId, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return;
  }
  entry.count += 1;
  if (entry.count > RATE_LIMIT) {
    throw new HttpError(429, 'تعداد درخواست‌های دستیار بیش از حد مجاز است؛ کمی صبر کنید.');
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requirePermission(req, 'wms:write');
    checkRateLimit(user._id.toString());
    const input = requestSchema.parse(await req.json());
    const dryRun = req.nextUrl.searchParams.get('dryRun') === 'true';
    const plan = await askDeepSeek(input.message, input.history ?? []);
    if (
      needsDeleteConfirmation(plan.action) &&
      !/تایید\s*حذف|confirm\s*delete/i.test(input.message)
    ) {
      return NextResponse.json({
        ok: true,
        action: 'answer_only',
        reply: 'برای عملیات حذف، لطفاً شناسه دقیق را همراه عبارت «تایید حذف» ارسال کنید.',
        result: null,
      });
    }

    // Dry-run: return the planned action + args without executing any mutation.
    if (dryRun && MUTATING_ACTIONS.includes(plan.action)) {
      return NextResponse.json({
        ok: true,
        dryRun: true,
        action: plan.action,
        args: plan.args ?? {},
        reply: `پیش‌نمایش (اجرا نشد): ${plan.reply || plan.action}`,
        result: null,
      });
    }

    const result = await executeAction(plan.action, plan.args ?? {}, user._id.toString());

    // Audit every assistant action — mutating ones at higher severity — so the AI's
    // effect on the warehouse is fully traceable.
    if (MUTATING_ACTIONS.includes(plan.action)) {
      logAuditLater({
        action: plan.action.startsWith('delete')
          ? 'delete'
          : plan.action.startsWith('create')
            ? 'create'
            : 'update',
        entity: 'wms-assistant',
        summary: `دستیار AI: ${plan.action}`,
        actor: actorFromUser(user),
        metadata: { message: input.message, action: plan.action, args: plan.args ?? {} },
        severity: 'high',
        suspicious: plan.action.startsWith('delete'),
        ...requestContext(req),
      });
    }

    return NextResponse.json({
      ok: true,
      action: plan.action,
      reply: plan.reply || 'درخواست انجام شد.',
      result,
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'پیام دستیار معتبر نیست.', issues: error.issues },
        { status: 422 },
      );
    }
    if (error instanceof HttpError) return jsonError(error.status, error.message);
    return jsonError(
      400,
      error instanceof Error ? error.message : 'خطا در اجرای دستیار انبارداری.',
    );
  }
}
