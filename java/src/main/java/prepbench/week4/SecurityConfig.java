package prepbench.week4;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Stateless JWT security for an API. Build the {@link SecurityFilterChain}: CSRF off (no cookies, no
 * sessions), {@code SessionCreationPolicy.STATELESS}, {@code GET /actuator/health} and {@code POST
 * /auth/login} public, everything else authenticated, and an OAuth2 resource server that validates HS256
 * tokens with the {@link JwtDecoder} built from {@code app.jwt.secret}
 * ({@code NimbusJwtDecoder.withSecretKey(...).macAlgorithm(HS256)}). Map the {@code roles} claim (a list such
 * as {@code ["USER","ADMIN"]}) to {@code ROLE_*} authorities with a {@link JwtAuthenticationConverter}, enable
 * method security, and protect {@link DemoController#deleteUser} with {@code @PreAuthorize("hasRole('ADMIN')")}.
 *
 * <p>Expected responses: missing/invalid/expired token → 401 with a {@code WWW-Authenticate: Bearer} header;
 * authenticated but not ADMIN on the delete → 403; no {@code Set-Cookie} ever.
 *
 * <p>Interview angle: filter chain order, why stateless APIs disable CSRF, 401 vs 403, where role mapping
 * happens, symmetric (HS256) vs asymmetric (RS256) signing and why the latter wins across services.
 */
@Configuration
@EnableWebSecurity
// TODO: @EnableMethodSecurity
public class SecurityConfig {

  @Bean
  SecurityFilterChain filterChain(HttpSecurity http, JwtDecoder decoder, JwtAuthenticationConverter converter)
      throws Exception {
    // TODO
    throw new UnsupportedOperationException("TODO");
  }

  @Bean
  JwtDecoder jwtDecoder(@Value("${app.jwt.secret}") String secret) {
    // TODO: NimbusJwtDecoder.withSecretKey(new SecretKeySpec(secret.getBytes(UTF_8), "HmacSHA256")).macAlgorithm(HS256)
    throw new UnsupportedOperationException("TODO");
  }

  @Bean
  JwtAuthenticationConverter jwtAuthenticationConverter() {
    // TODO: JwtGrantedAuthoritiesConverter with claim "roles" and prefix "ROLE_"
    throw new UnsupportedOperationException("TODO");
  }

  /** Given: endpoints the test hits. {@code /actuator/health} stands in for Actuator's real endpoint. */
  @RestController
  public static class DemoController {

    @GetMapping("/actuator/health")
    public Map<String, String> health() {
      return Map.of("status", "UP");
    }

    @PostMapping("/auth/login")
    public Map<String, String> login() {
      return Map.of("token", "issued-elsewhere");
    }

    @GetMapping("/api/me")
    public Map<String, Object> me(@AuthenticationPrincipal Jwt jwt, org.springframework.security.core.Authentication auth) {
      List<String> authorities = auth.getAuthorities().stream().map(Object::toString).sorted().toList();
      return Map.of("name", jwt.getSubject(), "roles", authorities);
    }

    @DeleteMapping("/api/admin/users/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    // TODO: @PreAuthorize("hasRole('ADMIN')")
    public void deleteUser(@PathVariable long id) {}
  }
}
