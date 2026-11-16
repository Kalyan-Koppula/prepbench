package prepbench.week3;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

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

  // TODO: make this a Bean Validation constraint: @Constraint(validatedBy = SlugValidator.class),
  // @Target({FIELD, PARAMETER, RECORD_COMPONENT}), @Retention(RUNTIME), plus message/groups/payload.
  @Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
  @Retention(RetentionPolicy.RUNTIME)
  public @interface Slug {
    String message() default "must be a URL-friendly slug (lowercase letters, digits, hyphens)";
  }

  public static class SlugValidator implements ConstraintValidator<Slug, String> {
    @Override
    public boolean isValid(String value, ConstraintValidatorContext context) {
      // TODO: null is valid; otherwise 3..40 chars matching [a-z0-9-]+ with no leading/trailing '-'
      return true;
    }
  }

  public record Budget(BigDecimal amount, String currency) {}

  // TODO: constraints
  public record CreateProjectRequest(
      String name, String slug, String ownerEmail, int maxMembers, Budget budget) {}

  public record FieldError(String field, String message) {}

  @RestController
  @RequestMapping("/api/projects")
  public static class ProjectsController {
    @PostMapping
    @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
    public Map<String, String> create(@RequestBody CreateProjectRequest request) { // TODO: @Valid
      return Map.of("slug", request.slug());
    }
  }

  // TODO: @RestControllerAdvice with handlers for MethodArgumentNotValidException and
  // HttpMessageNotReadableException returning ProblemDetail.
  public static class ValidationAdvice {
    /** Helper you may use: sorts errors by field so the body is deterministic. */
    static List<FieldError> sorted(List<FieldError> errors) {
      return errors.stream().sorted(java.util.Comparator.comparing(FieldError::field)).toList();
    }
  }
}
