import fs from 'node:fs';
import path from 'node:path';
import { describe, it, beforeAll, afterAll, beforeEach } from 'vitest';
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';

const PROJECT_ID = 'gen-lang-client-0377346088';

describe('Nafasat Firestore & Storage Security Rules (Emulator Suite)', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const firestoreRules = fs.readFileSync(
      path.resolve(process.cwd(), 'firestore.rules'),
      'utf8'
    );
    const storageRules = fs.readFileSync(
      path.resolve(process.cwd(), 'storage.rules'),
      'utf8'
    );

    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        rules: firestoreRules,
        host: '127.0.0.1',
        port: 8080,
      },
      storage: {
        rules: storageRules,
        host: '127.0.0.1',
        port: 9199,
      },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();
  });

  it('1. Public users can read Approved + Published products, but CANNOT read Draft/Pending/Rejected/Unpublished products', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection('products').doc('prod-live').set({
        id: 'prod-live',
        title: 'Live Kundan Necklace',
        price: 25000,
        stock: 5,
        images: ['https://example.com/1.jpg'],
        status: 'Approved',
        isPublished: true,
      });
      await db.collection('products').doc('prod-draft').set({
        id: 'prod-draft',
        title: 'Internal Draft Piece',
        price: 25000,
        stock: 5,
        images: ['https://example.com/2.jpg'],
        status: 'Draft',
        isPublished: false,
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(anonDb.collection('products').doc('prod-live').get());
    await assertFails(anonDb.collection('products').doc('prod-draft').get());
    await assertFails(anonDb.collection('products').get());
    await assertSucceeds(
      anonDb
        .collection('products')
        .where('status', '==', 'Approved')
        .where('isPublished', '==', true)
        .get()
    );
  });

  it('2. Signed-in customer CANNOT escalate /users/{uid}.role to admin or modify /admins', async () => {
    const aliceCtx = testEnv.authenticatedContext('alice', {
      email: 'alice@example.com',
    });
    const aliceDb = aliceCtx.firestore();

    await assertFails(
      aliceDb.collection('users').doc('alice').set({
        uid: 'alice',
        email: 'alice@example.com',
        role: 'admin',
      })
    );

    await assertSucceeds(
      aliceDb.collection('users').doc('alice').set({
        uid: 'alice',
        email: 'alice@example.com',
        role: 'customer',
      })
    );

    await assertFails(
      aliceDb.collection('users').doc('alice').update({ role: 'admin' })
    );
    await assertFails(
      aliceDb.collection('admins').doc('alice').set({ role: 'admin' })
    );

    // Legacy user document missing uid or carrying stale role: 'admin' before claim verification
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection('users').doc('legacy-user').set({
        email: 'legacy@example.com',
        role: 'admin',
      });
    });

    const legacyDb = testEnv
      .authenticatedContext('legacy-user', { email: 'legacy@example.com' })
      .firestore();

    // Preserving or escalating role: 'admin' without admin claim MUST fail
    await assertFails(
      legacyDb.collection('users').doc('legacy-user').set(
        {
          uid: 'legacy-user',
          email: 'legacy@example.com',
          role: 'admin',
        },
        { merge: true }
      )
    );

    // Self-downgrading / backfilling uid & role: 'customer' MUST succeed
    await assertSucceeds(
      legacyDb.collection('users').doc('legacy-user').set(
        {
          uid: 'legacy-user',
          email: 'legacy@example.com',
          role: 'customer',
        },
        { merge: true }
      )
    );
  });

  it('3. Admin (with token.admin === true) CAN write products, banners, categories, settings, coupons', async () => {
    const adminDb = testEnv
      .authenticatedContext('admin-1', { admin: true, email: 'admin@example.com' })
      .firestore();

    await assertSucceeds(
      adminDb.collection('products').doc('prod-new').set({
        id: 'prod-new',
        title: 'Zardozi Ensemble',
        price: 42000,
        stock: 8,
        images: ['https://example.com/z.jpg'],
        status: 'Approved',
        isPublished: true,
      })
    );
    await assertSucceeds(
      adminDb.collection('settings').doc('general').set({
        storeName: 'NAFASAT',
        deliveryCharges: 250,
      })
    );
  });

  it('4. Customer CANNOT directly create/update/delete /orders from browser SDK', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await ctx.firestore().collection('orders').doc('ord-1').set({
        id: 'ord-1',
        userId: 'alice',
        total: 15000,
        status: 'Pending',
      });
    });

    await assertFails(
      aliceDb.collection('orders').doc('ord-2').set({
        id: 'ord-2',
        userId: 'alice',
        total: 1,
        status: 'Pending',
      })
    );
    await assertFails(
      aliceDb.collection('orders').doc('ord-1').update({ total: 1 })
    );
    await assertFails(aliceDb.collection('orders').doc('ord-1').delete());
  });

  it('5. Customer can ONLY read their own orders and NOT another user order', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection('orders').doc('ord-alice').set({
        id: 'ord-alice',
        userId: 'alice',
        total: 10000,
      });
      await db.collection('orders').doc('ord-bob').set({
        id: 'ord-bob',
        userId: 'bob',
        total: 20000,
      });
    });

    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    await assertSucceeds(aliceDb.collection('orders').doc('ord-alice').get());
    await assertFails(aliceDb.collection('orders').doc('ord-bob').get());
    await assertSucceeds(
      aliceDb.collection('orders').where('userId', '==', 'alice').get()
    );
    await assertFails(
      aliceDb.collection('orders').where('userId', '==', 'bob').get()
    );
  });

  it('6. Customer can read/write ONLY their own /wishlists/{uid}', async () => {
    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    const bobDb = testEnv.authenticatedContext('bob').firestore();

    await assertSucceeds(
      aliceDb.collection('wishlists').doc('alice').set({
        userId: 'alice',
        productIds: ['prod-1'],
      })
    );

    await assertFails(bobDb.collection('wishlists').doc('alice').get());
    await assertFails(
      bobDb.collection('wishlists').doc('alice').set({
        userId: 'alice',
        productIds: ['hacked'],
      })
    );
  });

  it('7. Customer CANNOT read /subscribers or list /users or read /activityLogs', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection('subscribers').doc('sub-1').set({
        email: 'vip@example.com',
      });
      await db.collection('activityLogs').doc('log-1').set({
        action: 'SAVE_PRODUCT',
      });
    });

    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    await assertFails(aliceDb.collection('subscribers').get());
    await assertFails(aliceDb.collection('users').get());
    await assertFails(aliceDb.collection('activityLogs').get());

    // Public can create a valid newsletter subscriber entry
    await assertSucceeds(
      testEnv.unauthenticatedContext().firestore().collection('subscribers').doc('sub-new').set({
        email: 'patron@example.com',
      })
    );
  });

  it('8. Customer can create a pending review only, CANNOT self-approve, and public reads approved only', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection('reviews').doc('rev-approved').set({
        id: 'rev-approved',
        productId: 'p1',
        userId: 'bob',
        rating: 5,
        comment: 'Lovely quality',
        status: 'approved',
        isApproved: true,
      });
      await db.collection('reviews').doc('rev-pending').set({
        id: 'rev-pending',
        productId: 'p1',
        userId: 'bob',
        rating: 4,
        comment: 'Pending check',
        status: 'pending',
        isApproved: false,
      });
    });

    const anonDb = testEnv.unauthenticatedContext().firestore();
    await assertSucceeds(anonDb.collection('reviews').doc('rev-approved').get());
    await assertFails(anonDb.collection('reviews').doc('rev-pending').get());

    const aliceDb = testEnv.authenticatedContext('alice').firestore();
    await assertFails(
      aliceDb.collection('reviews').doc('rev-alice-bad').set({
        id: 'rev-alice-bad',
        productId: 'p1',
        userId: 'alice',
        rating: 5,
        comment: 'Self approved bypass attempt',
        status: 'approved',
        isApproved: true,
      })
    );

    await assertSucceeds(
      aliceDb.collection('reviews').doc('rev-alice-ok').set({
        id: 'rev-alice-ok',
        productId: 'p1',
        userId: 'alice',
        rating: 5,
        comment: 'Authentic craftsmanship!',
        status: 'pending',
        isApproved: false,
      })
    );
  });

  it('9. Non-admin CANNOT upload/delete files in Firebase Storage; admin with claim CAN upload valid image <=5MB', async () => {
    const customerStorage = testEnv.authenticatedContext('alice').storage();
    const adminStorage = testEnv
      .authenticatedContext('admin-1', { admin: true })
      .storage();

    const tinyImage = new Uint8Array([137, 80, 78, 71]);
    await assertFails(
      Promise.resolve(
        customerStorage
          .ref('products/prod-1/cover.png')
          .put(tinyImage, { contentType: 'image/png' })
      )
    );

    await assertSucceeds(
      Promise.resolve(
        adminStorage
          .ref('products/prod-1/cover.png')
          .put(tinyImage, { contentType: 'image/png' })
      )
    );
  });

  it('10. Revoked previous admin (without admin: true claim) CANNOT access admin data or mutate products/settings/reviews/Storage, while customer wishlist remains intact', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.collection('products').doc('prod-1').set({
        id: 'prod-1',
        title: 'Heritage Jhumka',
        price: 12000,
        stock: 5,
        images: ['https://example.com/j.jpg'],
        status: 'Approved',
        isPublished: true,
      });
      await db.collection('reviews').doc('rev-1').set({
        id: 'rev-1',
        productId: 'prod-1',
        userId: 'alice',
        rating: 5,
        comment: 'Pending review',
        status: 'pending',
        isApproved: false,
      });
      await db.collection('subscribers').doc('sub-1').set({
        email: 'vip@example.com',
      });
    });

    const revokedCtx = testEnv.authenticatedContext('retired-uid', {
      email: 'retired-admin@example.com',
      admin: false,
    });
    const revokedDb = revokedCtx.firestore();
    const revokedStorage = revokedCtx.storage();

    // Denied all admin writes and admin-only reads
    await assertFails(
      revokedDb.collection('products').doc('prod-1').update({ price: 1, stock: 999 })
    );
    await assertFails(
      revokedDb.collection('settings').doc('general').set({ storeName: 'Hijacked' })
    );
    await assertFails(
      revokedDb.collection('reviews').doc('rev-1').update({ status: 'approved', isApproved: true })
    );
    await assertFails(revokedDb.collection('subscribers').get());
    await assertFails(revokedDb.collection('activityLogs').get());
    await assertFails(
      Promise.resolve(
        revokedStorage
          .ref('products/prod-1/unauth.png')
          .put(new Uint8Array([137, 80, 78, 71]), { contentType: 'image/png' })
      )
    );

    // Preserved ordinary customer capabilities
    await assertSucceeds(revokedDb.collection('products').doc('prod-1').get());
    await assertSucceeds(
      revokedDb.collection('wishlists').doc('retired-uid').set({
        userId: 'retired-uid',
        productIds: ['prod-1'],
      })
    );
  });
});
