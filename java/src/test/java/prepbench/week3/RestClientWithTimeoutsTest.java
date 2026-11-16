package prepbench.week3;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withResourceNotFound;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;
import java.time.Duration;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.Timeout;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import prepbench.week3.RestClientWithTimeouts.Coordinates;
import prepbench.week3.RestClientWithTimeouts.GeoClient;
import prepbench.week3.RestClientWithTimeouts.GeoClientException;
import prepbench.week3.RestClientWithTimeouts.GeoUpstreamException;
import prepbench.week3.RestClientWithTimeouts.PostcodeNotFoundException;

class RestClientWithTimeoutsTest {

  private static final String BASE = "https://geo.test";
  private static final String BODY = "{\"postcode\":\"SW1A 1AA\",\"latitude\":51.501,\"longitude\":-0.1416}";

  private MockRestServiceServer server;
  private GeoClient client;

  @BeforeEach
  void setUp() {
    RestClient.Builder builder = RestClient.builder();
    server = MockRestServiceServer.bindTo(builder).build();
    client = new GeoClient(builder, BASE);
  }

  @Test
  void lookup_mapsJsonToCoordinates_andEncodesThePath() {
    server
        .expect(requestTo(BASE + "/postcodes/SW1A%201AA"))
        .andExpect(method(HttpMethod.GET))
        .andRespond(withSuccess(BODY, MediaType.APPLICATION_JSON));

    assertThat(client.lookup("SW1A 1AA")).isEqualTo(new Coordinates("SW1A 1AA", 51.501, -0.1416));
    server.verify();
  }

  @Test
  void notFound_becomesDomainException_withoutRetry() {
    server.expect(requestTo(BASE + "/postcodes/ZZ1")).andRespond(withResourceNotFound());

    assertThatThrownBy(() -> client.lookup("ZZ1"))
        .isInstanceOf(PostcodeNotFoundException.class)
        .hasMessageContaining("ZZ1");
    server.verify();
  }

  @Test
  void otherClientErrors_carryTheStatus_andAreNotRetried() {
    server.expect(requestTo(BASE + "/postcodes/X")).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

    assertThatThrownBy(() -> client.lookup("X"))
        .isInstanceOf(GeoClientException.class)
        .extracting(e -> ((GeoClientException) e).status())
        .isEqualTo(429);
    server.verify();
  }

  @Test
  void serverError_isRetriedOnce_thenSucceeds() {
    server.expect(requestTo(BASE + "/postcodes/E1")).andRespond(withServerError());
    server.expect(requestTo(BASE + "/postcodes/E1")).andRespond(withSuccess(BODY, MediaType.APPLICATION_JSON));

    assertThat(client.lookup("E1").latitude()).isEqualTo(51.501);
    server.verify();
  }

  @Test
  void twoServerErrors_giveUp_withCause() {
    server.expect(requestTo(BASE + "/postcodes/E2")).andRespond(withStatus(HttpStatus.BAD_GATEWAY));
    server.expect(requestTo(BASE + "/postcodes/E2")).andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));

    assertThatThrownBy(() -> client.lookup("E2"))
        .isInstanceOf(GeoUpstreamException.class)
        .hasCauseInstanceOf(org.springframework.web.client.HttpServerErrorException.class);
    server.verify();
  }

  @Test
  @Timeout(10)
  void readTimeout_isEnforced_andRetriedOnce() throws Exception {
    ExecutorService executor = Executors.newCachedThreadPool();
    HttpServer slow = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
    slow.setExecutor(executor);
    int hits[] = {0};
    slow.createContext(
        "/postcodes",
        exchange -> {
          hits[0]++;
          try {
            Thread.sleep(1500);
          } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
          }
          exchange.sendResponseHeaders(200, -1);
          exchange.close();
        });
    slow.start();
    try {
      GeoClient slowClient =
          new GeoClient(
              RestClientWithTimeouts.builderWithTimeouts(Duration.ofMillis(500), Duration.ofMillis(200)),
              "http://127.0.0.1:" + slow.getAddress().getPort());

      long start = System.nanoTime();
      assertThatThrownBy(() -> slowClient.lookup("SLOW"))
          .isInstanceOf(GeoUpstreamException.class)
          .hasCauseInstanceOf(ResourceAccessException.class);
      long elapsedMs = (System.nanoTime() - start) / 1_000_000;

      assertThat(elapsedMs).as("two attempts of ~200ms each, not 2 x 1500ms").isLessThan(1400);
      assertThat(hits[0]).isEqualTo(GeoClient.MAX_ATTEMPTS);
    } finally {
      slow.stop(0);
      executor.shutdownNow();
    }
  }
}
