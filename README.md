# Krushihub – Smart Agriculture Service Equipment Rental and Marketplace

Foundation for a farmer rental equipment and agricultural marketplace system.

## Architecture

- `client/`: React 18 + Vite frontend. Vite proxies `/api` requests to the backend during development.
- The client includes an English, Hindi, and Marathi language selector in the top bar. The selection is saved in the browser and applies across the site.
- `server/`: Express API with Helmet, CORS, dotenv, and Mongoose.
- `server/src/config/db.js`: MongoDB Atlas connection boundary.
- `server/src/config/env.js`: Validated server configuration loaded from `server/.env`.
- `server/src/app.js`: Express middleware and API composition.
- `server/src/routes/`: Version-ready API route modules.
- `server/src/models/User.js`: MongoDB user model with role, verification, and reset state.
- `server/src/models/Equipment.js`: MongoDB equipment listing model with owner, location, rates, condition, and image metadata.
- `server/src/controllers/`: Authentication request handlers.
- `server/src/services/email.service.js`: SMTP-backed verification and password reset mail.
- `server/src/services/notification.service.js`: persistent user notifications with authenticated Socket.IO delivery when a user is connected.
- `server/src/middleware/upload.js`: Validated local multipart image storage for equipment listings.
- `server/src/middleware/`: Request IDs, validation, 404 handling, and centralized errors.
- `server/src/server.js`: Database startup and HTTP server entrypoint.

## Setup

1. Install dependencies:

   ```bash
   npm run install:all
   ```

2. Copy `server/.env.example` to `server/.env` and set `MONGODB_URI` to your MongoDB Atlas connection string. Never commit `.env`.

   Set a long random `JWT_SECRET` and valid SMTP settings in the same file. Authentication email delivery requires SMTP configuration.

3. Run both applications:

   ```bash
   npm run dev
   ```

   Frontend: http://localhost:5173
   API: http://localhost:5000

## Phase 2 verification

- Request `GET http://localhost:5000/api/health` and confirm `status: "ok"` and `database: "connected"` when Atlas is configured.
- Request an unknown API route and confirm a structured `404` response with a `requestId`.
- Confirm responses include an `x-request-id` header.
- Run `npm run build` to verify the frontend production build.

## Phase 3 authentication

Public routes:

- `POST /api/auth/register` creates only farmer or equipment-owner accounts and sends an email verification code.
- `POST /api/auth/verify-email` verifies the code and returns a JWT session.
- `POST /api/auth/login` authenticates verified users.
- `POST /api/auth/forgot-password` sends a time-limited reset link without revealing whether an email exists.
- `POST /api/auth/reset-password` consumes a reset token and updates the password.

Protected route:

- `GET /api/auth/me` requires `Authorization: Bearer <token>`.

Admin accounts cannot be registered publicly. Provision one from a secure terminal after configuring MongoDB:

```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD='use-a-long-password' npm run seed:admin --prefix server
```

The frontend auth screens are available at `/login`, `/register`, `/verify-email`, `/forgot-password`, and `/reset-password`. The profile route at `/profile` requires a valid JWT.

## Notifications

Authenticated users can view and mark notifications read from the workspace bell. The inbox refreshes automatically every 15 seconds and the API also emits `notification:new` to authenticated Socket.IO user rooms. Booking requests and status changes, worker hiring requests, equipment enquiries, produce orders, payment confirmations, listing approvals, work-board posts, and new messages create notifications for the relevant users. `GET /api/notifications`, `PATCH /api/notifications/:id/read`, and `PATCH /api/notifications/read-all` require authentication.

## Phase 4 dashboards

The protected `GET /api/dashboard/overview` endpoint returns data for the authenticated role:

- Farmers and equipment owners receive account readiness, verification state, profile completion, and explicit availability status for future equipment, booking, and marketplace modules.
- Administrators receive live MongoDB user totals by role, verification and active-account counts, and the latest registered accounts.

The dashboard is available at `/dashboard` after sign-in. It uses the same JWT session as `/api/auth/me`; unauthenticated requests receive `401 Unauthorized`.

## Phase 5 equipment

Public routes:

- `GET /api/equipment` lists active available equipment with category, district, state, condition, and pagination filters.
- `GET /api/equipment/:id` returns one active listing.

Equipment-owner routes require a JWT with the `equipment_owner` role:

- `GET /api/equipment/mine` lists the owner’s listings.
- `POST /api/equipment` creates a listing with up to six JPEG, PNG, or WebP images.
- `PATCH /api/equipment/:id` updates an owned listing and optionally replaces its images.
- `DELETE /api/equipment/:id` removes an owned listing and its local image files.

The frontend provides `/equipment` for browsing, `/equipment/:id` for details, and `/equipment/manage` for owner management. Development uploads are stored under `server/uploads/equipment` and served through `/uploads`; the file validation and URL contract can be moved to Cloudinary later without changing equipment documents.

## Phase 6 equipment search

`GET /api/equipment` supports these query parameters:

- `search`: case-insensitive search across equipment name, brand, model, and description.
- `category`, `district`, `state`, `condition`: exact equipment filters.
- `minDaily`, `maxDaily`: inclusive daily-rate bounds in INR.
- `sort`: `newest`, `oldest`, `price_asc`, or `price_desc`.
- `page` and `limit`: bounded pagination controls; `limit` is capped at 50.

