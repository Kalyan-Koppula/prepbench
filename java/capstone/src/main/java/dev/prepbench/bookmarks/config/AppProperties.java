package dev.prepbench.bookmarks.config;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** {@code app.*} settings. Fails fast at startup if the JWT secret is missing or too short for HS256. */
@ConfigurationProperties(prefix = "app")
@Validated
public record AppProperties(Jwt jwt) {

  public record Jwt(@NotBlank @Size(min = 32) String secret, Duration ttl) {}
}
