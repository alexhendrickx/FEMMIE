/**
 * In-memory stand-in for the Supabase project, for tests only (never imported by the app).
 * It models what the backup relies on: Auth (sign-up, password sign-in, updateUser,
 * sessions and events), RLS on `logs` and `key_material`, a response cap on selects,
 * keyset filters, server-assigned `updated_at`, unique violations and size checks.
 *
 * Use it as `jest.mock('../supabase', () => ({ supabase: require('../../testing/fakeBackend').fakeSupabase }))`
 * and import `server` from the same module to arrange and inspect.
 */

export interface FakeUser {
  id: string;
  email: string;
  secret: string;
}

export interface Failure {
  status: number;
  code?: string;
  message?: string;
}

interface Row extends Record<string, unknown> {
  user_id: string;
}

type Op = 'select' | 'insert' | 'update' | 'delete' | 'upsert';
type AuthListener = (event: string, session: unknown) => void;

interface Rule {
  table: string;
  op: Op;
  /** Matching calls to let through before this rule fires. */
  skip: number;
  failure: Failure | 'network';
  /** Keep firing instead of once. */
  sticky: boolean;
}

interface Pause {
  table: string;
  op: Op;
  gate: Promise<void>;
  reached: () => void;
}

export interface FakeServer {
  users: Map<string, FakeUser>;
  session: { userId: string; email: string } | null;
  tables: Record<'logs' | 'key_material', Map<string, Row>>;
  maxRows: number;
  /** Recorded `supabase.auth.*` calls. */
  authCalls: { fn: string; args: unknown[] }[];
  /** Recorded table operations, in order. */
  ops: { table: string; op: Op; limit?: number; rows?: Row[]; filters?: string[] }[];
  rules: Rule[];
  pauses: Pause[];
  /** Called after every table operation, e.g. to change state between two chunks. */
  onOp: ((table: string, op: Op) => void) | null;
  listeners: Set<AuthListener>;
  tick: number;
  reset(): void;
  failNext(table: string, op: Op, failure: Failure | 'network', options?: { skip?: number; sticky?: boolean }): void;
  clearFailures(): void;
  /**
   * Holds the next matching table operation before it runs. `reached` resolves once that
   * operation is waiting; `release` lets it continue.
   */
  pauseNext(table: string, op: Op): { reached: Promise<void>; release: () => void };
  emit(event: string): void;
  upserts(): Row[][];
  logRows(userId?: string): Row[];
}

const BASE_TIME = Date.UTC(2026, 10, 1);

export const server: FakeServer = {
  users: new Map(),
  session: null,
  tables: { logs: new Map(), key_material: new Map() },
  maxRows: 1000,
  authCalls: [],
  ops: [],
  rules: [],
  pauses: [],
  onOp: null,
  listeners: new Set(),
  tick: 0,
  reset() {
    this.users.clear();
    this.session = null;
    this.tables.logs.clear();
    this.tables.key_material.clear();
    this.maxRows = 1000;
    this.authCalls.length = 0;
    this.ops.length = 0;
    this.rules.length = 0;
    this.pauses.length = 0;
    this.onOp = null;
    this.listeners.clear();
    this.tick = 0;
  },
  failNext(table, op, failure, options) {
    this.rules.push({ table, op, skip: options?.skip ?? 0, failure, sticky: options?.sticky ?? false });
  },
  clearFailures() {
    this.rules.length = 0;
  },
  pauseNext(table, op) {
    let release!: () => void;
    let reachedNow!: () => void;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const reached = new Promise<void>((resolve) => (reachedNow = resolve));
    this.pauses.push({ table, op, gate, reached: reachedNow });
    return { reached, release };
  },
  emit(event) {
    for (const l of this.listeners) l(event, this.session);
  },
  upserts() {
    return this.ops.filter((o) => o.op === 'upsert').map((o) => o.rows ?? []);
  },
  logRows(userId) {
    return [...this.tables.logs.values()].filter((r) => !userId || r.user_id === userId);
  },
};

// ─── Auth ────────────────────────────────────────────────────────────────────

interface AuthError {
  name: string;
  message: string;
  status: number;
  code: string;
}

