package prepbench.week3;

import static org.assertj.core.api.Assertions.assertThat;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import prepbench.week3.JacksonMapping.BankTransfer;
import prepbench.week3.JacksonMapping.Card;
import prepbench.week3.JacksonMapping.Customer;

class JacksonMappingTest {

  private static final String PAYLOAD =
      """
      {"id":"c1","full_name":"Ada Lovelace","dob":"1990-05-01","created_at":"2024-01-02T03:04:05Z",
       "nickname":null,
       "payment_methods":[{"type":"card","last4":"4242","expiry":"2027-12"},
                          {"type":"bank_transfer","iban":"GB33BUKB20201555555555"}],
       "loyalty_tier":"gold"}
      """;

  private final ObjectMapper mapper = JacksonMapping.mapper();

  @Test
  void deserialises_snakeCase_dates_and_ignoresUnknownFields() throws Exception {
    Customer c = mapper.readValue(PAYLOAD, Customer.class);

    assertThat(c.id()).isEqualTo("c1");
    assertThat(c.fullName()).isEqualTo("Ada Lovelace");
    assertThat(c.birthDate()).isEqualTo(LocalDate.of(1990, 5, 1));
    assertThat(c.createdAt()).isEqualTo(Instant.parse("2024-01-02T03:04:05Z"));
    assertThat(c.nickname()).isNull();
  }

  @Test
  void deserialises_polymorphicPaymentMethods() throws Exception {
    Customer c = mapper.readValue(PAYLOAD, Customer.class);

    assertThat(c.paymentMethods())
        .containsExactly(new Card("4242", "2027-12"), new BankTransfer("GB33BUKB20201555555555"));
  }

  @Test
  void serialises_isoDates_snakeCase_discriminator_andOmitsNulls() throws Exception {
    Customer c =
        new Customer(
            "c2",
            "Grace Hopper",
            LocalDate.of(1906, 12, 9),
            Instant.parse("2024-06-01T00:00:00Z"),
            null,
            List.of(new Card("1111", "2030-01")));

    JsonNode json = mapper.readTree(mapper.writeValueAsString(c));

    assertThat(json.get("full_name").asText()).isEqualTo("Grace Hopper");
    assertThat(json.has("fullName")).isFalse();
    assertThat(json.get("dob").asText()).isEqualTo("1906-12-09");
    assertThat(json.get("created_at").isTextual()).as("Instant must be an ISO string, not a timestamp").isTrue();
    assertThat(json.get("created_at").asText()).isEqualTo("2024-06-01T00:00:00Z");
    assertThat(json.has("nickname")).as("nulls omitted").isFalse();
    assertThat(json.get("payment_methods").get(0).get("type").asText()).isEqualTo("card");
    assertThat(json.get("payment_methods").get(0).get("last4").asText()).isEqualTo("1111");
  }

  @Test
  void roundTrip_isLossless() throws Exception {
    Customer original = mapper.readValue(PAYLOAD, Customer.class);
    String json = mapper.writeValueAsString(original);
    Customer again = mapper.readValue(json, Customer.class);

    assertThat(again).isEqualTo(original);
    assertThat(again.paymentMethods()).hasSize(2).hasOnlyElementsOfTypes(Card.class, BankTransfer.class);
  }
}
