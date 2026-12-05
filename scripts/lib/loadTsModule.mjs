import { createRequire } from 'module';

const require = createRequire(import.meta.url);
export const { loadTsModule } = require('./loadTsModule.cjs');