const authError = (status: number, code: string, message: string): AuthError => ({
  name: 'AuthApiError',
  message,
  status,
  code,
});

function sessionFor(user: FakeUser) {
  return {
    user: { id: user.id, email: user.email },
    access_token: `access-${user.id}`,
    refresh_token: `refresh-${user.id}`,
  };
}

function setSession(user: FakeUser | null, event: string) {
  server.session = user ? { userId: user.id, email: user.email } : null;
  server.emit(event);
}

let nextUser = 0;

const auth = {
  async signUp(args: { email: string; password: string }) {
    server.authCalls.push({ fn: 'signUp', args: [args] });
    if (server.users.has(args.email)) {
      return { data: { session: null }, error: authError(422, 'user_already_exists', 'User already registered') };
    }
    const user = { id: `user-${++nextUser}`, email: args.email, secret: args.password };
    server.users.set(args.email, user);
    setSession(user, 'SIGNED_IN');
    return { data: { session: sessionFor(user) }, error: null };
  },
  async signInWithPassword(args: { email: string; password: string }) {
    server.authCalls.push({ fn: 'signInWithPassword', args: [args] });
    const user = server.users.get(args.email);
    if (!user || user.secret !== args.password) {
      return {
        data: { session: null },
        error: authError(400, 'invalid_credentials', 'Invalid login credentials'),
      };
    }
    setSession(user, 'SIGNED_IN');
    return { data: { session: sessionFor(user) }, error: null };
  },
  async updateUser(args: { password: string }) {
    server.authCalls.push({ fn: 'updateUser', args: [args] });
    const user = [...server.users.values()].find((u) => u.id === server.session?.userId);
    if (!user) return { data: null, error: authError(401, 'session_not_found', 'No session') };
    user.secret = args.password;
    return { data: { user }, error: null };
  },
  async signOut(options?: unknown) {
    server.authCalls.push({ fn: 'signOut', args: [options] });
    setSession(null, 'SIGNED_OUT');
    return { error: null };
  },
  async getSession() {
    server.authCalls.push({ fn: 'getSession', args: [] });
    const user = [...server.users.values()].find((u) => u.id === server.session?.userId);
    return { data: { session: user ? sessionFor(user) : null }, error: null };
  },
  onAuthStateChange(listener: AuthListener) {
    server.listeners.add(listener);
    return { data: { subscription: { unsubscribe: () => server.listeners.delete(listener) } } };
  },
};

// ─── Tables ──────────────────────────────────────────────────────────────────

const KEY_COLUMNS: Record<string, string[]> = {
  logs: ['user_id', 'id'],
  key_material: ['user_id'],
};

function rowKey(table: string, row: Row): string {
  return KEY_COLUMNS[table].map((c) => String(row[c])).join('|');
}

type Result = { data: unknown; error: { message: string; code?: string } | null; status: number };

class Query implements PromiseLike<Result> {
  private op: Op = 'select';
  private eqs: [string, unknown][] = [];
  private gts: [string, string][] = [];
  private gtes: [string, string][] = [];
  private orderBy: string | null = null;
  private max: number | null = null;
  private body: Row[] = [];
  private single = false;

  constructor(private readonly table: 'logs' | 'key_material') {}

