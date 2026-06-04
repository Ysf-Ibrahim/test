
## Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js |
| API | Express |
| Language | TypeScript |
| Database | PostgreSQL |
| ORM | Prisma |
| Auth | Local JWT |
| Validation | Zod |
| Documents | `docx` |
| Tests | Vitest and Supertest |

## Project Structure

```txt
src/
  app.ts
  server.ts
  config/
  db/
  middleware/
  modules/
    admin/
    auth/
    documents/
    generator/
    requests/
  services/
  types/
  utils/
prisma/
  schema.prisma
  seed.ts
storage/
  generated/
tests/
```

## Environment

Copy `.env.example` to `.env` and set values for local development.

```env
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/cooleygo?schema=public
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=1d
DOC_STORAGE_DIR=storage/generated
CORS_ORIGIN=http://localhost:3000
```

## Local Development

```bash
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```
