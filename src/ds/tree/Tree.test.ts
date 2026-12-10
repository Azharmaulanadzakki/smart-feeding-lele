import { describe, expect, it } from 'vitest';
import { buatNode, FarmTree, TreeError } from './Tree';

/**
 * Pohon uji:
 * FARM
 * ├── AREA-U
 * │   ├── POND-1
 * │   └── POND-2
 * └── AREA-S
 *     └── POND-4
 *         └── FEED-4
 */
function pohonUji(): FarmTree {
  const t = new FarmTree(buatNode('FARM-1', 'farm', 'Tambak Sumber Rejeki'));
  t.insert('FARM-1', buatNode('AREA-U', 'area', 'Area Utara'));
  t.insert('AREA-U', buatNode('POND-1', 'pond', 'Kolam A1', 250));
  t.insert('AREA-U', buatNode('POND-2', 'pond', 'Kolam A2', 220));
  t.insert('FARM-1', buatNode('AREA-S', 'area', 'Area Selatan'));
  t.insert('AREA-S', buatNode('POND-4', 'pond', 'Kolam B1', 280));
  t.insert('POND-4', buatNode('FEED-4', 'feeder', 'Feeder B1'));
  return t;
}

describe('FarmTree — insert', () => {
  it('menambah anak pada induk yang benar', () => {
    const t = pohonUji();
    const area = t.search('AREA-U');
    expect(area?.children.map((c) => c.id)).toEqual(['POND-1', 'POND-2']);
    // FARM + 2 area + 3 kolam + 1 feeder = 7 simpul
    expect(t.size()).toBe(7);
  });

  it('menolak id ganda', () => {
    const t = pohonUji();
    expect(() => t.insert('FARM-1', buatNode('POND-1', 'pond', 'Duplikat'))).toThrow(TreeError);
  });

  it('menolak induk yang tidak ada', () => {
    const t = pohonUji();
    expect(() => t.insert('AREA-X', buatNode('P-9', 'pond', 'Kolam X'))).toThrow(/tidak ditemukan/);
  });

  it('pohon tanpa akar menolak insert', () => {
    const t = new FarmTree();
    expect(() => t.insert('X', buatNode('Y', 'area', 'Y'))).toThrow(TreeError);
  });
});

describe('FarmTree — delete', () => {
  it('menghapus simpul beserta seluruh turunannya', () => {
    const t = pohonUji();
    const berhasil = t.delete('AREA-U');
    expect(berhasil).toBe(true);
    expect(t.search('AREA-U')).toBeNull();
    expect(t.search('POND-1')).toBeNull();
    expect(t.search('POND-2')).toBeNull();
    // Sisa: FARM-1, AREA-S, POND-4, FEED-4
    expect(t.size()).toBe(4);
  });

  it('menghapus kolam yang memiliki feeder ikut membuang feeder', () => {
    const t = pohonUji();
    t.delete('POND-4');
    expect(t.search('FEED-4')).toBeNull();
    expect(t.search('AREA-S')?.children).toHaveLength(0);
  });

  it('mengembalikan false untuk id yang tidak ada', () => {
    const t = pohonUji();
    expect(t.delete('POND-99')).toBe(false);
  });

  it('menolak menghapus akar', () => {
    const t = pohonUji();
    expect(() => t.delete('FARM-1')).toThrow(TreeError);
  });

  it('findParent mengembalikan induk langsung', () => {
    const t = pohonUji();
    expect(t.findParent('POND-1')?.id).toBe('AREA-U');
    expect(t.findParent('FARM-1')).toBeNull();
  });
});

describe('FarmTree — traversal', () => {
  it('preorder: akar lebih dulu', () => {
    const t = pohonUji();
    expect(t.preorder().map((n) => n.id)).toEqual([
      'FARM-1',
      'AREA-U',
      'POND-1',
      'POND-2',
      'AREA-S',
      'POND-4',
      'FEED-4',
    ]);
  });

  it('postorder: akar terakhir', () => {
    const t = pohonUji();
    expect(t.postorder().map((n) => n.id)).toEqual([
      'POND-1',
      'POND-2',
      'AREA-U',
      'FEED-4',
      'POND-4',
      'AREA-S',
      'FARM-1',
    ]);
  });

  it('level-order: per tingkat', () => {
    const t = pohonUji();
    expect(t.levelOrder().map((n) => n.id)).toEqual([
      'FARM-1',
      'AREA-U',
      'AREA-S',
      'POND-1',
      'POND-2',
      'POND-4',
      'FEED-4',
    ]);
  });

  it('menghitung kedalaman dan meratakan pohon', () => {
    const t = pohonUji();
    expect(t.depth()).toBe(4);
    const datar = t.toFlat();
    expect(datar[0]).toMatchObject({ depth: 1, parentId: null });
    expect(datar.find((d) => d.node.id === 'FEED-4')).toMatchObject({ depth: 4, parentId: 'POND-4' });
  });

  it('pohon kosong memberi hasil kosong', () => {
    const t = new FarmTree();
    expect(t.preorder()).toEqual([]);
    expect(t.levelOrder()).toEqual([]);
    expect(t.depth()).toBe(0);
    expect(t.size()).toBe(0);
  });
});

describe('FarmTree — skenario Tabel 4', () => {
  it('tambah area dan kolam lalu hapus satu area: turunannya ikut terhapus', () => {
    const t = new FarmTree(buatNode('FARM-1', 'farm', 'Tambak'));
    t.insert('FARM-1', buatNode('AREA-U', 'area', 'Area Utara'));
    t.insert('AREA-U', buatNode('POND-1', 'pond', 'Kolam A1', 250));
    t.insert('AREA-U', buatNode('POND-2', 'pond', 'Kolam A2', 220));
    t.insert('FARM-1', buatNode('AREA-S', 'area', 'Area Selatan'));
    t.insert('AREA-S', buatNode('POND-4', 'pond', 'Kolam B1', 280));

    // FARM + AREA-U + 2 kolam + AREA-S + 1 kolam = 6 simpul
    expect(t.size()).toBe(6);
    t.delete('AREA-U');

    expect(t.size()).toBe(3);
    expect(t.preorder().map((n) => n.id)).toEqual(['FARM-1', 'AREA-S', 'POND-4']);
  });
});
