import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { repo } from './db';
import type { SesiPengguna } from './types';

interface NilaiAuth {
  sesi: SesiPengguna | null;
  memuat: boolean;
  masuk: (email: string, kataSandi: string) => Promise<SesiPengguna>;
  keluar: () => Promise<void>;
  segarkan: () => Promise<void>;
}

const KonteksAuth = createContext<NilaiAuth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesi, setSesi] = useState<SesiPengguna | null>(null);
  const [memuat, setMemuat] = useState(true);

  const segarkan = useCallback(async () => {
    const hasil = await repo.getSession();
    setSesi(hasil);
  }, []);

  useEffect(() => {
    let hidup = true;
    repo
      .getSession()
      .then((s) => {
        if (hidup) setSesi(s);
      })
      .catch(() => {
        if (hidup) setSesi(null);
      })
      .finally(() => {
        if (hidup) setMemuat(false);
      });
    return () => {
      hidup = false;
    };
  }, []);

  const masuk = useCallback(async (email: string, kataSandi: string) => {
    const s = await repo.signIn(email, kataSandi);
    setSesi(s);
    return s;
  }, []);

  const keluar = useCallback(async () => {
    await repo.signOut();
    setSesi(null);
  }, []);

  const nilai = useMemo<NilaiAuth>(
    () => ({ sesi, memuat, masuk, keluar, segarkan }),
    [sesi, memuat, masuk, keluar, segarkan],
  );

  return <KonteksAuth.Provider value={nilai}>{children}</KonteksAuth.Provider>;
}

export function useAuth(): NilaiAuth {
  const nilai = useContext(KonteksAuth);
  if (!nilai) throw new Error('useAuth dipakai di luar AuthProvider.');
  return nilai;
}
