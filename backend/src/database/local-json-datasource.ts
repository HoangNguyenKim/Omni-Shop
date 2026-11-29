import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { Admin } from '../admin/entities/admin.entity.js';
import { Category } from '../categories/entities/category.entity.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import { Order } from '../orders/entities/order.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';

type CollectionName =
  | 'categories'
  | 'products'
  | 'orders'
  | 'orderItems'
  | 'admins'
  | 'siteSettings';

type AnyRecord = Record<string, unknown>;

interface StoreSchema {
  counters: Record<CollectionName, number>;
  categories: AnyRecord[];
  products: AnyRecord[];
  orders: AnyRecord[];
  orderItems: AnyRecord[];
  admins: AnyRecord[];
  siteSettings: AnyRecord[];
}

function createEmptyStore(): StoreSchema {
  return {
    counters: {
      categories: 0,
      products: 0,
      orders: 0,
      orderItems: 0,
      admins: 0,
      siteSettings: 0,
    },
    categories: [],
    products: [],
    orders: [],
    orderItems: [],
    admins: [],
    siteSettings: [],
  };
}

function resolveCollectionName(entity: unknown): CollectionName {
  if (entity === Category || (entity as { name?: string })?.name === 'Category') {
    return 'categories';
  }
  if (entity === Product || (entity as { name?: string })?.name === 'Product') {
    return 'products';
  }
  if (entity === Order || (entity as { name?: string })?.name === 'Order') {
    return 'orders';
  }
  if (
    entity === OrderItem ||
    (entity as { name?: string })?.name === 'OrderItem'
  ) {
    return 'orderItems';
  }
  if (entity === Admin || (entity as { name?: string })?.name === 'Admin') {
    return 'admins';
  }
  if (
    entity === SiteSetting ||
    (entity as { name?: string })?.name === 'SiteSetting'
  ) {
    return 'siteSettings';
  }
  throw new Error(
    `LocalJsonDataSource: Không nhận diện được entity "${String((entity as { name?: string })?.name ?? entity)}"`,
  );
}

function hydrateRecord(collection: CollectionName, raw: AnyRecord): AnyRecord {
  const clone: AnyRecord = { ...raw };
  const dateFields: string[] = [];

  if (
    collection === 'products' ||
    collection === 'orders' ||
    collection === 'admins'
  ) {
    dateFields.push('createdAt');
  }
  if (collection === 'admins') {
    dateFields.push('lockedUntil');
  }
  if (collection === 'siteSettings') {
    dateFields.push('updatedAt');
  }

  for (const field of dateFields) {
    const val = clone[field];
    if (typeof val === 'string') {
      clone[field] = new Date(val);
    } else if (val instanceof Date) {
      clone[field] = new Date(val.getTime());
    }
  }
  return clone;
}

function applyDefaults(collection: CollectionName, data: AnyRecord): AnyRecord {
  const out: AnyRecord = { ...data };
  switch (collection) {
    case 'categories':
      if (out.displayOrder === undefined) out.displayOrder = 0;
      break;
    case 'products':
      if (out.ingredients === undefined) out.ingredients = null;
      if (out.cookingGuide === undefined) out.cookingGuide = null;
      if (out.dippingNote === undefined) out.dippingNote = null;
      if (out.storageNote === undefined) out.storageNote = null;
      if (out.badgeText === undefined) out.badgeText = null;
      if (out.isAvailable === undefined) out.isAvailable = true;
      if (out.isFeatured === undefined) out.isFeatured = false;
      break;
    case 'orders':
      if (out.note === undefined) out.note = null;
      if (out.status === undefined) out.status = 'PENDING';
      break;
    case 'admins':
      if (out.failedAttempts === undefined) out.failedAttempts = 0;
      if (out.lockedUntil === undefined) out.lockedUntil = null;
      break;
    default:
      break;
  }
  return out;
}

function matchesCondition(actualVal: unknown, expected: unknown): boolean {
  if (
    expected !== null &&
    typeof expected === 'object' &&
    ('_type' in expected || 'type' in expected)
  ) {
    const op = expected as {
      _type?: string;
      type?: string;
      _value?: unknown;
      value?: unknown;
    };
    const opType = op.type ?? op._type;
    const opValue = op.value ?? op._value;
    if (opType === 'in' && Array.isArray(opValue)) {
      return opValue.includes(actualVal);
    }
  }
  return actualVal === expected;
}

function matchesWhere(
  row: AnyRecord,
  where: AnyRecord | AnyRecord[] | undefined,
): boolean {
  if (!where) return true;
  if (Array.isArray(where)) {
    return where.some((clause) => matchesWhere(row, clause));
  }
  for (const [key, expected] of Object.entries(where)) {
    if (expected === undefined) continue;
    if (!matchesCondition(row[key], expected)) {
      return false;
    }
  }
  return true;
}

