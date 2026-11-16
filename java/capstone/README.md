# bookmarks — PrepBench capstone

A small but complete Spring Boot 3.5 service: JWT-authenticated bookmarks with tags, per-user scoping, pagination, validation with RFC 9457 Problem Details, Flyway migrations on H2, Actuator health, and a layered Docker image. It is the reference for the week-4 article; build your own alongside it using `TODO-walkthrough.md`.

## Run

```bash
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home   # JDK 21
mvn -q -B test                 # three tests: @WebMvcTest, @DataJpaTest, @SpringBootTest end-to-end
mvn spring-boot:run            # dev profile (default): in-memory H2, SQL logging
APP_JWT_SECRET='a-secret-of-at-least-32-bytes-please!!' mvn spring-boot:run   # override the dev secret
```

Docker:

```bash
docker build -t bookmarks .
docker run --rm -p 8080:8080 -e APP_JWT_SECRET='a-secret-of-at-least-32-bytes-please!!' bookmarks
```

## Layout

```
dev.prepbench.bookmarks
├── api/          controllers, request/response records, ApiExceptionHandler (Problem Details)
├── domain/       entities (User, Bookmark, Tag), services (AuthService, BookmarkService), domain exceptions
├── persistence/  Spring Data repositories
├── security/     SecurityFilterChain, JwtDecoder, TokenService, CurrentUser
└── config/       AppProperties (app.jwt.*)
src/main/resources/db/migration/V1__init.sql   schema (Hibernate runs with ddl-auto=validate)
```

## API

| Method | Path | Auth | Notes |
|---|---|---|---|
| POST | `/auth/register` | public | `{email, password}` → 201 `{id, email}`; 409 if taken |
| POST | `/auth/login` | public | → `{token, expiresAt}`; 401 on bad credentials |
| GET | `/api/bookmarks?tag=&page=&size=` | bearer | newest first; `size` 1..100 |
| GET | `/api/bookmarks/{id}` | bearer | 404 if missing or someone else's |
| POST | `/api/bookmarks` | bearer | `{url, title, tags[]}` → 201 + `Location` |
| PUT | `/api/bookmarks/{id}` | bearer | full replace |
| DELETE | `/api/bookmarks/{id}` | bearer | 204 |
| GET | `/actuator/health` | public | `{"status":"UP"}` |

Errors are `application/problem+json`; validation failures add an `errors: [{field, message}]` property.

## curl

```bash
BASE=http://localhost:8080
curl -s -X POST $BASE/auth/register -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse"}'

TOKEN=$(curl -s -X POST $BASE/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse"}' | sed -E 's/.*"token":"([^"]+)".*/\1/')

curl -s -i -X POST $BASE/api/bookmarks -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"url":"https://spring.io","title":"Spring","tags":["java","spring"]}'

curl -s "$BASE/api/bookmarks?tag=java&page=0&size=10" -H "Authorization: Bearer $TOKEN"

curl -s -i $BASE/api/bookmarks/999 -H "Authorization: Bearer $TOKEN"      # 404 problem+json
curl -s -i -X POST $BASE/api/bookmarks -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"url":"ftp://x","title":""}'    # 400 with field errors
curl -s $BASE/actuator/health
```

## Profiles

- `dev` (default): H2 in memory, `show-sql`, a built-in dev secret (override with `APP_JWT_SECRET`).
- `test`: used by the tests; fixed secret, short TTL, quiet logging.
