# Login / Sign-in setup

## Create the login database tables

Before you can sign in or register, the auth tables must exist in PostgreSQL.

From the project root, run:

```bash
npm run db:push
```

This creates (among others):

- **`users`** – email, first name, last name, role (from `shared/models/auth.ts`)
- **`user_credentials`** – password hashes linked to users (from `shared/schema.ts`)
- **`sessions`** – optional, for Replit Auth; local login uses in-memory session

If the CLI asks about new columns (e.g. `medicine_id`), choose **"+ create column"** (or the option that creates new columns).

## Using the app

1. Open the app (e.g. `http://localhost:5050`).
2. Click **Sign Up** (navbar or landing) and create an account (email, first name, last name, password).
3. After sign-up you are logged in. Use **Sign In** next time with the same email and password.
4. **Log out** via the user menu in the navbar.

All auth is local (email + password); no Replit OAuth required.

## Google Maps setup (live location map)

Add this to `.local/.env`:

```bash
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_javascript_api_key
```

In Google Cloud, enable:

- Maps JavaScript API

For production, also restrict the key to your domain in Google Cloud Console.
