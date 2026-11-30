# Security Specification - NAFASAT Luxury E-Commerce

## 1. Data Invariants & Authorization Model
- **Strict Custom-Claim Admin Authorization**: All administrative mutations (products catalog, order status management, order cancellation, category management, banners, coupons, store configurations, review moderation, newsletter list, and audit logs) are strictly restricted to authenticated users with server-issued Firebase Auth custom claim `request.auth.token.admin == true`. No hardcoded email bypasses or client-side admin registries exist.
- **Product Approval & Visibility**:
  - Storefront patrons can only read products where `resource.data.status == 'Approved' && resource.data.isPublished == true`.
  - Public storefront queries filter explicitly with `where('status', '==', 'Approved')` and `where('isPublished', '==', true)`.
  - Only authorized administrators can read unapproved, rejected, or unpublished products, or create/update/delete products.
  - Maximum 4 product images enforced per product item.
- **Mandatory Customer Accounts & Trusted Backend Orders**:
  - Guest checkout is completely disallowed in both UI and backend Cloud Functions.
  - Direct browser `create`, `update`, and `delete` on `/orders/{orderId}` are denied in `firestore.rules`.
  - Orders are created solely via the `placeOrder` Cloud Function (`firebase-admin` transaction against the named Firestore database) which recomputes item prices, coupon discounts, delivery charges, validates enabled payment methods, aggregates duplicate product IDs across variants, enforces idempotency keys, and atomically deducts inventory.
  - Customers can read only their own orders (`resource.data.userId == request.auth.uid`).
  - Only verified administrators (`token.admin == true`) can call `setOrderStatus` or `cancelOrder` Cloud Functions (which atomically restore stock on cancellation).
- **Customer Profiles & RBAC Anti-Escalation**:
  - Customers can read and update only their own profile (`/users/{userId}` where `request.auth.uid == userId`).
  - Customers cannot set or escalate `role` to `admin` or modify another customer's profile.
  - Listing `/users` is strictly restricted to administrators.
- **Per-User Wishlists**:
  - Stored under `/wishlists/{userId}` where `request.auth.uid == userId` for all reads and writes.
- **Reviews Moderation**:
  - Authenticated users submit reviews with `status: 'pending'` and `isApproved: false`.
  - Public storefront reads only `status == 'approved'` reviews.
  - Administrators moderate reviews via the `moderateReview` Cloud Function (`approved` / `rejected`), which recomputes the product rating aggregate from approved reviews.
- **Newsletter Subscribers**:
  - Visitors can create subscriber records (`email` <= 256 bytes); only administrators can read/list/delete subscribers.
