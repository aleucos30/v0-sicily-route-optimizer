import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const TOKEN_KEY = "speedymap_token";

type User = {
  user_id: string;
  email: string;
  name: string;
  picture?: string | null;
  vehicle_size: "small" | "medium" | "large";
  ztl_pass: boolean;
};

type AuthCtx = {
  user: User | null;
  token: string | null;
  loading: boolean;
  setSession: (token: string, user: User) => Promise<void>;
  refresh: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<User, "vehicle_size" | "ztl_pass">>) => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

async function storeToken(token: string | null) {
  if (Platform.OS === "web") {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } else {
    if (token) await SecureStore.setItemAsync(TOKEN_KEY, token);
    else await SecureStore.deleteItemAsync(TOKEN_KEY);
  }
}

async function readToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return localStorage.getItem(TOKEN_KEY);
  }
  return await SecureStore.getItemAsync(TOKEN_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMe = useCallback(async (t: string): Promise<User | null> => {
    try {
      const r = await fetch(`${BACKEND_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (r.ok) return (await r.json()) as User;
    } catch {}
    return null;
  }, []);

  const refresh = useCallback(async () => {
    if (!token) return;
    const u = await fetchMe(token);
    if (u) setUser(u);
  }, [token, fetchMe]);

  useEffect(() => {
    (async () => {
      const t = await readToken();
      if (t) {
        const u = await fetchMe(t);
        if (u) {
          setToken(t);
          setUser(u);
        } else {
          await storeToken(null);
        }
      }
      setLoading(false);
    })();
  }, [fetchMe]);

  const setSession = useCallback(async (t: string, u: User) => {
    await storeToken(t);
    setToken(t);
    setUser(u);
  }, []);

  const logout = useCallback(async () => {
    if (token) {
      try {
        await fetch(`${BACKEND_URL}/api/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {}
    }
    await storeToken(null);
    setToken(null);
    setUser(null);
  }, [token]);

  const updateProfile = useCallback(
    async (patch: Partial<Pick<User, "vehicle_size" | "ztl_pass">>) => {
      if (!token) return;
      const r = await fetch(`${BACKEND_URL}/api/profile`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(patch),
      });
      if (r.ok) setUser(await r.json());
    },
    [token]
  );

  return (
    <Ctx.Provider value={{ user, token, loading, setSession, refresh, logout, updateProfile }}>
      {children}
    </Ctx.Provider>
  );
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
}
