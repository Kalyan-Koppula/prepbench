package prepbench.week4;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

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
    return new BCryptPasswordEncoder(10);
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
    private final NimbusJwtEncoder encoder;
    private final NimbusJwtDecoder decoder;

    /** @param secret at least 32 bytes for HS256 */
    public TokenService(String secret, Duration ttl, Clock clock) {
      this.ttl = ttl;
      this.clock = clock;
      SecretKey key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
      this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
      this.decoder = NimbusJwtDecoder.withSecretKey(key).macAlgorithm(MacAlgorithm.HS256).build();
      JwtTimestampValidator timestamps = new JwtTimestampValidator(Duration.ZERO);
      timestamps.setClock(clock);
      this.decoder.setJwtValidator(
          new DelegatingOAuth2TokenValidator<>(timestamps, new JwtIssuerValidator(ISSUER)));
    }

    /** A compact HS256 JWT. */
    public String issue(String subject, List<String> roles) {
      Instant now = clock.instant();
      JwtClaimsSet claims =
          JwtClaimsSet.builder()
              .issuer(ISSUER)
              .subject(subject)
              .issuedAt(now)
              .expiresAt(now.plus(ttl))
              .claim("roles", roles)
              .build();
      JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
      return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    /** The claims of a valid token. */
    public TokenClaims verify(String token) {
      try {
        Jwt jwt = decoder.decode(token);
        return new TokenClaims(
            jwt.getSubject(), jwt.getClaimAsStringList("roles"), jwt.getIssuedAt(), jwt.getExpiresAt());
      } catch (JwtException e) {
        throw new InvalidTokenException("Invalid token: " + e.getMessage(), e);
      }
    }
  }
}
