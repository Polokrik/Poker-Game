// Le cours, le quiz et les légendes, dans la langue choisie. Un test vérifie que les deux versions vont de pair.
import { LANG } from '../lang.js';
import * as en from './content.en.js';
import * as fr from './content.fr.js';

export const { CHAPTERS, QUESTIONS, LEGENDS, EXPERTS } = LANG === 'fr' ? fr : en;
