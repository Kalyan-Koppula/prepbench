package prepbench.week3;

import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;

/**
 * Dependency injection wiring. Two {@link Notifier} implementations exist; {@link NotificationService} needs
 * the default one for normal messages and the SMS one for urgent messages, and reads its settings from a
 * {@code notify.*} configuration-properties record.
 *
 * <p>Build: make {@link EmailNotifier} the {@code @Primary} {@code @Component}, expose {@link SmsNotifier}
 * under the qualifier {@code "sms"}, give {@link NotificationService} a constructor-injected
 * ({@code Notifier primary, @Qualifier("sms") Notifier sms, NotificationProps props}) and bind
 * {@link NotificationProps} (prefix {@code notify}) with {@code @EnableConfigurationProperties} on {@link Config}.
 * The component scan on {@link Config} is deliberately narrowed to this file so other exercises don't leak in.
 *
 * <p>Interview angle: constructor vs field injection, what happens with two beans of one type
 * (NoUniqueBeanDefinitionException) and the three ways out: {@code @Primary}, {@code @Qualifier}, injecting a
 * {@code Map<String, Notifier>}. Why {@code @ConfigurationProperties} beats scattered {@code @Value}.
 */
public final class DiWiring {

  private DiWiring() {}

  public interface Notifier {
    /** Returns a delivery log line, e.g. {@code "email:ops@example.com:hello"}. */
    String send(String to, String message);
  }

  @Component
  @Primary
  public static class EmailNotifier implements Notifier {
    @Override
    public String send(String to, String message) {
      return "email:" + to + ":" + message;
    }
  }

  @Component("sms")
  public static class SmsNotifier implements Notifier {
    @Override
    public String send(String to, String message) {
      return "sms:" + to + ":" + message;
    }
  }

  /** Bound from {@code notify.from}, {@code notify.max-retries}, {@code notify.timeout}, {@code notify.admin-emails}. */
  @ConfigurationProperties(prefix = "notify")
  public record NotificationProps(String from, int maxRetries, Duration timeout, List<String> adminEmails) {}

  @Service
  public static class NotificationService {
    private final Notifier primary;
    private final Notifier sms;
    private final NotificationProps props;

    public NotificationService(Notifier primary, @Qualifier("sms") Notifier sms, NotificationProps props) {
      this.primary = primary;
      this.sms = sms;
      this.props = props;
    }

    /** Urgent messages go by SMS, everything else by the primary channel; both prefixed with the sender. */
    public String notify(String to, String message, boolean urgent) {
      Notifier channel = urgent ? sms : primary;
      return channel.send(to, "[" + props.from() + "] " + message);
    }

    /** Sends the message to every configured admin by the primary channel. */
    public List<String> alertAdmins(String message) {
      return props.adminEmails().stream().map(admin -> primary.send(admin, message)).toList();
    }
  }

  @Configuration
  @EnableConfigurationProperties(NotificationProps.class)
  @ComponentScan(
      basePackageClasses = DiWiring.class,
      excludeFilters = @ComponentScan.Filter(type = FilterType.REGEX, pattern = "prepbench\\.week3\\.(?!DiWiring\\$).*"))
  public static class Config {}
}
