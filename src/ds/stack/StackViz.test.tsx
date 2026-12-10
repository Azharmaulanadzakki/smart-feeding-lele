import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StackViz } from './StackViz';

describe('StackViz', () => {
  it('menampilkan label puncak dan jumlah slot terpakai', () => {
    render(<StackViz items={['Kolam A1 · 06:00 · 250 g', 'Kolam A2 · 06:00 · 220 g']} maxSize={6} />);

    expect(screen.getByText('PUNCAK')).toBeInTheDocument();
    expect(screen.getByText('Kolam A1 · 06:00 · 250 g')).toBeInTheDocument();
    expect(screen.getByText(/2\/6 slot terpakai/)).toBeInTheDocument();
  });

  it('memberi nama aksesibel yang menyebut ukuran dan batas', () => {
    render(<StackViz items={['satu']} maxSize={4} />);
    expect(screen.getByRole('img', { name: /Stack berisi 1 dari maksimum 4 elemen/i })).toBeInTheDocument();
  });

  it('menandai slot kosong ketika stack belum penuh', () => {
    render(<StackViz items={['satu']} maxSize={3} />);
    expect(screen.getAllByText('kosong').length).toBeGreaterThan(0);
  });

  it('memotong label yang terlalu panjang', () => {
    const panjang = 'Konfigurasi yang sangat panjang sekali melebihi batas tampilan sel';
    render(<StackViz items={[panjang]} maxSize={4} />);
    expect(screen.getByText(/Konfigurasi yang sangat panjang/)).toBeInTheDocument();
  });
});
