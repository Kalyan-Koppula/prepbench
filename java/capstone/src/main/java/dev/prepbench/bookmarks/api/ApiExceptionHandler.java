package dev.prepbench.bookmarks.api;

import dev.prepbench.bookmarks.domain.EmailAlreadyUsedException;
import dev.prepbench.bookmarks.domain.InvalidCredentialsException;
import dev.prepbench.bookmarks.domain.NotFoundException;
import java.util.Comparator;
import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * One error shape for the whole API: RFC 9457 Problem Details. Extending {@link ResponseEntityExceptionHandler}
 * gives every Spring MVC exception (malformed JSON, unsupported media type, ...) a ProblemDetail body too.
 */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

  public record FieldError(String field, String message) {}

  @ExceptionHandler(NotFoundException.class)
  ProblemDetail notFound(NotFoundException e) {
    return problem(HttpStatus.NOT_FOUND, "Not Found", e.getMessage());
  }

  @ExceptionHandler(EmailAlreadyUsedException.class)
  ProblemDetail conflict(EmailAlreadyUsedException e) {
    return problem(HttpStatus.CONFLICT, "Conflict", e.getMessage());
  }

  @ExceptionHandler(InvalidCredentialsException.class)
  ProblemDetail unauthorized(InvalidCredentialsException e) {
    return problem(HttpStatus.UNAUTHORIZED, "Unauthorized", e.getMessage());
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    ProblemDetail problem = problem(HttpStatus.BAD_REQUEST, "Validation failed", "Request body failed validation");
    List<FieldError> errors =
        ex.getBindingResult().getFieldErrors().stream()
            .map(fe -> new FieldError(fe.getField(), fe.getDefaultMessage()))
            .sorted(Comparator.comparing(FieldError::field))
            .toList();
    problem.setProperty("errors", errors);
    return ResponseEntity.status(status).headers(headers).body(problem);
  }

  private static ProblemDetail problem(HttpStatus status, String title, String detail) {
    ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
    problem.setTitle(title);
    return problem;
  }
}
