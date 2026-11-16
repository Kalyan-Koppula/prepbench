package prepbench.week4;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;
import prepbench.week4.PasswordAndTokens.InvalidTokenException;
import prepbench.week4.PasswordAndTokens.TokenClaims;
import prepbench.week4.PasswordAndTokens.TokenService;

class PasswordAndTokensTest {

  private static final String SECRET = "prepbench-test-secret-key-at-least-32-bytes!";
  private static final Instant T0 = Instant.parse("2025-01-01T12:00:00Z");
  private static final Duration TTL = Duration.ofMinutes(15);

  private static TokenService serviceAt(Instant now) {
    return new TokenService(SECRET, TTL, Clock.fixed(now, ZoneOffset.UTC));
  }

  @Test
  void bcrypt_saltsEveryHash_andMatchesByVerification() {
    PasswordEncoder encoder = PasswordAndTokens.passwordEncoder();
    String h1 = encoder.encode("correct horse battery staple");
    String h2 = encoder.encode("correct horse battery staple");

    assertThat(h1).isNotEqualTo(h2).hasSize(60).startsWith("$2a$10$");
    assertThat(encoder.matches("correct horse battery staple", h1)).isTrue();
    assertThat(encoder.matches("correct horse battery staple", h2)).isTrue();
    assertThat(encoder.matches("Correct horse battery staple", h1)).isFalse();
  }

  @Test
  void issueAndVerify_roundTrip() {
    TokenService service = serviceAt(T0);
    String token = service.issue("ada", List.of("USER", "ADMIN"));

    assertThat(token.split("\\.")).hasSize(3);
    TokenClaims claims = service.verify(token);
    assertThat(claims.subject()).isEqualTo("ada");
    assertThat(claims.roles()).containsExactly("USER", "ADMIN");
    assertThat(claims.issuedAt()).isEqualTo(T0);
    assertThat(claims.expiresAt()).isEqualTo(T0.plus(TTL));
  }

  @Test
  void tokenIsHs256_withIssuerClaim() throws Exception {
    String token = serviceAt(T0).issue("ada", List.of());
    String[] parts = token.split("\\.");
    ObjectMapper json = new ObjectMapper();
    JsonNode header = json.readTree(Base64.getUrlDecoder().decode(parts[0]));
    JsonNode payload = json.readTree(Base64.getUrlDecoder().decode(parts[1]));

    assertThat(header.get("alg").asText()).isEqualTo("HS256");
    assertThat(payload.get("iss").asText()).isEqualTo(TokenService.ISSUER);
    assertThat(payload.get("exp").asLong()).isEqualTo(T0.plus(TTL).getEpochSecond());
  }

  @Test
  void expiredToken_isRejected_evenOneSecondLate() {
    String token = serviceAt(T0).issue("ada", List.of("USER"));

    assertThat(serviceAt(T0.plus(TTL).minusSeconds(1)).verify(token).subject()).isEqualTo("ada");
    assertThatThrownBy(() -> serviceAt(T0.plus(TTL).plusSeconds(1)).verify(token))
        .isInstanceOf(InvalidTokenException.class);
  }

  @Test
  void wrongSecret_tamperedPayload_wrongIssuer_andGarbage_areRejected() {
    TokenService service = serviceAt(T0);
    String token = service.issue("ada", List.of("USER"));

    TokenService otherSecret = new TokenService("another-secret-that-is-also-32-bytes-long", TTL, Clock.fixed(T0, ZoneOffset.UTC));
    assertThatThrownBy(() -> otherSecret.verify(token)).isInstanceOf(InvalidTokenException.class);

    String[] parts = token.split("\\.");
    String tamperedPayload =
        Base64.getUrlEncoder()
            .withoutPadding()
            .encodeToString(
                new String(Base64.getUrlDecoder().decode(parts[1]))
                    .replace("\"ada\"", "\"root\"")
                    .getBytes());
    assertThatThrownBy(() -> service.verify(parts[0] + "." + tamperedPayload + "." + parts[2]))
        .isInstanceOf(InvalidTokenException.class);

    assertThatThrownBy(() -> service.verify("not.a.jwt")).isInstanceOf(InvalidTokenException.class);
    assertThatThrownBy(() -> service.verify("")).isInstanceOf(InvalidTokenException.class);
  }

  @Test
  void wrongIssuer_isRejected() {
    String foreign = SecurityConfigTest.token(SECRET, "ada", List.of("USER"), T0.plus(TTL)); // no "iss" claim

    assertThatThrownBy(() -> serviceAt(T0).verify(foreign)).isInstanceOf(InvalidTokenException.class);
  }
}
