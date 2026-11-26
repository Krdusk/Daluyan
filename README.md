# DALUYAN

DALUYAN is a web dashboard for electricity consumers and administrators. Customers can review their energy information and submit account details, while administrators manage customer records, meters, readings, and reviews. The application uses a React frontend, an Express API, and MongoDB.

## Run the application

1. Install Node.js 20.19 or later, MongoDB, and MongoDB Compass. Start the MongoDB server.
2. In PowerShell, open the project folder and install its dependencies:

   ```powershell
   npm install
   ```

3. Create your local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

   Edit `.env` and set a unique `JWT_SECRET` with at least 32 characters. Set `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`; the administrator password must have at least 12 characters. The default MongoDB connection is `mongodb://127.0.0.1:27017/daluyan`.

4. Create the administrator account:

   ```powershell
   npm run seed:admin
   ```

5. Start the API in one terminal:

   ```powershell
   npm run server
   ```

6. Open a second terminal in the project folder and start the frontend:

   ```powershell
   npm run dev
   ```

7. Open the local URL printed by Vite, usually `http://localhost:5173`, and sign in with the administrator email and password from `.env`. Customers can create their own accounts from the registration page.

## View the database in MongoDB Compass

1. Open MongoDB Compass and connect to:

   ```text
   mongodb://127.0.0.1:27017
   ```

2. Start the API using `npm run server` if it is not already running.
3. In Compass, open the `daluyan` database. Collections become available after the API connects to MongoDB.
4. To add synthetic example records for development, open another terminal and run:

   ```powershell
   npm run seed:demo
   ```

   Refresh Compass to see the sample records. Use demo data only in a development database.
