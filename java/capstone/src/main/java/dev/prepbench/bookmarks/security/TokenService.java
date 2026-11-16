package dev.prepbench.bookmarks.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import dev.prepbench.bookmarks.config.AppProperties;
import dev.prepbench.bookmarks.domain.User;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import javax.crypto.SecretKey;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.stereotype.Service;

/** Issues HS256 access tokens. Subject = user id, plus {@code email} and {@code roles} claims. */
@Service
public class TokenService {

  public static final String ISSUER = "bookmarks";

  public record IssuedToken(String token, Instant expiresAt) {}

  private final JwtEncoder encoder;
  private final Duration ttl;
  private final Clock clock;

  public TokenService(SecretKey key, AppProperties props, Clock clock) {
    this.encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
    this.ttl = props.jwt().ttl();
    this.clock = clock;
  }

  public IssuedToken issue(User user) {
    Instant now = clock.instant();
    Instant expiresAt = now.plus(ttl);
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .issuer(ISSUER)
            .subject(String.valueOf(user.getId()))
            .issuedAt(now)
            .expiresAt(expiresAt)
            .claim("email", user.getEmail())
            .claim("roles", List.of("USER"))
            .build();
    JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
    return new IssuedToken(encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue(), expiresAt);
  }
}
