# CliniCore for Vercel

This demo uses a static frontend, a Node.js 24 Vercel Function and a dedicated PostgreSQL database. No local server is needed after deployment.

1. Create a new empty PostgreSQL database in Neon. Use the pooled connection string with TLS. Keep it secret.
2. Place this folder's contents in the root of a private GitHub repository. Include api, assets, package.json, package-lock.json, vercel.json and all source files. Never commit passwords or database URLs.
3. At https://vercel.com/new import the repository. Use Other as the framework preset. The build command and output directory are configured in vercel.json.
4. Before deploying, add DATABASE_URL with the connection string and DEMO_PASSWORD with a unique randomly generated password of at least 16 ASCII characters. Use the Production environment. Use a separate database and password for previews if enabled.
5. Deploy and open the assigned URL. Enter the demo password. First access creates clinicore_demo in the default schema and loads fictional data. The database user needs permission to create and update the table. Redeploy after environment changes.
6. Register a fictional patient and reload. Sign in again and check that the patient remains visible. If configuration fails, check the variable names, the connection string and deployment environment.

To test locally with Node 24, run npm ci, npm run build and npm test. The tests use in-memory PGlite. Vercel supplies the API routing in production.

This is for small demonstrations. No local SQLite data is imported. All profiles share one password and can switch roles. The server stores one versioned JSONB snapshot and detects conflicting writes. Never use this for real patient data. Individual staff authentication, role enforcement tied to verified users, normalized records, audit controls, rate limits, production backup testing and privacy review remain necessary.
