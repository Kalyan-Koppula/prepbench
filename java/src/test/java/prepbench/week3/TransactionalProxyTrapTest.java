package prepbench.week3;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import prepbench.week3.TransactionalProxyTrap.AuditService;

@SpringBootTest(classes = TransactionalProxyTrap.Config.class, webEnvironment = SpringBootTest.WebEnvironment.NONE)
class TransactionalProxyTrapTest {

  @Autowired AuditService service;
  @Autowired JdbcTemplate jdbc;
  @Autowired PlatformTransactionManager txManager;

  @BeforeEach
  void schema() {
    jdbc.execute(
        "CREATE TABLE IF NOT EXISTS audit_log (id IDENTITY PRIMARY KEY, event VARCHAR(100) NOT NULL, in_tx BOOLEAN NOT NULL)");
    jdbc.update("DELETE FROM audit_log");
  }

  private List<Map<String, Object>> rows() {
    return jdbc.queryForList("SELECT event, in_tx FROM audit_log ORDER BY id");
  }

  @Test
  void eachRecordRunsInsideATransaction() {
    int failed = service.recordAll(List.of("login", "logout"));

    assertThat(failed).isZero();
    assertThat(rows())
        .extracting(r -> r.get("EVENT"), r -> r.get("IN_TX"))
        .containsExactly(org.assertj.core.groups.Tuple.tuple("login", true), org.assertj.core.groups.Tuple.tuple("logout", true));
  }

  @Test
  void poisonEventIsRolledBack_othersCommit() {
    int failed = service.recordAll(List.of("a", "bad-b", "c"));

    assertThat(failed).isEqualTo(1);
    assertThat(rows()).extracting(r -> r.get("EVENT")).containsExactly("a", "c");
  }

  @Test
  void checkedRejectionIsRolledBackToo() {
    int failed = service.recordAll(List.of("reject-x", "ok"));

    assertThat(failed).isEqualTo(1);
    assertThat(rows()).extracting(r -> r.get("EVENT")).containsExactly("ok");
  }

  @Test
  void joinsAnOuterTransaction_soRollbackOnlyDiscardsEverything() {
    TransactionTemplate tx = new TransactionTemplate(txManager);
    tx.executeWithoutResult(
        status -> {
          assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isTrue();
          service.recordAll(List.of("inner-1", "inner-2"));
          status.setRollbackOnly();
        });

    assertThat(rows()).isEmpty();
    assertThat(TransactionSynchronizationManager.isActualTransactionActive()).isFalse();
  }
}
