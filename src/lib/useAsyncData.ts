import { useCallback, useEffect, useRef, useState } from 'react';

export interface HasilMuat<T> {
  data: T | null;
  galat: string | null;
  memuat: boolean;
  muatUlang: () => void;
}

/**
 * Pembungkus kecil untuk memuat data asinkron dari repositori.
 * Dipakai semua halaman agar pola "memuat / galat / kosong" konsisten.
 */
export function useAsyncData<T>(
  pengambil: () => Promise<T>,
  deps: readonly unknown[],
): HasilMuat<T> {
  const [data, setData] = useState<T | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [versi, setVersi] = useState(0);
  const hidup = useRef(true);

  useEffect(() => {
    hidup.current = true;
    return () => {
      hidup.current = false;
    };
  }, []);

  useEffect(() => {
    setMemuat(true);
    setGalat(null);
    pengambil()
      .then((hasil) => {
        if (!hidup.current) return;
        setData(hasil);
        setGalat(null);
      })
      .catch((e: unknown) => {
        if (!hidup.current) return;
        setGalat(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!hidup.current) return;
        setMemuat(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versi]);

  const muatUlang = useCallback(() => setVersi((v) => v + 1), []);

  return { data, galat, memuat, muatUlang };
}
