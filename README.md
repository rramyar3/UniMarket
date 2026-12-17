# UniMarket

A university second-hand marketplace (CSE301 team project, team RRAAM).
React + Express + PostgreSQL. The code follows the Part A report: the same layers, class names and operations as the
architecture, sequence diagrams, state machine and design class diagram.

## Run it

You need Node.js 20+ and PostgreSQL 14+.

```bash
# 1. database
createdb unimarket
createdb unimarket_test            # only for the tests

# 2. backend (http://localhost:4000)
cd backend
npm install
cp .env.example .env               # then edit DATABASE_URL and JWT_SECRET
npm run db:init -- --demo          # creates tables, categories, demo users and listings (DROPS existing tables!)
npm run dev

# 3. frontend (http://localhost:5173), in a second terminal
cd frontend
npm install
npm run dev
```

Demo logins (password `Password1`): `admin@unimarket.test`, `sara@unimarket.test`, `omar@unimarket.test`, `lana@unimarket.test`.

One server for everything: `cd frontend && npm run build`, then `cd ../backend && npm start`. Express serves the built
React app on http://localhost:4000.

Set `UNI_EMAIL_DOMAIN` in `backend/.env` (for example `ukh.edu.krd`) to accept only university emails.
New administrators are created by the team (there is no admin sign-up): insert a user with `role = 'administrator'`.

## Tests

```bash
cd backend
npm test        # 60 tests; uses TEST_DATABASE_URL and RESETS that database each run
```

The tests are named after the acceptance criteria in the report (`US-02 AC1`, `US-07 AC4`, ...), plus unit tests for the
Listing state machine and a test that keeps the code in line with the design class diagram.

## How the code maps to the report

| Report (architecture) | Code |
|---|---|
| Client tier: AccountView, ListingView, InquiryView, ModerationView | `frontend/src/views/*.jsx` |
| API layer: controllers, `identifyUser()` | `backend/src/controllers/*`, `routes.js`, `middleware/auth.js` |
| Business layer: services | `backend/src/services/*` |
| Business layer: entities (Listing state machine) | `backend/src/entities/Listing.js` |
| Data access layer: repositories | `backend/src/repositories/*` |
| PostgreSQL tables | `backend/db/schema.sql` |
| Where the layers are connected | `backend/src/app.js` (composition root) |

Rule: each layer only calls the layer below it. SQL only appears in repositories; business rules only in services and entities.

### Sequence diagrams to code

| Diagram message | Code |
|---|---|
| SD-1 `createListing(data)` / `identifyUser()` | `ListingController.createListing`, `BaseController.identifyUser` |
| SD-1 `createListing(data, sellerId)`, `validateBusinessRules`, `publish()`, `save(listing)` | `ListingService.createListing`, `.validateBusinessRules`, `Listing.publish`, `ListingRepository.save` |
| SD-2 `searchListings`, `validateCriteria`, `findActive` | `ListingController.searchListings`, `ListingService.searchListings` / `.validateCriteria`, `ListingRepository.findActive` |
| SD-3 `updateStatus`, `findById`, `verifyOwnership`, `reserve()` / `releaseReservation()` / `markSold()` | `ListingController.updateStatus`, `ListingService.updateStatus` / `.verifyOwnership`, `ListingRepository.findById`, `Listing.*` |

### Response codes (match the diagrams)

400 validation failed · 401 not logged in · 403 not allowed (not the owner, not an administrator) · 404 not found · 409 conflict or invalid state change.

## API

| Method and path | Use case | Who |
|---|---|---|
| `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` | UC-01, UC-02 | anyone / logged in |
| `POST /api/account/deletion-request` | UC-03 | student |
| `GET /api/categories` | | logged in |
| `GET /api/listings?q=&categoryId=&minPrice=&maxPrice=` | UC-09, UC-10 | logged in |
| `GET /api/listings/:id` | UC-11 | logged in |
| `POST /api/listings` | UC-04 | logged in |
| `PUT /api/listings/:id` · `DELETE /api/listings/:id` | UC-05, UC-06 | owner |
| `PATCH /api/listings/:id/status` `{status}` | UC-07 | owner |
| `GET /api/listings/mine` | UC-08 | logged in |
| `POST /api/listings/:id/inquiries` · `GET /api/inquiries/received` | UC-13, UC-14 | logged in / seller |
| `POST /api/listings/:id/reports` | UC-15 | logged in |
| `GET /api/admin/reports` · `POST /api/admin/reports/:id/hide` · `POST /api/admin/reports/:id/dismiss` | UC-16, UC-17 | administrator |

## Decisions and limits (so nobody is surprised in Part B)

- Release 1 only: favourites (US-05) are not built. The `favourites` link is in the domain model as "planned".
- Login uses a JWT sent in the `Authorization` header. The React app keeps it in `localStorage`; a production system would prefer an httpOnly cookie.
- `Draft` exists in the code but a listing is created, validated and published in one request, as in SD-1.
- `Listing.archive()` is implemented and tested, but nothing calls it yet (the state machine marks it as housekeeping).
- Account deletion records the request and hides the student's listings. It does not purge data automatically.
- Not included: image upload (listings hold an image link), email verification, password reset, rate limiting.
- "Hide listing" uses `Listing.withdraw()`, so a hidden listing has status `Removed`.
- Edit listing (UC-05), remove listing (UC-06) and the other use cases without a sequence diagram follow the same controller, service, repository pattern.
