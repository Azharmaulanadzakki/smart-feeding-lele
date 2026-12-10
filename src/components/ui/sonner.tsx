import { Toaster as Sonner, type ToasterProps } from 'sonner';

/** Notifikasi ringkas untuk hasil aksi (berhasil / gagal). */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'rounded-lg border border-border bg-card text-foreground shadow-lg text-[13px] font-sans',
          description: 'text-muted-foreground text-[12px]',
          actionButton: 'bg-primary text-primary-foreground',
          cancelButton: 'bg-secondary text-secondary-foreground',
          error: 'text-destructive',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
