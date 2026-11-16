package prepbench.week4;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Passwords and tokens without a framework in the way. {@link #passwordEncoder()} returns a BCrypt encoder
 * with cost 10 (salted: the same password never hashes the same twice; {@code matches} is how you compare).
 * {@link TokenService} issues and verifies HS256 JWTs using Spring Security's {@code NimbusJwtEncoder} /
 * {@code NimbusJwtDecoder}: issuer {@code "prepbench"}, subject, {@code iat}, {@code exp = iat + ttl}, and a
 * {@code roles} claim; times come from the injected {@link Clock}. {@link TokenService#verify} must reject a
 * wrong signature, a wrong issuer, a malformed string and an expired token (no clock-skew leeway, so the
 * decoder's timestamp validator needs {@code Duration.ZERO} and the same clock), wrapping any failure in
 * {@link InvalidTokenException}.
 *
 * <p>Interview angle: why BCrypt over SHA-256 (slow, salted, tunable cost), what a JWT does and does not give
 * you (integrity, not secrecy; no revocation), access-token TTLs, and why secrets live outside the code.
 */
public final class PasswordAndTokens {

  private PasswordAndTokens() {}

  public static PasswordEncoder passwordEncoder() {
    // TODO: new BCryptPasswordEncoder(10)
    throw new UnsupportedOperationException("TODO");
  }

  public static class InvalidTokenException extends RuntimeException {
    public InvalidTokenException(String message, Throwable cause) {
      super(message, cause);
    }
  }

  public record TokenClaims(String subject, List<String> roles, Instant issuedAt, Instant expiresAt) {}

  public static final class TokenService {
    public static final String ISSUER = "prepbench";

    private final Duration ttl;
    private final Clock clock;

    /** @param secret at least 32 bytes for HS256 */
    public TokenService(String secret, Duration ttl, Clock clock) {
      this.ttl = ttl;
      this.clock = clock;
      // TODO: build the HMAC key, a NimbusJwtEncoder (ImmutableSecret) and a NimbusJwtDecoder with
      // JwtTimestampValidator(Duration.ZERO, clock) + JwtIssuerValidator(ISSUER).
    }

    /** A compact HS256 JWT. */
    public String issue(String subject, List<String> roles) {
      throw new UnsupportedOperationException("TODO");
    }

    /** The claims of a valid token. */
    public TokenClaims verify(String token) {
      throw new UnsupportedOperationException("TODO");
    }
  }
}
