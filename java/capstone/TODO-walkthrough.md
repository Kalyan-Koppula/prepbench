# Build order: the bookmarks service in 10 steps

Each step ends green. The "say in the interview" lines are the trade-offs you should be able to defend.

1. **Skeleton and health.** `spring-boot-starter-parent` 3.5.7, Java 21, `web` + `actuator`. `mvn spring-boot:run`, `GET /actuator/health`. Expose only `health,info`.
   *Say:* Boot's starters pin a tested dependency set (the BOM); Actuator endpoints are an attack surface, expose deliberately.

2. **Schema with Flyway, not `ddl-auto`.** Add `data-jpa`, `flyway-core`, `h2`. Write `V1__init.sql` (users, tags, bookmarks, bookmark_tags, an index on `(owner_id, created_at)`), set `ddl-auto=validate`, `open-in-view=false`.
   *Say:* migrations are versioned and reviewable; `validate` catches mapping drift at startup; `open-in-view` hides lazy-loading bugs behind a request-scoped session.

3. **Entities.** `User`, `Bookmark` (`@ManyToOne(fetch = LAZY)` owner), `Tag` (`@ManyToMany` through `bookmark_tags`, `@BatchSize`). id-based `equals/hashCode` with a constant hash for entities with generated ids; natural-key equality for `Tag`.
   *Say:* why `@ManyToOne` must be made lazy explicitly, why a fetch join can't be paginated (Hibernate paginates in memory), and batch fetching as the alternative.

4. **Repositories.** Derived queries scoped by owner (`findByIdAndOwnerId`), a paged `@Query` with an explicit `countQuery` for the tag filter. `@DataJpaTest` against the Flyway schema.
   *Say:* method-name queries are fine until they stop reading well; Spring Data derives count queries but a join-heavy one deserves an explicit one.

5. **Services and transactions.** `BookmarkService` (`@Transactional`, `readOnly` for reads) owns the unit of work and resolves tags (reuse by name, create missing). "Someone else's bookmark" is a 404, not a 403.
   *Say:* transaction boundaries belong on the service, the proxy only works from outside the bean, and not leaking resource existence across users.

6. **Validation + Problem Details.** Request records with Bean Validation; `ApiExceptionHandler extends ResponseEntityExceptionHandler`, overriding validation to add `errors[]`; domain exceptions → 404/409/401 `ProblemDetail`.
   *Say:* one error shape (RFC 9457) for every failure, including framework ones; validation runs after JSON binding, so malformed JSON is a different 400.

7. **Passwords and tokens.** `BCryptPasswordEncoder`; `TokenService` issuing HS256 JWTs (`sub` = user id, `email`, `roles`, `exp`) with `NimbusJwtEncoder`; secret from `app.jwt.secret` validated at startup (`@ConfigurationProperties` + `@Validated`).
   *Say:* BCrypt is slow and salted on purpose; a JWT is integrity-protected, not encrypted; short TTLs instead of revocation lists; HS256 is fine for one service, RS256 when more services must verify.

8. **Security filter chain.** Stateless, CSRF off, `/auth/*` and health public, `oauth2ResourceServer().jwt()` with the same secret, `roles` claim → `ROLE_*`. `@WebMvcTest` + `jwt()` post-processor.
   *Say:* why CSRF protection is for cookie sessions, 401 vs 403, and that the resource-server filter does the parsing so controllers only see a `Jwt`.

9. **Controllers.** Auth (`register`, `login`) and bookmarks CRUD; `@AuthenticationPrincipal Jwt` → owner id; 201 + `Location`; paging params validated with `@Min/@Max` (Spring MVC validates them itself when the controller has no class-level `@Validated`).
   *Say:* keep controllers thin: bind, validate, delegate, map to DTOs; never expose entities as JSON.

10. **End-to-end test, profiles, Docker.** `@SpringBootTest` + `MockMvc` doing register → login → create → list with isolation; `dev`/`test` profiles in one `application.yml`; multi-stage Dockerfile that extracts Boot layers (`-Djarmode=tools extract --layers`) and runs as non-root.
    *Say:* slices for speed, one full-context test for wiring; layered images make dependency layers cacheable so app changes rebuild in seconds; secrets come from the environment, never the image.
