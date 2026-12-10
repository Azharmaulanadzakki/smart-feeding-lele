import type { TipeNode } from '../../lib/types';

/**
 * Tree — hierarki peternakan, area, kolam, dan feeder.
 *
 * Pohon umum (n-ary): setiap simpul boleh punya banyak anak, dan urutan anak
 * mengikuti urutan penyisipan. Ini BUKAN binary search tree, sehingga tidak ada
 * jaminan O(log n) dan tidak ada masalah keseimbangan.
 *
 * Kompleksitas: insert O(n) (mencari induk), delete O(n) (mencari lalu membuang
 * subtree), search O(n), preorder/postorder/level-order O(n).
 */

export interface TreeNode {
  id: string;
  type: TipeNode;
  nama: string;
  children: TreeNode[];
  /** Pakan tercatat dalam gram; hanya diisi untuk simpul kolam. */
  pakan_g?: number;
}

export class TreeError extends Error {
  constructor(pesan: string) {
    super(pesan);
    this.name = 'TreeError';
  }
}

export function buatNode(id: string, type: TipeNode, nama: string, pakan_g?: number): TreeNode {
  return pakan_g === undefined ? { id, type, nama, children: [] } : { id, type, nama, children: [], pakan_g };
}

export class FarmTree {
  root: TreeNode | null = null;

  constructor(akar?: TreeNode) {
    if (akar) this.root = akar;
  }

  /** Tambah simpul sebagai anak dari parentId. O(n). */
  insert(parentId: string, node: TreeNode): TreeNode {
    if (!this.root) throw new TreeError('Pohon belum memiliki akar.');
    if (this.search(node.id)) throw new TreeError(`ID simpul "${node.id}" sudah dipakai.`);
    const induk = this.search(parentId);
    if (!induk) throw new TreeError(`Induk "${parentId}" tidak ditemukan.`);
    induk.children.push(node);
    return node;
  }

  /** Hapus simpul beserta seluruh turunannya. Akar tidak boleh dihapus. O(n). */
  delete(id: string): boolean {
    if (!this.root) return false;
    if (this.root.id === id) {
      throw new TreeError('Akar pohon tidak dapat dihapus; hapus anaknya satu per satu.');
    }
    const induk = this.findParent(id);
    if (!induk) return false;
    const sebelum = induk.children.length;
    induk.children = induk.children.filter((anak) => anak.id !== id);
    return induk.children.length < sebelum;
  }

  /** Cari simpul berdasarkan id. O(n). */
  search(id: string): TreeNode | null {
    if (!this.root) return null;
    const tumpukan: TreeNode[] = [this.root];
    while (tumpukan.length > 0) {
      const kini = tumpukan.pop();
      if (!kini) break;
      if (kini.id === id) return kini;
      for (let i = kini.children.length - 1; i >= 0; i -= 1) {
        const anak = kini.children[i];
        if (anak) tumpukan.push(anak);
      }
    }
    return null;
  }

  /** Cari induk dari sebuah simpul. O(n). */
  findParent(id: string): TreeNode | null {
    if (!this.root) return null;
    const tumpukan: TreeNode[] = [this.root];
    while (tumpukan.length > 0) {
      const kini = tumpukan.pop();
      if (!kini) break;
      if (kini.children.some((anak) => anak.id === id)) return kini;
      for (const anak of kini.children) tumpukan.push(anak);
    }
    return null;
  }

  /** Akar → kiri ke kanan. O(n). */
  preorder(): TreeNode[] {
    const keluaran: TreeNode[] = [];
    const jalan = (n: TreeNode) => {
      keluaran.push(n);
      for (const anak of n.children) jalan(anak);
    };
    if (this.root) jalan(this.root);
    return keluaran;
  }

  /** Anak lebih dulu, akar terakhir. O(n). */
  postorder(): TreeNode[] {
    const keluaran: TreeNode[] = [];
    const jalan = (n: TreeNode) => {
      for (const anak of n.children) jalan(anak);
      keluaran.push(n);
    };
    if (this.root) jalan(this.root);
    return keluaran;
  }

  /** Per tingkat (BFS). O(n). */
  levelOrder(): TreeNode[] {
    if (!this.root) return [];
    const keluaran: TreeNode[] = [];
    const antrean: TreeNode[] = [this.root];
    let kepala = 0;
    while (kepala < antrean.length) {
      const kini = antrean[kepala];
      kepala += 1;
      if (!kini) continue;
      keluaran.push(kini);
      for (const anak of kini.children) antrean.push(anak);
    }
    return keluaran;
  }

  size(): number {
    return this.preorder().length;
  }

  /** Kedalaman pohon; pohon berakar tunggal bernilai 1. */
  depth(): number {
    const hitung = (n: TreeNode): number => {
      if (n.children.length === 0) return 1;
      return 1 + Math.max(...n.children.map(hitung));
    };
    return this.root ? hitung(this.root) : 0;
  }

  /** Ratakan pohon menjadi daftar dengan kedalaman dan id induk. */
  toFlat(): { node: TreeNode; depth: number; parentId: string | null }[] {
    const keluaran: { node: TreeNode; depth: number; parentId: string | null }[] = [];
    const jalan = (n: TreeNode, depth: number, parentId: string | null) => {
      keluaran.push({ node: n, depth, parentId });
      for (const anak of n.children) jalan(anak, depth + 1, n.id);
    };
    if (this.root) jalan(this.root, 1, null);
    return keluaran;
  }
}
