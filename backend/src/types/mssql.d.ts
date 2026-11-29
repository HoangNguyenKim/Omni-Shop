declare module 'mssql' {
  export interface IConfig {
    server: string;
    port?: number;
    user?: string;
    password?: string;
    database?: string;
    connectionTimeout?: number;
    options?: {
      encrypt?: boolean;
      trustServerCertificate?: boolean;
    };
  }

  export interface IRequest {
    query(command: string): Promise<{ recordset?: unknown[] }>;
  }

  export class ConnectionPool {
    request(): IRequest;
    close(): Promise<void>;
  }

  const sql: {
    connect(config: IConfig): Promise<ConnectionPool>;
  };

  export default sql;
}
