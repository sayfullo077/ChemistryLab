import raw from '../data/elements.json';
import i18n from '../data/elements.i18n.json';
import type { ElementDef } from '../domain/periodic/types';
import { validateElements } from '../domain/periodic/validation';

/** Davriy jadval ma'lumotlari — faqat jadval ochilganda yuklanadi (alohida chunk). */
export const ELEMENTS = raw as readonly ElementDef[];
export const ELEMENT_I18N = i18n as Readonly<Record<'ru' | 'en', Readonly<Record<string, { about: string; uses: string }>>>>;

const issues = validateElements(raw, i18n);
if (issues.length && import.meta.env.DEV) console.warn('Davriy jadval ma’lumotlarida xato:', issues);
