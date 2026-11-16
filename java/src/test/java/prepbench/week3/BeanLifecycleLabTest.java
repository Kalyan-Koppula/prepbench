package prepbench.week3;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import prepbench.week3.BeanLifecycleLab.ConnectionPool;
import prepbench.week3.BeanLifecycleLab.ExpensiveCache;
import prepbench.week3.BeanLifecycleLab.LifecycleLog;
import prepbench.week3.BeanLifecycleLab.RequestScratch;

class BeanLifecycleLabTest {

  private AnnotationConfigApplicationContext ctx;
  private LifecycleLog log;

  @BeforeEach
  void start() {
    ctx = new AnnotationConfigApplicationContext(BeanLifecycleLab.Config.class);
    log = ctx.getBean(LifecycleLog.class);
  }

  @AfterEach
  void stop() {
    if (ctx.isActive()) {
      ctx.close();
    }
  }

  @Test
  void startupRunsInitCallbacksInDependencyOrder_andSkipsLazyAndPrototypeBeans() {
    assertThat(log.events())
        .containsExactly(
            "pool:ctor",
            "pool:postConstruct",
            "pool:afterPropertiesSet",
            "pool:open",
            "job:ctor",
            "job:postConstruct");
  }

  @Test
  void singletonsAreShared_prototypesAreNot() {
    assertThat(ctx.getBean(ConnectionPool.class)).isSameAs(ctx.getBean(ConnectionPool.class));

    RequestScratch a = ctx.getBean(RequestScratch.class);
    RequestScratch b = ctx.getBean(RequestScratch.class);
    assertThat(a).isNotSameAs(b);
    assertThat(log.events()).filteredOn("scratch:ctor"::equals).hasSize(2);
  }

  @Test
  void lazyBeanIsCreatedOnFirstUse_thenCached() {
    assertThat(log.events()).doesNotContain("cache:ctor");

    ExpensiveCache first = ctx.getBean(ExpensiveCache.class);
    ExpensiveCache second = ctx.getBean(ExpensiveCache.class);

    assertThat(first).isSameAs(second);
    assertThat(log.events()).filteredOn("cache:ctor"::equals).hasSize(1);
  }

  @Test
  void closeDestroysSingletonsInReverseOrder_andNeverPrototypes() {
    ctx.getBean(RequestScratch.class);
    int before = log.events().size();

    ctx.close();

    List<String> shutdown = log.events().subList(before, log.events().size());
    assertThat(shutdown).containsExactly("job:preDestroy", "pool:preDestroy", "pool:close");
  }
}