function compareValues(a: unknown, b: unknown, dir: 'ASC' | 'DESC'): number {
  const normA = typeof a === 'boolean' ? (a ? 1 : 0) : a instanceof Date ? a.getTime() : a;
  const normB = typeof b === 'boolean' ? (b ? 1 : 0) : b instanceof Date ? b.getTime() : b;

  if (normA === normB) return 0;
  if (normA === null || normA === undefined) return dir === 'ASC' ? -1 : 1;
  if (normB === null || normB === undefined) return dir === 'ASC' ? 1 : -1;

  const cmp = (normA as number | string) < (normB as number | string) ? -1 : 1;
  return dir === 'ASC' ? cmp : -cmp;
}

interface QuerySortRule {
  expr: string;
  dir: 'ASC' | 'DESC';
}

interface QueryFilterRule {
  clause: string;
  params: Record<string, unknown>;
}

class LocalJsonQueryBuilder<T extends AnyRecord> {
  private joins = new Set<string>();
  private filters: QueryFilterRule[] = [];
  private sorts: QuerySortRule[] = [];

  constructor(
    private readonly storeGetter: () => StoreSchema,
    private readonly collection: CollectionName,
    private readonly alias: string,
  ) {}

  leftJoinAndSelect(_property: string, joinAlias: string): this {
    this.joins.add(joinAlias);
    return this;
  }

  setLock(_lockMode: string): this {
    return this;
  }

  where(clause: string, params: Record<string, unknown> = {}): this {
    this.filters = [{ clause, params }];
    return this;
  }

  andWhere(clause: string, params: Record<string, unknown> = {}): this {
    this.filters.push({ clause, params });
    return this;
  }

  orderBy(expr: string, dir: 'ASC' | 'DESC' = 'ASC'): this {
    this.sorts = [{ expr, dir }];
    return this;
  }

  addOrderBy(expr: string, dir: 'ASC' | 'DESC' = 'ASC'): this {
    this.sorts.push({ expr, dir });
    return this;
  }

  private evaluateFilter(row: AnyRecord, rule: QueryFilterRule): boolean {
    const trimmed = rule.clause.trim();

    // Pattern: "<alias>.<field> LIKE :<param>"
    const likeMatch = trimmed.match(/^([a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)\s+LIKE\s+:([a-zA-Z0-9_]+)$/i);
    if (likeMatch) {
      const field = likeMatch[2];
      const paramName = likeMatch[3];
      const rawPattern = String(rule.params[paramName] ?? '');
      const val = String(row[field] ?? '');
      if (rawPattern.endsWith('%') && !rawPattern.slice(0, -1).includes('%')) {
        return val.startsWith(rawPattern.slice(0, -1));
      }
      const regex = new RegExp(
        '^' +
          rawPattern
            .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
            .replace(/%/g, '.*') +
          '$',
      );
      return regex.test(val);
    }

    // Pattern: "<alias>.<field> = :<param>"
    const eqMatch = trimmed.match(/^([a-zA-Z0-9_]+\.)?([a-zA-Z0-9_]+)\s*=\s*:([a-zA-Z0-9_]+)$/);
    if (eqMatch) {
      const field = eqMatch[2];
      const paramName = eqMatch[3];
      return row[field] === rule.params[paramName];
    }

    return true;
  }

  private resolveSortField(row: AnyRecord, expr: string): unknown {
    const parts = expr.split('.');
    if (parts.length === 2) {
      const [prefix, prop] = parts;
      if (prefix === this.alias) {
        return row[prop];
      }
      const nested = row[prefix] as AnyRecord | undefined;
      return nested?.[prop];
    }
    return row[expr];
  }

  private execute(): T[] {
    const store = this.storeGetter();
    let rows = store[this.collection].map((r) =>
      hydrateRecord(this.collection, r),
    );

    if (this.collection === 'products' && this.joins.has('category')) {
      rows = rows.map((p) => {
        const cat = store.categories.find((c) => c.id === p.categoryId);
        return {
          ...p,
          category: cat ? hydrateRecord('categories', cat) : undefined,
        };
      });
    }

    for (const rule of this.filters) {
      rows = rows.filter((row) => this.evaluateFilter(row, rule));
    }

    if (this.sorts.length > 0) {
      rows.sort((a, b) => {
        for (const sort of this.sorts) {
          const cmp = compareValues(
            this.resolveSortField(a, sort.expr),
            this.resolveSortField(b, sort.expr),
            sort.dir,
          );
          if (cmp !== 0) return cmp;
        }
        return 0;
      });
    }

    return rows as T[];
  }

  async getMany(): Promise<T[]> {
    return this.execute();
  }

  async getOne(): Promise<T | null> {
    const list = this.execute();
    return list[0] ?? null;
  }
}

export class LocalJsonRepository<T extends AnyRecord = AnyRecord> {
  constructor(
    private readonly ds: LocalJsonDataSource,
    private readonly collection: CollectionName,
  ) {}

