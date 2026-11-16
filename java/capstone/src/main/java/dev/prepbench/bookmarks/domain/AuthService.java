package dev.prepbench.bookmarks.domain;

import dev.prepbench.bookmarks.persistence.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

  private final UserRepository users;
  private final PasswordEncoder passwordEncoder;

  public AuthService(UserRepository users, PasswordEncoder passwordEncoder) {
    this.users = users;
    this.passwordEncoder = passwordEncoder;
  }

  @Transactional
  public User register(String email, String rawPassword) {
    String normalized = email.trim().toLowerCase();
    if (users.existsByEmailIgnoreCase(normalized)) {
      throw new EmailAlreadyUsedException(normalized);
    }
    return users.save(new User(normalized, passwordEncoder.encode(rawPassword)));
  }

  @Transactional(readOnly = true)
  public User authenticate(String email, String rawPassword) {
    return users
        .findByEmailIgnoreCase(email.trim())
        .filter(user -> passwordEncoder.matches(rawPassword, user.getPasswordHash()))
        .orElseThrow(InvalidCredentialsException::new);
  }
}
