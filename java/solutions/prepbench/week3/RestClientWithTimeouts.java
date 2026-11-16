package prepbench.week3;

import java.time.Duration;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.HttpServerErrorException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;

/**
 * An outbound HTTP client done properly with Spring's {@link RestClient}. {@link GeoClient#lookup} calls
 * {@code GET {baseUrl}/postcodes/{postcode}} and maps the JSON {@code {"postcode":..,"latitude":..,
 * "longitude":..}} to {@link Coordinates}.
 *
 * <p>Rules: 404 → {@link PostcodeNotFoundException}; any other 4xx → {@link GeoClientException} carrying the
 * status code, never retried; 5xx and I/O failures (timeouts, connection refused: Spring's
 * {@code ResourceAccessException}) are retried once, then surfaced as {@link GeoUpstreamException} with the
 * cause attached. {@link #builderWithTimeouts} returns a {@code RestClient.Builder} whose request factory
 * enforces the given connect and read timeouts. The client must be built from the builder it is given so the
 * test can bind {@code MockRestServiceServer} to it.
 *
 * <p>Interview angle: why every outbound call needs a timeout, which failures are safe to retry (idempotent
 * GET, 5xx, I/O) and which are not (4xx), and why you translate transport errors into domain exceptions.
 */
public final class RestClientWithTimeouts {

  private RestClientWithTimeouts() {}

  public record Coordinates(String postcode, double latitude, double longitude) {}

  public static class PostcodeNotFoundException extends RuntimeException {
    public PostcodeNotFoundException(String postcode) {
      super("Unknown postcode: " + postcode);
    }
  }

  public static class GeoClientException extends RuntimeException {
    private final int status;

    public GeoClientException(int status, String message) {
      super(message);
      this.status = status;
    }

    public int status() {
      return status;
    }
  }

  public static class GeoUpstreamException extends RuntimeException {
    public GeoUpstreamException(String message, Throwable cause) {
      super(message, cause);
    }
  }

  /** A builder whose requests time out: connect after {@code connect}, read after {@code read}. */
  public static RestClient.Builder builderWithTimeouts(Duration connect, Duration read) {
    SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
    factory.setConnectTimeout(connect);
    factory.setReadTimeout(read);
    return RestClient.builder().requestFactory(factory);
  }

  public static final class GeoClient {
    public static final int MAX_ATTEMPTS = 2;

    private final RestClient client;

    public GeoClient(RestClient.Builder builder, String baseUrl) {
      this.client = builder.baseUrl(baseUrl).build();
    }

    public Coordinates lookup(String postcode) {
      RuntimeException last = null;
      for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
        try {
          return client
              .get()
              .uri("/postcodes/{postcode}", postcode)
              .retrieve()
              .onStatus(
                  HttpStatusCode::is4xxClientError,
                  (request, response) -> {
                    int status = response.getStatusCode().value();
                    if (status == 404) {
                      throw new PostcodeNotFoundException(postcode);
                    }
                    throw new GeoClientException(status, "Geo lookup rejected with HTTP " + status);
                  })
              .body(Coordinates.class);
        } catch (HttpServerErrorException | ResourceAccessException e) {
          last = e;
        }
      }
      throw new GeoUpstreamException("Geo lookup failed after " + MAX_ATTEMPTS + " attempts", last);
    }
  }
}