  private attachRelations(
    row: AnyRecord,
    relations?: Record<string, boolean>,
  ): AnyRecord {
    if (!relations) return row;
    const store = this.ds.getStoreSnapshot();
    const out: AnyRecord = { ...row };

    if (this.collection === 'products' && relations.category) {
      const cat = store.categories.find((c) => c.id === row.categoryId);
      out.category = cat ? hydrateRecord('categories', cat) : undefined;
    }

    if (this.collection === 'orders' && relations.items) {
      out.items = store.orderItems
        .filter((item) => item.orderId === row.id)
        .map((item) => hydrateRecord('orderItems', item));
    }

    if (this.collection === 'categories' && relations.products) {
      out.products = store.products
        .filter((p) => p.categoryId === row.id)
        .map((p) => hydrateRecord('products', p));
    }

    return out;
  }

  create(data?: Partial<T>): T {
    return hydrateRecord(
      this.collection,
      applyDefaults(this.collection, (data ?? {}) as AnyRecord),
    ) as T;
  }

  async count(options?: { where?: AnyRecord | AnyRecord[] }): Promise<number> {
    const store = this.ds.getStoreSnapshot();
    if (!options?.where) {
      return store[this.collection].length;
    }
    return store[this.collection].filter((r) => matchesWhere(r, options.where))
      .length;
  }

  async find(options?: {
    where?: AnyRecord | AnyRecord[];
    order?: Record<string, 'ASC' | 'DESC'>;
    relations?: Record<string, boolean>;
  }): Promise<T[]> {
    const store = this.ds.getStoreSnapshot();
    let rows = store[this.collection]
      .filter((r) => matchesWhere(r, options?.where))
      .map((r) =>
        this.attachRelations(
          hydrateRecord(this.collection, r),
          options?.relations,
        ),
      );

    if (options?.order) {
      const entries = Object.entries(options.order);
      rows.sort((a, b) => {
        for (const [field, dir] of entries) {
          const cmp = compareValues(a[field], b[field], dir);
          if (cmp !== 0) return cmp;
        }
        return 0;
      });
    }

    return rows as T[];
  }

  async findOne(options: {
    where?: AnyRecord | AnyRecord[];
    relations?: Record<string, boolean>;
    order?: Record<string, 'ASC' | 'DESC'>;
  }): Promise<T | null> {
    const list = await this.find(options);
    return list[0] ?? null;
  }

  async save(entityOrEntities: T | T[]): Promise<T | T[]> {
    if (Array.isArray(entityOrEntities)) {
      const savedList: T[] = [];
      for (const item of entityOrEntities) {
        savedList.push(await this.ds.upsertSingle(this.collection, item));
      }
      await this.ds.flushToDisk();
      return savedList;
    }
    const saved = await this.ds.upsertSingle(this.collection, entityOrEntities);
    await this.ds.flushToDisk();
    return saved;
  }

  async remove(entity: T): Promise<T> {
    await this.ds.removeById(this.collection, entity.id as number);
    await this.ds.flushToDisk();
    return entity;
  }

  createQueryBuilder(alias: string = this.collection): LocalJsonQueryBuilder<T> {
    return new LocalJsonQueryBuilder<T>(
      () => this.ds.getStoreSnapshot(),
      this.collection,
      alias,
    );
  }
}

export class LocalJsonEntityManager {
  constructor(private readonly ds: LocalJsonDataSource) {}

  getRepository<T extends AnyRecord>(entity: unknown): LocalJsonRepository<T> {
    return this.ds.getRepository<T>(entity);
  }

  find<T extends AnyRecord>(
    entity: unknown,
    options?: {
      where?: AnyRecord | AnyRecord[];
      order?: Record<string, 'ASC' | 'DESC'>;
      relations?: Record<string, boolean>;
    },
  ): Promise<T[]> {
    return this.getRepository<T>(entity).find(options);
  }

  findOne<T extends AnyRecord>(
    entity: unknown,
    options: {
      where?: AnyRecord | AnyRecord[];
      relations?: Record<string, boolean>;
    },
  ): Promise<T | null> {
    return this.getRepository<T>(entity).findOne(options);
  }

  create<T extends AnyRecord>(entity: unknown, data?: Partial<T>): T {
    return this.getRepository<T>(entity).create(data);
  }

