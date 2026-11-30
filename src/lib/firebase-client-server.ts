// Firestore database disabled: PostgreSQL (Cloud SQL) is the single authoritative database.
export const db = null as any;

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}
