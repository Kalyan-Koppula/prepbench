package prepbench.week3;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSubTypes;
import com.fasterxml.jackson.annotation.JsonTypeInfo;
import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.PropertyNamingStrategies;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.databind.json.JsonMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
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
    return JsonMapper.builder()
        .addModule(new JavaTimeModule())
        .propertyNamingStrategy(PropertyNamingStrategies.SNAKE_CASE)
        .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
        .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS)
        .serializationInclusion(JsonInclude.Include.NON_NULL)
        .build();
  }

  public record Customer(
      String id,
      String fullName,
      @JsonProperty("dob") LocalDate birthDate,
      Instant createdAt,
      String nickname,
      List<PaymentMethod> paymentMethods) {}

  @JsonTypeInfo(use = JsonTypeInfo.Id.NAME, property = "type")
  @JsonSubTypes({
    @JsonSubTypes.Type(value = Card.class, name = "card"),
    @JsonSubTypes.Type(value = BankTransfer.class, name = "bank_transfer")
  })
  public sealed interface PaymentMethod permits Card, BankTransfer {}

  public record Card(String last4, String expiry) implements PaymentMethod {}

  public record BankTransfer(String iban) implements PaymentMethod {}
}
