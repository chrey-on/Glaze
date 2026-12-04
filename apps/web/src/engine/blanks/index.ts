import type { BlankId } from '@glaze/shared';
import { createTumblerStarter, type LoadedModelBundle } from '../tumblerStarter.js';
import { createCanBlank, createCoffeeCupBlank, createSerumBlank } from './cylindricalBlanks.js';
import { createMailerBoxBlank, createPouchBlank } from './packagingBlanks.js';

export function createBlankModel(blankId: BlankId): LoadedModelBundle {
  switch (blankId) {
    case 'tumbler':
      return createTumblerStarter();
    case 'can':
      return createCanBlank();
    case 'coffee_cup':
      return createCoffeeCupBlank();
    case 'serum':
      return createSerumBlank();
    case 'mailer_box':
      return createMailerBoxBlank();
    case 'pouch':
      return createPouchBlank();
  }
}
