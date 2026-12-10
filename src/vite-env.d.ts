/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  /** Kunci publik (publishable) — aman dikirim ke peramban. */
  readonly VITE_SUPABASE_PUBLISHABLE_KEY?: string;
  /** Nama lama; masih didukung sebagai cadangan. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
