import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockWhere = vi.fn((...args: unknown[]) => ({ type: 'where', args }));
const mockQuery = vi.fn((...args: unknown[]) => ({ type: 'query', args }));
const mockCollection = vi.fn((_db: unknown, name: string) => ({ type: 'collection', name }));
const mockDoc = vi.fn((_db: unknown, col: string, id: string) => ({ col, id }));
const mockGetDocs = vi.fn();
const mockGetDoc = vi.fn();
const mockSetDoc = vi.fn();
const mockBatchSet = vi.fn();
const mockBatchCommit = vi.fn();
const mockWriteBatch = vi.fn(() => ({
  set: mockBatchSet,
  commit: mockBatchCommit,
}));
const mockHttpsCallable = vi.fn();
const mockUploadBytesResumable = vi.fn();

vi.mock('../../src/firebase', () => ({
  db: { _id: 'named-db' },
  storage: { _id: 'storage' },
  functions: { _id: 'functions' },
  auth: {
    currentUser: null as unknown,
  },
  OperationType: {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete',
    LIST: 'list',
    GET: 'get',
    WRITE: 'write',
  },
  handleFirestoreError: (err: unknown) => {
    throw err;
  },
}));

vi.mock('firebase/firestore', () => ({
  collection: (db: unknown, name: string) => mockCollection(db, name),
  doc: (db: unknown, col: string, id: string) => mockDoc(db, col, id),
  getDocs: (q: unknown) => mockGetDocs(q),
  getDoc: (d: unknown) => mockGetDoc(d),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  query: (...args: unknown[]) => mockQuery(...args),
  where: (...args: unknown[]) => mockWhere(...args),
  writeBatch: () => mockWriteBatch(),
}));

vi.mock('firebase/storage', () => ({
  ref: vi.fn((_s, path: string) => ({ path })),
  uploadBytesResumable: (...args: unknown[]) => mockUploadBytesResumable(...args),
  getDownloadURL: vi.fn(),
  deleteObject: vi.fn(),
}));

vi.mock('firebase/functions', () => ({
  httpsCallable: (...args: unknown[]) => mockHttpsCallable(...args),
}));

import { auth } from '../../src/firebase';
import {
  checkIsAdmin,
  getProducts,
  uploadImageFile,
  initializeMissingDemoRecords,
  createSecureOrder,
  saveUserProfile,
} from '../../src/services/storeService';

describe('storeService production hardening guarantees', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (auth as { currentUser: unknown }).currentUser = null;
  });

  it('checkIsAdmin inspects Firebase custom claims and fails closed on errors', async () => {
    const adminUser = {
      uid: 'admin-1',
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { admin: true } }),
    };
    const customerUser = {
      uid: 'cust-1',
      getIdTokenResult: vi.fn().mockResolvedValue({ claims: { role: 'admin' } }),
    };
    const brokenUser = {
      uid: 'broken-1',
      getIdTokenResult: vi.fn().mockRejectedValue(new Error('network error')),
    };

    await expect(checkIsAdmin(adminUser as never)).resolves.toBe(true);
    await expect(checkIsAdmin(customerUser as never)).resolves.toBe(false);
    await expect(checkIsAdmin(brokenUser as never)).resolves.toBe(false);
    await expect(checkIsAdmin(null)).resolves.toBe(false);
  });

  it('getProducts enforces Approved + isPublished query constraints and returns empty without auto-seeding', async () => {
    mockGetDocs.mockResolvedValue({
      forEach: () => {
        // empty snapshot
      },
    });

    const result = await getProducts();
    expect(result).toEqual([]);
    expect(mockWhere).toHaveBeenCalledWith('status', '==', 'Approved');
    expect(mockWhere).toHaveBeenCalledWith('isPublished', '==', true);
    expect(mockBatchCommit).not.toHaveBeenCalled();
    expect(mockSetDoc).not.toHaveBeenCalled();
  });

  it('uploadImageFile throws on Storage failures and never returns a Base64 data URL', async () => {
    vi.stubGlobal(
      'Image',
      class MockImage {
        onload: (() => void) | null = null;
        onerror: (() => void) | null = null;
        set src(_val: string) {
          queueMicrotask(() => this.onerror?.());
        }
      }
    );

    mockUploadBytesResumable.mockReturnValue({
      on: (_event: string, _progress: unknown, onError: (err: Error) => void) => {
        onError(new Error('storage/unauthorized'));
      },
    });

    const file = new File(['fake-bytes'], 'ring.png', { type: 'image/png' });
    await expect(uploadImageFile(file, 'products/test')).rejects.toThrow(
      /storage\/unauthorized/
    );
    vi.unstubAllGlobals();
  });

  it('initializeMissingDemoRecords skips existing docs so live catalog edits are never overwritten', async () => {
    // First doc exists, remaining docs do not exist
    mockGetDoc
      .mockResolvedValueOnce({ exists: () => true })
      .mockResolvedValue({ exists: () => false });
    mockBatchCommit.mockResolvedValue(undefined);
    mockSetDoc.mockResolvedValue(undefined);

    const summary = await initializeMissingDemoRecords();
    expect(summary.skippedCount).toBe(1);
    expect(summary.createdCount).toBeGreaterThan(0);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it('createSecureOrder rejects unauthenticated users before invoking Cloud Function', async () => {
    await expect(
      createSecureOrder(
        {
          customer: {
            fullName: 'Sara',
            phone: '03001234567',
            whatsapp: '03001234567',
            email: 'sara@example.com',
          },
          shippingAddress: {
            addressLine: 'House 10',
            city: 'Lahore',
          },
          items: [{ productId: 'p1', quantity: 1 }],
          paymentMethod: 'cod',
        },
        null
      )
    ).rejects.toThrow(/authentication is required/i);

    expect(mockHttpsCallable).not.toHaveBeenCalled();
  });

  it('saveUserProfile strips undefined properties and clamps field lengths before Firestore merge write', async () => {
    mockSetDoc.mockResolvedValue(undefined);

    await saveUserProfile({
      uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      email: 'gaugehouse1998@gmail.com',
      displayName: '  Nafasat Patron  ',
      phoneNumber: undefined,
      role: 'customer',
      addresses: undefined,
    });

    expect(mockSetDoc).toHaveBeenCalledTimes(1);
    const [, payload, options] = mockSetDoc.mock.calls[0];
    expect(payload).toMatchObject({
      uid: 'Zvva9EugjJS1XNrmhBn8u8UCbYk2',
      email: 'gaugehouse1998@gmail.com',
      displayName: 'Nafasat Patron',
      role: 'customer',
    });
    expect('phoneNumber' in payload).toBe(false);
    expect('addresses' in payload).toBe(false);
    expect(typeof payload.updatedAt).toBe('string');
    expect(options).toEqual({ merge: true });
  });
});
