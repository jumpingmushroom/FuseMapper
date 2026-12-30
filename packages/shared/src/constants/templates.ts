import type { FuseType } from '../types/index.js';

export interface PanelTemplate {
  id: string;
  label: string;
  description: string;
  mainBreakerAmperage: number | null;
  mainBreakerPoles: number;
  rows: PanelTemplateRow[];
  fuses: PanelTemplateFuse[];
}

export interface PanelTemplateRow {
  position: number;
  label: string | null;
  maxFuses: number;
}

export interface PanelTemplateFuse {
  rowPosition: number;
  slotNumber: number;
  poles: number;
  amperage: number;
  type: FuseType;
  curveType?: 'B' | 'C' | 'D';
  label: string;
}

export const BLANK_TEMPLATE: PanelTemplate = {
  id: 'blank',
  label: 'Blank panel',
  description: 'Empty panel. Add rows and breakers yourself.',
  mainBreakerAmperage: null,
  mainBreakerPoles: 2,
  rows: [],
  fuses: [],
};

export const NORWEGIAN_HOUSEHOLD_TEMPLATE: PanelTemplate = {
  id: 'no-household-12row',
  label: 'Norwegian 12-row household (NEK 400)',
  description: '3-phase 63 A main, 12 rows of 10 slots, typical residential circuits pre-placed.',
  mainBreakerAmperage: 63,
  mainBreakerPoles: 3,
  rows: Array.from({ length: 12 }, (_, i) => ({
    position: i + 1,
    label: `Row ${i + 1}`,
    maxFuses: 10,
  })),
  fuses: [
    { rowPosition: 1, slotNumber: 1, poles: 3, amperage: 63, type: 'MAIN', label: 'Hovedbryter' },
    { rowPosition: 1, slotNumber: 4, poles: 3, amperage: 40, type: 'SPD', label: 'Overspenningsvern' },
    { rowPosition: 2, slotNumber: 11, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Kjøkken stikk' },
    { rowPosition: 2, slotNumber: 12, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Stekeovn' },
    { rowPosition: 2, slotNumber: 13, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Oppvaskmaskin' },
    { rowPosition: 2, slotNumber: 14, poles: 1, amperage: 10, type: 'RCBO', curveType: 'C', label: 'Kjøleskap' },
    { rowPosition: 3, slotNumber: 21, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Bad' },
    { rowPosition: 3, slotNumber: 22, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Vaskemaskin' },
    { rowPosition: 3, slotNumber: 23, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Tørketrommel' },
    { rowPosition: 3, slotNumber: 24, poles: 2, amperage: 16, type: 'RCBO', curveType: 'C', label: 'VVB' },
    { rowPosition: 4, slotNumber: 31, poles: 1, amperage: 10, type: 'RCBO', curveType: 'C', label: 'Varmepumpe' },
    { rowPosition: 4, slotNumber: 32, poles: 1, amperage: 10, type: 'RCBO', curveType: 'C', label: 'Gulvvarme' },
    { rowPosition: 5, slotNumber: 41, poles: 1, amperage: 10, type: 'MCB', curveType: 'B', label: 'Lys 1. etasje' },
    { rowPosition: 6, slotNumber: 51, poles: 1, amperage: 10, type: 'MCB', curveType: 'B', label: 'Lys 2. etasje' },
    { rowPosition: 7, slotNumber: 61, poles: 3, amperage: 32, type: 'RCBO', curveType: 'C', label: 'Elbillader' },
    { rowPosition: 8, slotNumber: 71, poles: 1, amperage: 16, type: 'RCBO', curveType: 'C', label: 'Utelys / garasje' },
  ],
};

export const ALL_TEMPLATES: PanelTemplate[] = [NORWEGIAN_HOUSEHOLD_TEMPLATE, BLANK_TEMPLATE];