  select(_columns?: string) {
    return this;
  }
  insert(row: Row) {
    this.op = 'insert';
    this.body = [row];
    return this;
  }
  update(values: Record<string, unknown>) {
    this.op = 'update';
    this.body = [values as Row];
    return this;
  }
  upsert(rows: Row[], _options?: unknown) {
    this.op = 'upsert';
    this.body = rows;
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  eq(column: string, value: unknown) {
    this.eqs.push([column, value]);
    return this;
  }
  gt(column: string, value: string) {
    this.gts.push([column, value]);
    return this;
  }
  gte(column: string, value: string) {
    this.gtes.push([column, value]);
    return this;
  }
  order(column: string, _options?: unknown) {
    this.orderBy = column;
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  maybeSingle() {
    this.single = true;
    return this;
  }

  then<R1 = Result, R2 = never>(
    onfulfilled?: ((value: Result) => R1 | PromiseLike<R1>) | null,
    onrejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null,
  ): Promise<R1 | R2> {
    const index = server.pauses.findIndex((p) => p.table === this.table && p.op === this.op);
    const [pause] = index >= 0 ? server.pauses.splice(index, 1) : [];
    const start = pause ? (pause.reached(), pause.gate) : Promise.resolve();
    return start
      .then(() => this.execute())
      .then(onfulfilled, onrejected);
  }

  private fail(failure: Failure): Result {
    return { data: null, error: { message: failure.message ?? 'failed', code: failure.code }, status: failure.status };
  }

  private execute(): Result {
    const filters = [
      ...this.eqs.map(([c, v]) => `eq:${c}:${String(v)}`),
      ...this.gts.map(([c, v]) => `gt:${c}:${v}`),
      ...this.gtes.map(([c, v]) => `gte:${c}:${v}`),
    ];
    server.ops.push({
      table: this.table,
      op: this.op,
      limit: this.max ?? undefined,
      rows: this.op === 'upsert' || this.op === 'insert' ? this.body : undefined,
      filters,
    });

    const rule = server.rules.find((r) => r.table === this.table && r.op === this.op);
    if (rule) {
      if (rule.skip > 0) rule.skip -= 1;
      else {
        if (!rule.sticky) server.rules.splice(server.rules.indexOf(rule), 1);
        if (rule.failure === 'network') throw new TypeError('Network request failed');
        return this.fail(rule.failure);
      }
    }

    const userId = server.session?.userId;
    if (!userId) return this.fail({ status: 401, code: 'PGRST301', message: 'JWT required' });
    const result = this.run(userId);
    server.onOp?.(this.table, this.op);
    return result;
  }

  private mine(userId: string): Row[] {
    const rows = [...server.tables[this.table].values()].filter((r) => r.user_id === userId);
    return rows.filter(
      (r) =>
        this.eqs.every(([c, v]) => r[c] === v) &&
        this.gts.every(([c, v]) => String(r[c]) > v) &&
        this.gtes.every(([c, v]) => Date.parse(String(r[c])) >= Date.parse(v)),
    );
  }

  private run(userId: string): Result {
    const table = server.tables[this.table];
    if (this.op === 'select') {
      let rows = this.mine(userId);
      if (this.orderBy) {
        const col = this.orderBy;
        rows = rows.sort((a, b) => (String(a[col]) < String(b[col]) ? -1 : 1));
      }
      rows = rows.slice(0, Math.min(this.max ?? server.maxRows, server.maxRows));
      return { data: this.single ? (rows[0] ?? null) : rows, error: null, status: 200 };
    }
    if (this.op === 'delete') {
      for (const row of this.mine(userId)) table.delete(rowKey(this.table, row));
      return { data: null, error: null, status: 204 };
    }
    if (this.op === 'update') {
      for (const row of this.mine(userId)) Object.assign(row, this.body[0], { updated_at: stamp() });
      return { data: null, error: null, status: 204 };
    }
    return this.write(userId);
  }

  private write(userId: string): Result {
    const table = server.tables[this.table];
    for (const input of this.body) {
      if (input.user_id !== userId) {
        return this.fail({ status: 403, code: '42501', message: 'row violates row-level security policy' });
      }
      if (this.table === 'logs') {
        if (String(input.id).length > 64 || String(input.payload).length > 16384) {
          return this.fail({ status: 400, code: '23514', message: 'violates check constraint' });
        }
      }
      if (this.op === 'insert' && table.has(rowKey(this.table, input))) {
        return this.fail({ status: 409, code: '23505', message: 'duplicate key value' });
      }
      if (this.table === 'key_material' && (input.salt === undefined || input.kdf_params === undefined)) {
        return this.fail({ status: 400, code: '23502', message: 'null value in column violates not-null' });
      }
    }
    for (const input of this.body) {
      table.set(rowKey(this.table, input), { ...input, updated_at: stamp() });
    }
    return { data: null, error: null, status: 201 };
  }
}

function stamp(): string {
  server.tick += 1;
  return new Date(BASE_TIME + server.tick * 1000).toISOString();
}

export const fakeSupabase = {
  auth,
  from: (table: string) => new Query(table as 'logs' | 'key_material'),
};
