package prepbench.week3;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.math.BigDecimal;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.security.servlet.SecurityAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import prepbench.week3.ValidationAndErrors.Budget;
import prepbench.week3.ValidationAndErrors.CreateProjectRequest;

@WebMvcTest(excludeAutoConfiguration = SecurityAutoConfiguration.class)
class ValidationAndErrorsTest {

  @Configuration
  @Import({ValidationAndErrors.ProjectsController.class, ValidationAndErrors.ValidationAdvice.class})
  static class Ctx {}

  @Autowired MockMvc mvc;

  private static final String VALID =
      """
      {"name":"PrepBench","slug":"prep-bench-2","ownerEmail":"ada@example.com","maxMembers":10,
       "budget":{"amount":"100.00","currency":"USD"}}
      """;

  @Test
  void validRequest_isCreated() throws Exception {
    mvc.perform(post("/api/projects").contentType(MediaType.APPLICATION_JSON).content(VALID))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.slug").value("prep-bench-2"));
  }

  @Test
  void slugConstraint_standalone() {
    Validator validator = Validation.buildDefaultValidatorFactory().getValidator();
    Budget budget = new Budget(BigDecimal.ONE, "USD");

    for (String ok : new String[] {"abc", "a-1", "prep-bench-2", "x".repeat(40)}) {
      assertThat(validator.validate(new CreateProjectRequest("n", ok, "a@b.co", 1, budget)))
          .as("slug '%s' should be valid", ok)
          .isEmpty();
    }
    for (String bad : new String[] {"ab", "-abc", "abc-", "Ab-c", "a b", "a--b", "x".repeat(41)}) {
      Set<ConstraintViolation<CreateProjectRequest>> violations =
          validator.validate(new CreateProjectRequest("n", bad, "a@b.co", 1, budget));
      assertThat(violations).as("slug '%s' should be invalid", bad).hasSize(1);
      ConstraintViolation<CreateProjectRequest> v = violations.iterator().next();
      assertThat(v.getPropertyPath().toString()).isEqualTo("slug");
      assertThat(v.getMessage()).isEqualTo("must be a URL-friendly slug (lowercase letters, digits, hyphens)");
    }
    assertThat(validator.validate(new CreateProjectRequest("n", null, "a@b.co", 1, budget)))
        .as("null slug: @NotNull, not @Slug, must complain")
        .hasSize(1);
  }

  @Test
  void invalidRequest_isProblemDetailWithSortedFieldErrors() throws Exception {
    String body =
        """
        {"name":"","slug":"Bad Slug","ownerEmail":"not-an-email","maxMembers":0,
         "budget":{"amount":"-5","currency":"usd"}}
        """;

    mvc.perform(post("/api/projects").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.status").value(400))
        .andExpect(jsonPath("$.title").value("Validation failed"))
        .andExpect(jsonPath("$.instance").value("/api/projects"))
        .andExpect(jsonPath("$.errors", hasSize(6)))
        .andExpect(
            jsonPath("$.errors[*].field",
                containsInAnyOrder("budget.amount", "budget.currency", "maxMembers", "name", "ownerEmail", "slug")))
        .andExpect(jsonPath("$.errors[0].field").value("budget.amount"))
        .andExpect(jsonPath("$.errors[5].field").value("slug"))
        .andExpect(jsonPath("$.errors[5].message")
            .value("must be a URL-friendly slug (lowercase letters, digits, hyphens)"));
  }

  @Test
  void missingNestedObject_isAllowed_butNullSlugIsNot() throws Exception {
    String body = "{\"name\":\"n\",\"ownerEmail\":\"a@b.co\",\"maxMembers\":1}";

    mvc.perform(post("/api/projects").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.errors", hasSize(1)))
        .andExpect(jsonPath("$.errors[0].field").value("slug"));
  }

  @Test
  void malformedJson_isAProblemWithoutErrors() throws Exception {
    mvc.perform(post("/api/projects").contentType(MediaType.APPLICATION_JSON).content("{\"name\": "))
        .andExpect(status().isBadRequest())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
        .andExpect(jsonPath("$.title").value("Malformed request"))
        .andExpect(jsonPath("$.errors").doesNotExist());
  }
}
