// Creates .dev.vars from the template on first run so `yarn dev` works out of the box.
import { copyFileSync, existsSync } from 'node:fs';

if (!existsSync('.dev.vars')) {
  copyFileSync('.dev.vars.example', '.dev.vars');
  console.log(
    'Created .dev.vars from .dev.vars.example (fixture mode until OPENAI_API_KEY is set).',
  );
}
