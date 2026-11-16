package prepbench.week3;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

/**
 * Jackson mapping: configure an {@link ObjectMapper} and annotate the records below so this payload round-trips:
 *
 * <pre>{"id":"c1","full_name":"Ada","dob":"1990-05-01","created_at":"2024-01-02T03:04:05Z","nickname":null,
 *  "payment_methods":[{"type":"card","last4":"4242","expiry":"2027-12"},{"type":"bank_transfer","iban":"GB..."}],
 *  "loyalty_tier":"gold"}</pre>
 *
 * <p>Constraints: snake_case property names via a naming strategy (not one {@code @JsonProperty} per field),
 * {@code birthDate} is called {@code dob} on the wire, {@link Instant}/{@link LocalDate} serialise as ISO-8601
 * strings, unknown properties ({@code loyalty_tier}) are ignored, null fields are omitted on output, and
 * {@link PaymentMethod} is polymorphic on a {@code type} discriminator.
 *
 * <p>Interview angle: "Why did my Instant come out as a number / why did an extra field 500?" Jackson defaults
 * (timestamps, fail-on-unknown) and how Boot's auto-configured mapper differs from {@code new ObjectMapper()}.
 */
public final class JacksonMapping {

  private JacksonMapping() {}

  /** The configured mapper used by every test. */
  public static ObjectMapper mapper() {
    // TODO: JsonMapper.builder() with JavaTimeModule, SNAKE_CASE naming, FAIL_ON_UNKNOWN_PROPERTIES off,
    // WRITE_DATES_AS_TIMESTAMPS off, NON_NULL inclusion.
    throw new UnsupportedOperationException("TODO");
  }

  // TODO: annotate for the "dob" name.
  public record Customer(
      String id,
      String fullName,
      LocalDate birthDate,
      Instant createdAt,
      String nickname,
      List<PaymentMethod> paymentMethods) {}

  // TODO: @JsonTypeInfo + @JsonSubTypes so "type":"card" and "type":"bank_transfer" pick the right record.
  public sealed interface PaymentMethod permits Card, BankTransfer {}

  public record Card(String last4, String expiry) implements PaymentMethod {}

  public record BankTransfer(String iban) implements PaymentMethod {}
}
