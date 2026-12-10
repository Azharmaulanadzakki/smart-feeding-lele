import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  children: ReactNode;
}

interface State {
  galat: Error | null;
}

/**
 * Jaring pengaman antarmuka.
 *
 * Tanpa ini, satu kesalahan saat render membuat seluruh aplikasi menjadi halaman
 * putih kosong. Dengan ini, pengguna melihat pesan yang menjelaskan keadaan dan
 * bisa kembali ke halaman masuk tanpa menghapus data apa pun.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { galat: null };

  static getDerivedStateFromError(galat: Error): State {
    return { galat };
  }

  componentDidCatch(galat: Error, info: ErrorInfo) {
    // Catat untuk debugging; jangan tampilkan detail teknis kepada pengguna awam.
    console.error('Galat antarmuka:', galat, info.componentStack);
  }

  private muatUlang() {
    this.setState({ galat: null });
    window.location.reload();
  }

  private keBeranda() {
    this.setState({ galat: null });
    window.location.assign('/');
  }

  render() {
    if (!this.state.galat) return this.props.children;

    return (
      <div className="flex min-h-dvh items-center justify-center bg-background px-5">
        <div className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-xs">
          <div className="flex size-10 items-center justify-center rounded-lg bg-[var(--warn-soft)] text-[var(--warn)]">
            <AlertTriangle className="size-5" />
          </div>
          <h1 className="mt-4 text-[18px] font-semibold">Halaman tidak dapat ditampilkan</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            Terjadi kesalahan saat menampilkan data. Data yang sudah tersimpan tidak ikut terhapus.
            Muat ulang halaman untuk mencoba lagi.
          </p>
          <p className="mt-3 rounded-md border border-border bg-muted px-3 py-2 text-[11.5px] break-words text-muted-foreground">
            {this.state.galat.message || 'Kesalahan tidak dikenal.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button onClick={() => this.muatUlang()}>
              <RotateCcw className="size-4" />
              Muat ulang
            </Button>
            <Button variant="outline" onClick={() => this.keBeranda()}>
              Ke beranda
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
