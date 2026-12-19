export interface UserData {
  id: string;
  email?: string;
  user_metadata?: {
    timezone?: string;
  };
}