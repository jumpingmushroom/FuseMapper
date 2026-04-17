import type { PanelTemplate, PanelTemplateFuse, PanelTemplateRow } from '../constants/templates.js';

export interface ExpandedTemplate {
  mainBreakerAmperage: number | null;
  mainBreakerPoles: number;
  rows: PanelTemplateRow[];
  fuses: PanelTemplateFuse[];
}

export function expandTemplate(template: PanelTemplate): ExpandedTemplate {
  return {
    mainBreakerAmperage: template.mainBreakerAmperage,
    mainBreakerPoles: template.mainBreakerPoles,
    rows: [...template.rows],
    fuses: [...template.fuses],
  };
}
