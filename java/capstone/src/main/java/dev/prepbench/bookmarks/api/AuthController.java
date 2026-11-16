package dev.prepbench.bookmarks.api;

import dev.prepbench.bookmarks.domain.AuthService;
import dev.prepbench.bookmarks.domain.User;
import dev.prepbench.bookmarks.security.TokenService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
public class AuthController {

  public record Credentials(@NotBlank @Email String email, @NotBlank @Size(min = 8, max = 72) String password) {}

  public record UserResponse(long id, String email) {}

  public record TokenResponse(String token, Instant expiresAt) {}

  private final AuthService auth;
  private final TokenService tokens;

  public AuthController(AuthService auth, TokenService tokens) {
    this.auth = auth;
    this.tokens = tokens;
  }

  @PostMapping("/register")
  @ResponseStatus(HttpStatus.CREATED)
  public UserResponse register(@Valid @RequestBody Credentials body) {
    User user = auth.register(body.email(), body.password());
    return new UserResponse(user.getId(), user.getEmail());
  }

  @PostMapping("/login")
  public TokenResponse login(@Valid @RequestBody Credentials body) {
    User user = auth.authenticate(body.email(), body.password());
    TokenService.IssuedToken issued = tokens.issue(user);
    return new TokenResponse(issued.token(), issued.expiresAt());
  }
}