  save<T extends AnyRecord>(
    entity: unknown,
    payload: T | T[],
  ): Promise<T | T[]> {
    return this.getRepository<T>(entity).save(payload);
  }

  createQueryBuilder<T extends AnyRecord>(
    entity: unknown,
    alias: string,
  ): LocalJsonQueryBuilder<T> {
    return this.getRepository<T>(entity).createQueryBuilder(alias);
  }
}

export class LocalJsonDataSource {
  public isInitialized = false;
  public readonly options = { type: 'mssql' as const };
  public readonly entityMetadatas: unknown[] = [];
  public readonly manager: LocalJsonEntityManager;

  private store: StoreSchema = createEmptyStore();
  private repositories = new Map<CollectionName, LocalJsonRepository>();
  private txQueue: Promise<unknown> = Promise.resolve();

  constructor(private readonly filePath: string) {
    this.manager = new LocalJsonEntityManager(this);
  }

  async initialize(): Promise<this> {
    if (this.isInitialized) return this;
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      const raw = await readFile(this.filePath, 'utf8');
      const parsed = JSON.parse(raw) as Partial<StoreSchema>;
      const defaults = createEmptyStore();
      this.store = {
        counters: { ...defaults.counters, ...parsed.counters },
        categories: Array.isArray(parsed.categories) ? parsed.categories : [],
        products: Array.isArray(parsed.products) ? parsed.products : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        orderItems: Array.isArray(parsed.orderItems) ? parsed.orderItems : [],
        admins: Array.isArray(parsed.admins) ? parsed.admins : [],
        siteSettings: Array.isArray(parsed.siteSettings)
          ? parsed.siteSettings
          : [],
      };
    } catch {
      this.store = createEmptyStore();
      await this.flushToDisk();
    }
    this.isInitialized = true;
    return this;
  }

  getStoreSnapshot(): StoreSchema {
    return this.store;
  }

  getRepository<T extends AnyRecord = AnyRecord>(
    entity: unknown,
  ): LocalJsonRepository<T> {
    const collection = resolveCollectionName(entity);
    let repo = this.repositories.get(collection);
    if (!repo) {
      repo = new LocalJsonRepository(this, collection);
      this.repositories.set(collection, repo);
    }
    return repo as LocalJsonRepository<T>;
  }

  async upsertSingle<T extends AnyRecord>(
    collection: CollectionName,
    input: T,
  ): Promise<T> {
    const now = new Date();
    const record = applyDefaults(collection, { ...input });
    delete record.category;
    delete record.items;
    delete record.products;

    const rows = this.store[collection];
    const existingIdx =
      typeof record.id === 'number'
        ? rows.findIndex((r) => r.id === record.id)
        : -1;

    if (existingIdx >= 0) {
      if (collection === 'siteSettings') {
        record.updatedAt = now;
      }
      rows[existingIdx] = { ...rows[existingIdx], ...record };
      return hydrateRecord(collection, rows[existingIdx]) as T;
    }

    const maxExisting = rows.reduce(
      (max, r) => (typeof r.id === 'number' && r.id > max ? r.id : max),
      this.store.counters[collection] ?? 0,
    );
    const nextId = maxExisting + 1;
    this.store.counters[collection] = nextId;
    record.id = nextId;

    if (
      (collection === 'products' ||
        collection === 'orders' ||
        collection === 'admins') &&
      !record.createdAt
    ) {
      record.createdAt = now;
    }
    if (collection === 'siteSettings') {
      record.updatedAt = now;
    }

    rows.push(record);
    return hydrateRecord(collection, record) as T;
  }

  async removeById(collection: CollectionName, id: number): Promise<void> {
    this.store[collection] = this.store[collection].filter((r) => r.id !== id);
  }

  async flushToDisk(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    const tempPath = `${this.filePath}.tmp`;
    await writeFile(tempPath, JSON.stringify(this.store, null, 2), 'utf8');
    await rename(tempPath, this.filePath);
  }

  async transaction<R>(
    runInTransaction: (manager: LocalJsonEntityManager) => Promise<R>,
  ): Promise<R> {
    const run = async (): Promise<R> => {
      const backup = JSON.stringify(this.store);
      try {
        return await runInTransaction(this.manager);
      } catch (err) {
        this.store = JSON.parse(backup) as StoreSchema;
        await this.flushToDisk();
        throw err;
      }
    };

    const next = this.txQueue.then(run, run);
    this.txQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async query(_sql: string): Promise<Array<Record<string, number>>> {
    return [{ ok: 1 }];
  }

  async destroy(): Promise<void> {
    this.isInitialized = false;
  }
}
