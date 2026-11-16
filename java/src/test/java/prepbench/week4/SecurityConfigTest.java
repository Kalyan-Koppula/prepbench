package prepbench.week4;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import javax.crypto.spec.SecretKeySpec;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest
@TestPropertySource(properties = "app.jwt.secret=" + SecurityConfigTest.SECRET)
class SecurityConfigTest {

  static final String SECRET = "prepbench-test-secret-key-at-least-32-bytes!";
  static final String OTHER_SECRET = "a-completely-different-secret-of-32-bytes!!";

  @Configuration
  @Import({SecurityConfig.class, SecurityConfig.DemoController.class})
  static class Ctx {}

  @Autowired MockMvc mvc;

  /** Mints a real HS256 token the way an auth server would, so the decoder and role mapping are exercised. */
  static String token(String secret, String subject, List<String> roles, Instant expiresAt) {
    SecretKeySpec key = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
    NimbusJwtEncoder encoder = new NimbusJwtEncoder(new ImmutableSecret<>(key));
    JwtClaimsSet claims =
        JwtClaimsSet.builder()
            .subject(subject)
            .issuedAt(expiresAt.minusSeconds(900))
            .expiresAt(expiresAt)
            .claim("roles", roles)
            .build();
    return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
  }

  private static String bearer(String secret, String subject, List<String> roles) {
    return "Bearer " + token(secret, subject, roles, Instant.now().plusSeconds(600));
  }

  @Test
  void healthAndLoginArePublic() throws Exception {
    mvc.perform(get("/actuator/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("UP"));
    mvc.perform(post("/auth/login")).andExpect(status().isOk()); // no CSRF token needed: stateless API
  }

  @Test
  void everythingElseNeedsAToken_401WithBearerChallenge() throws Exception {
    mvc.perform(get("/api/me"))
        .andExpect(status().isUnauthorized())
        .andExpect(header().string("WWW-Authenticate", containsString("Bearer")));
    mvc.perform(delete("/api/admin/users/1")).andExpect(status().isUnauthorized());
  }

  @Test
  void validHs256Token_isAccepted_andRolesClaimBecomesRoleAuthorities() throws Exception {
    mvc.perform(get("/api/me").header("Authorization", bearer(SECRET, "ada", List.of("USER", "ADMIN"))))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.name").value("ada"))
        .andExpect(jsonPath("$.roles[0]").value("ROLE_ADMIN"))
        .andExpect(jsonPath("$.roles[1]").value("ROLE_USER"))
        .andExpect(header().doesNotExist("Set-Cookie"));
  }

  @Test
  void wrongSecret_orExpired_is401() throws Exception {
    mvc.perform(get("/api/me").header("Authorization", bearer(OTHER_SECRET, "mallory", List.of("ADMIN"))))
        .andExpect(status().isUnauthorized())
        .andExpect(header().string("WWW-Authenticate", containsString("invalid_token")));

    String expired = token(SECRET, "ada", List.of("USER"), Instant.now().minusSeconds(120));
    mvc.perform(get("/api/me").header("Authorization", "Bearer " + expired)).andExpect(status().isUnauthorized());
  }

  @Test
  void adminEndpoint_requiresRoleAdmin_viaRawTokens() throws Exception {
    mvc.perform(delete("/api/admin/users/1").header("Authorization", bearer(SECRET, "ada", List.of("ADMIN"))))
        .andExpect(status().isNoContent());
    mvc.perform(delete("/api/admin/users/1").header("Authorization", bearer(SECRET, "bob", List.of("USER"))))
        .andExpect(status().isForbidden());
  }

  @Test
  void adminEndpoint_requiresRoleAdmin_viaJwtPostProcessor() throws Exception {
    mvc.perform(delete("/api/admin/users/1").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"))))
        .andExpect(status().isNoContent());
    mvc.perform(delete("/api/admin/users/1").with(jwt().authorities(new SimpleGrantedAuthority("ROLE_USER"))))
        .andExpect(status().isForbidden());
  }
}
