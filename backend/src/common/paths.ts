import { fileURLToPath } from 'node:url';

export const UPLOADS_DIR = fileURLToPath(
  new URL('../../uploads', import.meta.url),
);

export const LOCAL_STORE_PATH = fileURLToPath(
  new URL('../../data/local-store.json', import.meta.url),
);

export const SQLITE_DB_PATH = fileURLToPath(
  new URL('../../data/omnishop.sqlite', import.meta.url),
);
