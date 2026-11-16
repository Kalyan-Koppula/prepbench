package prepbench.week3;

import jakarta.validation.Constraint;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import jakarta.validation.Payload;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.math.BigDecimal;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Validation and a consistent error body. Build a custom {@link Slug} constraint (3–40 chars of
 * {@code [a-z0-9-]}, no leading/trailing hyphen, null is valid: pair with {@code @NotNull} when required),
 * annotate {@link CreateProjectRequest} (name not blank and at most 60 chars, slug not null and a
 * {@code @Slug}, ownerEmail a well-formed email, maxMembers 1..50, nested {@code budget} validated:
 * positive amount, 3-letter upper-case currency), validate it in {@link ProjectsController}, and make
 * {@link ValidationAdvice} turn {@code MethodArgumentNotValidException} into a 400
 * {@code application/problem+json} {@code ProblemDetail} titled {@code "Validation failed"} whose
 * {@code errors} property lists {@code {field, message}} objects sorted by field (nested fields use dotted
 * paths like {@code budget.amount}). Malformed JSON ({@code HttpMessageNotReadableException}) becomes a 400
 * problem titled {@code "Malformed request"} with no {@code errors}.
 *
 * <p>Interview angle: where Bean Validation runs (binding → validation → handler), {@code @Valid} vs
 * {@code @Validated} (groups, cascading, method validation), and why clients want one error shape.
 */
public final class ValidationAndErrors {

  private ValidationAndErrors() {}

  @Constraint(validatedBy = SlugValidator.class)
  @Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
  @Retention(RetentionPolicy.RUNTIME)
  public @interface Slug {
    String message() default "must be a URL-friendly slug (lowercase letters, digits, hyphens)";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
  }

  public static class SlugValidator implements ConstraintValidator<Slug, String> {
    private static final java.util.regex.Pattern SLUG = java.util.regex.Pattern.compile("[a-z0-9]+(-[a-z0-9]+)*");

    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
      if (value == null) {
        return true;
      }
      return value.length() >= 3 && value.length() <= 40 && SLUG.matcher(value).matches();
    }
  }

  public record Budget(@NotNull @Positive BigDecimal amount, @NotNull @Pattern(regexp = "[A-Z]{3}") String currency) {}

  public record CreateProjectRequest(
      @NotBlank @Size(max = 60) String name,
      @NotNull @Slug String slug,
      @NotBlank @Email String ownerEmail,
      @Min(1) @Max(50) int maxMembers,
      @Valid Budget budget) {}

  public record FieldError(String field, String message) {}

  @RestController
  @RequestMapping("/api/projects")
  public static class ProjectsController {
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, String> create(@Valid @RequestBody CreateProjectRequest request) {
      return Map.of("slug", request.slug());
    }
  }

  @RestControllerAdvice(assignableTypes = ProjectsController.class)
  public static class ValidationAdvice {

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail invalid(MethodArgumentNotValidException e) {
      ProblemDetail problem =
          ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request body failed validation");
      problem.setTitle("Validation failed");
      List<FieldError> errors =
          e.getBindingResult().getFieldErrors().stream()
              .map(fe -> new FieldError(fe.getField(), fe.getDefaultMessage()))
              .toList();
      problem.setProperty("errors", sorted(errors));
      return problem;
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ProblemDetail unreadable(HttpMessageNotReadableException e) {
      ProblemDetail problem =
          ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request body is not valid JSON");
      problem.setTitle("Malformed request");
      return problem;
    }

    /** Helper you may use: sorts errors by field so the body is deterministic. */
    static List<FieldError> sorted(List<FieldError> errors) {
      return errors.stream().sorted(Comparator.comparing(FieldError::field)).toList();
    }
  }
}
