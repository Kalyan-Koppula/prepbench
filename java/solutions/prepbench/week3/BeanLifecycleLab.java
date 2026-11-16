package prepbench.week3;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.beans.factory.InitializingBean;
import org.springframework.beans.factory.config.ConfigurableBeanFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.context.annotation.Scope;

/**
 * Bean lifecycle lab. Four beans record their lifecycle events into the shared {@link LifecycleLog}; the test
 * asserts the exact order Spring produces. You add the lifecycle hooks and scopes; the classes are given.
 *
 * <p>Build in {@link Config}: {@link ConnectionPool} as a singleton {@code @Bean} with {@code initMethod =
 * "open"} and {@code destroyMethod = "close"}, implementing {@code InitializingBean} and using
 * {@code @PostConstruct}/{@code @PreDestroy}; {@link ReportJob} depending on the pool; {@link RequestScratch}
 * as a {@code prototype}; {@link ExpensiveCache} as a {@code @Lazy} singleton.
 *
 * <p>Expected startup log: {@code pool:ctor, pool:postConstruct, pool:afterPropertiesSet, pool:open, job:ctor,
 * job:postConstruct} and nothing from the lazy or prototype beans. On close: {@code job:preDestroy,
 * pool:preDestroy, pool:close}; prototypes are never destroyed by the container.
 *
 * <p>Interview angle: the init order ({@code @PostConstruct} → {@code afterPropertiesSet} → init-method),
 * reverse destruction order, why prototype beans leak if they hold resources, and what {@code @Lazy} costs.
 */
public final class BeanLifecycleLab {

  private BeanLifecycleLab() {}

  /** Given: thread-safe event recorder. */
  public static class LifecycleLog {
    private final List<String> events = Collections.synchronizedList(new ArrayList<>());

    public void record(String event) {
      events.add(event);
    }

    public List<String> events() {
      return List.copyOf(events);
    }
  }

  public static class ConnectionPool implements InitializingBean {
    private final LifecycleLog log;

    public ConnectionPool(LifecycleLog log) {
      this.log = log;
      log.record("pool:ctor");
    }

    @PostConstruct
    public void init() {
      log.record("pool:postConstruct");
    }

    @Override
    public void afterPropertiesSet() {
      log.record("pool:afterPropertiesSet");
    }

    /** Wired as the bean's init-method. */
    public void open() {
      log.record("pool:open");
    }

    @PreDestroy
    public void shutdown() {
      log.record("pool:preDestroy");
    }

    /** Wired as the bean's destroy-method. */
    public void close() {
      log.record("pool:close");
    }
  }

  public static class ReportJob {
    private final LifecycleLog log;

    public ReportJob(ConnectionPool pool, LifecycleLog log) {
      this.log = log;
      log.record("job:ctor");
    }

    @PostConstruct
    public void init() {
      log.record("job:postConstruct");
    }

    @PreDestroy
    public void shutdown() {
      log.record("job:preDestroy");
    }
  }

  public static class RequestScratch {
    private final LifecycleLog log;

    public RequestScratch(LifecycleLog log) {
      this.log = log;
      log.record("scratch:ctor");
    }

    @PreDestroy
    public void shutdown() {
      log.record("scratch:destroy");
    }
  }

  public static class ExpensiveCache {
    public ExpensiveCache(LifecycleLog log) {
      log.record("cache:ctor");
    }
  }

  @Configuration
  public static class Config {

    @Bean
    LifecycleLog lifecycleLog() {
      return new LifecycleLog();
    }

    @Bean(initMethod = "open", destroyMethod = "close")
    ConnectionPool connectionPool(LifecycleLog log) {
      return new ConnectionPool(log);
    }

    @Bean
    ReportJob reportJob(ConnectionPool pool, LifecycleLog log) {
      return new ReportJob(pool, log);
    }

    @Bean
    @Scope(ConfigurableBeanFactory.SCOPE_PROTOTYPE)
    RequestScratch requestScratch(LifecycleLog log) {
      return new RequestScratch(log);
    }

    @Bean
    @Lazy
    ExpensiveCache expensiveCache(LifecycleLog log) {
      return new ExpensiveCache(log);
    }
  }
}
