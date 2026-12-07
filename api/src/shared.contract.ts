// Types used by more than one module. Types only: web imports them through contract.ts with `import type`.

export type Money = number; // grosze, integer
export type IsoDate = string; // 'YYYY-MM-DD', Europe/Warsaw
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO: 1 = Monday
export type Status4 = 'yes' | 'partial' | 'no' | 'unknown';

export type DataSource = { kind: 'demo' | 'wikipedia' | 'wikivoyage' | 'official'; url?: string; checkedAt: IsoDate };
export type Photo = {
  src: string;
  width: number;
  height: number;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
};
