# Coding Standard — UniMarket (Team RRAAM)

This repository follows a consistent JavaScript and React style inspired by the **Airbnb JavaScript Style Guide** and the clean-code requirements for **CSE301 Part B**.

## 1. Naming Conventions
- **Classes & React Components:** `PascalCase` (e.g., `ListingService`, `ListingRepository`, `AccountView.jsx`).
- **Functions, Methods & Variables:** `camelCase` (e.g., `createListing`, `verifyOwnership`, `minPrice`).
- **Constants & Config Values:** `UPPER_SNAKE_CASE` (e.g., `MAX_PRICE`, `SALT_ROUNDS`). Avoid magic numbers inside logic.
- **Files:** Match the primary export name (e.g., `Listing.js` exports `Listing`; `ListingView.jsx` exports listing views).
- **Branches & Commits:** Use short-lived feature/fix branches (`feat/...`, `fix/...`, `test/...`) and Conventional Commit messages (`feat(auth): ...`, `fix(listings): ...`, `test(search): ...`).

## 2. Clean Code Rules
- **Single Responsibility:** Keep each function and method focused on one job. Controllers handle HTTP parsing/responses only; services handle use-case orchestration; entities enforce state rules; repositories handle SQL queries.
- **Shallow Nesting & Early Returns:** Use guard clauses (`if (!listing) throw new NotFoundError(...)`) instead of deep `if/else` chains.
- **No Duplicated Logic:** Extract shared validation, response handling (`BaseController`), and database helpers instead of copy-pasting code.
- **Comments & Docstrings:** Write clear JSDoc/header comments for public service methods and domain operations. Comments should explain *why* a rule or workaround exists, not repeat *what* the code already says.

## 3. Security & Error Handling
- **Centralized Errors:** Throw typed errors from `backend/src/errors.js` so `app.js` maps them uniformly to JSON responses (`400`, `401`, `403`, `404`, `409`).
- **SQL Safety:** Always use parameterized queries (`?`) in repositories and escape `%` and `_` wildcards in user search inputs.
- **Authentication:** Never store plaintext passwords; always hash with `bcrypt`. Never leak whether an email or password failed during login.
- **Ownership:** Always derive the acting user's ID from the authenticated session middleware, never from client request bodies.

## 4. Testing & Review Standards
- Every bug fix PR must reference its GitHub Issue with `Fixes #<issue_number>`.
- All Pull Requests into `main` require at least one review comment using the CSE301 inspection checklist before merging.
- Before merging any PR, run:
  ```bash
  cd backend && npm test
  cd ../frontend && npm run build
  ```