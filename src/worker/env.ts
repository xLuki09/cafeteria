export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  JWT_SECRET: string;
}

export type Role = 'teacher' | 'worker';

export interface SessionUser {
  id: string;
  role: Role;
  name: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: SessionUser };
};
