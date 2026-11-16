package prepbench.week3;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.TestPropertySource;
import prepbench.week3.DiWiring.EmailNotifier;
import prepbench.week3.DiWiring.NotificationProps;
import prepbench.week3.DiWiring.NotificationService;
import prepbench.week3.DiWiring.Notifier;
import prepbench.week3.DiWiring.SmsNotifier;

@SpringBootTest(classes = DiWiring.Config.class, webEnvironment = SpringBootTest.WebEnvironment.NONE)
@TestPropertySource(
    properties = {
      "notify.from=PrepBench",
      "notify.max-retries=3",
      "notify.timeout=2500ms",
      "notify.admin-emails=ops@example.com,oncall@example.com"
    })
class DiWiringTest {

  @Autowired Notifier defaultNotifier;
  @Autowired @Qualifier("sms") Notifier smsNotifier;
  @Autowired Map<String, Notifier> allNotifiers;
  @Autowired NotificationProps props;
  @Autowired NotificationService service;

  @Test
  void primaryWinsWhenInjectingTheInterface() {
    assertThat(defaultNotifier).isInstanceOf(EmailNotifier.class);
  }

  @Test
  void qualifierSelectsTheSmsImplementation() {
    assertThat(smsNotifier).isInstanceOf(SmsNotifier.class);
    assertThat(allNotifiers).hasSize(2).containsKey("sms");
  }

  @Test
  void configurationPropertiesAreBoundWithRelaxedNames() {
    assertThat(props.from()).isEqualTo("PrepBench");
    assertThat(props.maxRetries()).isEqualTo(3);
    assertThat(props.timeout()).isEqualTo(Duration.ofMillis(2500));
    assertThat(props.adminEmails()).containsExactly("ops@example.com", "oncall@example.com");
  }

  @Test
  void serviceRoutesByUrgency() {
    assertThat(service.notify("ada", "hi", false)).isEqualTo("email:ada:[PrepBench] hi");
    assertThat(service.notify("ada", "hi", true)).isEqualTo("sms:ada:[PrepBench] hi");
    assertThat(service.alertAdmins("down"))
        .containsExactly("email:ops@example.com:down", "email:oncall@example.com:down");
  }
}
