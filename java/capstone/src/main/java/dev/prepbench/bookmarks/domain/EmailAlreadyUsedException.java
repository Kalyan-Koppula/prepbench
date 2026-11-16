package dev.prepbench.bookmarks.domain;

public class EmailAlreadyUsedException extends RuntimeException {
  public EmailAlreadyUsedException(String email) {
    super("Email already registered: " + email);
  }
}
