import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const source = (file: string) => readFile(path.join(root, file), 'utf8');

describe('SEO admin header extraction', () => {
  it('keeps operational actions in a reusable feature component', async () => {
    const page = await source('src/app/admin/seo/seo-admin-view.tsx');
    const header = await source('src/app/admin/seo/components/SeoAdminHeader.tsx');

    expect(page).toContain("import { SeoAdminHeader } from './components/SeoAdminHeader';");
    expect(page).not.toContain('function SeoAdminHeader(');
    expect(header).toContain("'/api/admin/seo/automation'");
    expect(header).toContain("'/api/admin/seo/run'");
    expect(header).toContain('onFullAutomation');
  });

  it('keeps assistant state and transport outside the page module', async () => {
    const page = await source('src/app/admin/seo/seo-admin-view.tsx');
    const assistant = await source('src/app/admin/seo/components/SeoAssistantPanel.tsx');
    expect(page).toContain("import { SeoAssistantPanel } from './components/SeoAssistantPanel';");
    expect(page).not.toContain('function SeoAssistantPanel(');
    expect(assistant).toContain("'/api/admin/seo/assistant'");
    expect(assistant).toContain('onAfterAction');
  });

  it('keeps SEO diagnostics panels outside the page module', async () => {
    const page = await source('src/app/admin/seo/seo-admin-view.tsx');
    const diagnostics = await source('src/app/admin/seo/components/SeoDiagnosticsPanels.tsx');
    expect(page).toContain("from './components/SeoDiagnosticsPanels';");
    expect(page).not.toContain('function SearchConsolePanel(');
    expect(diagnostics).toContain('SearchConsolePanel');
    expect(diagnostics).toContain('WebVitalsPanel');
    expect(diagnostics).toContain('GuardrailsPanel');
  });
});
