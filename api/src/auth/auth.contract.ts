export type User = { id: string; email: string | null; name: string; role: 'user' | 'admin'; guest: boolean };
export type AuthResult = { token: string; user: User };
