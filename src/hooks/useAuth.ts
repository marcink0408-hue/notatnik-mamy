export function useAuth() {
  return { user: null, loading: false, login: async () => {}, logout: async () => {}, isAuthenticated: true };
}