The `/equipment` screen exposes all of these filters, displays the result count, and provides reset and previous/next pagination controls. All filtering, sorting, and pagination are performed by MongoDB through the API.

## Phase 7 rental bookings

Booking creation calculates the rental amount from the equipment record on the server and rejects overlapping active requests inside a MongoDB transaction.

- `POST /api/bookings` creates a farmer request for an equipment ID and date range.
- `GET /api/bookings/mine` returns the authenticated farmer’s bookings.
- `GET /api/bookings/owner` returns the authenticated equipment owner’s requests.
- `GET /api/bookings/:id` returns a booking only to its farmer or owner.
- `PATCH /api/bookings/:id/status` applies role-safe transitions: owners can accept, reject, confirm, start, and complete rentals; farmers can cancel eligible requests.

The booking lifecycle is `pending -> accepted/rejected -> confirmed -> ongoing -> completed`, with eligible farmer cancellation. Rental totals include the backend-calculated daily rental amount and equipment security deposit. The frontend provides date requests on equipment details and the `/bookings` history/actions screen.

## Phase 8 payments

Payments use Razorpay and are never marked paid from client input alone:

- `POST /api/payments/orders/:bookingId` creates or returns a Razorpay order for a farmer’s accepted or confirmed booking.
- `POST /api/payments/verify` verifies the Razorpay order/payment/signature tuple and then confirms an accepted booking.
- `GET /api/payments/booking/:bookingId` returns payment state to the booking participants.
- `POST /api/payments/webhook` verifies the Razorpay webhook signature and reconciles captured or failed payments.

Configure `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET` in `server/.env`. The frontend payment page at `/payments/:bookingId` loads Razorpay Checkout and only displays confirmation after server verification. Gateway testing requires Razorpay test credentials and a configured webhook endpoint.

## Phase 9 equipment marketplace

Equipment listings support `rental`, `sale`, or `both` modes. Sale listings carry a server-validated asking price and `available`/`sold` state.

- `GET /api/marketplace/equipment` browses available sale listings with search, location, condition, price, sorting, and pagination filters.
- `GET /api/marketplace/equipment/:id` returns a sale listing and seller details.
- `POST /api/marketplace/equipment/:id/enquiries` lets an authenticated farmer contact a seller.
- `GET /api/marketplace/enquiries/mine` returns the farmer's purchase enquiries.
- `GET /api/marketplace/enquiries/seller` returns an equipment owner's seller inbox.
- `PATCH /api/marketplace/enquiries/:id` lets the seller mark an enquiry contacted or closed and add a reply.
- `PATCH /api/marketplace/equipment/:id/status` lets the owner mark a sale listing sold or relist it.

The frontend provides `/marketplace`, `/marketplace/:id`, `/marketplace/sell`, `/marketplace/manage`, and `/marketplace/enquiries`.

If MongoDB credentials are not yet available, set `ALLOW_MONGO_FAILURE=true` in `server/.env` for frontend and API wiring work. The server will start, but database-backed features are intentionally not available until Atlas is configured.

## Phases 10–16 additions

The server now includes agricultural product listings and order APIs (`/api/products`, `/api/orders`), buyer/seller conversations and notifications (`/api/conversations`, `/api/notifications`), JWT-authenticated Socket.IO chat and presence, Open-Meteo weather lookups, market prices, a server-side OpenAI chatbot integration with a safe fallback, labour hiring, government schemes, farmer events, and admin overview/user/listing/report/analytics APIs under `/api/admin`.

New registrations may use `farmer`, `equipment_owner`, or `labour_worker`. Product and new equipment listings remain hidden until approved by an admin. Labour profiles are searchable after admin verification; phone numbers are returned to the farmer after a hire request is accepted. Configure `OPENAI_API_KEY` to enable chatbot responses; without it the API returns a safe fallback. Complaint management, durable audit logging, and frontend views for the new phases are not implemented.

### Demo content

Run `npm run seed:demo --prefix server` to idempotently upsert demo accounts, 300 produce listings, 400 equipment listings plus a featured tractor, 10 pending rental bookings, 10 worker/equipment requests, market prices, events, and clearly labeled example schemes. Demo logins are reset by the seeder:

| Role | Email | Password |
| --- | --- | --- |
| Farmer | `demo.farmer@agrisetu.test` | `FarmerDemo#2026` |
| Supplier | `demo.seller@agrisetu.test` | `SellerDemo#2026` |
| Equipment owner | `demo.owner@agrisetu.test` | `OwnerDemo#2026` |
| Labour worker | `demo.worker@agrisetu.test` | `WorkerDemo#2026` |

These credentials and records are for an isolated demo database only. Demo prices are illustrative and are not live APMC data; demo events, schemes, products, equipment, and requests are sample listings, not real offers.

## Production readiness

Before deployment, set a unique production `JWT_SECRET`, production MongoDB URI, strict `CLIENT_ORIGIN`, SMTP credentials, Razorpay production keys and webhook, and HTTPS at the hosting layer. Keep `.env` files out of version control. Configure backups, monitoring, CI/CD, and rollback procedures with the deployment provider. This repository does not include a production deployment configuration, automated test suite, or proof that external production services are provisioned.

For Render, add `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and working `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, and `SMTP_FROM` values to the backend service's Environment settings. Registration requires SMTP delivery for email verification; without it the API rejects the registration with `503` and removes the newly created, unverified account. Never put SMTP credentials in frontend settings or commit them to the repository.
