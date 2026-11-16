package prepbench.week3;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

/**
 * Given: the class under test in {@link MockitoKata}. Read it, don't change it. The important behaviour for
 * the kata: it checks stock before charging, retries a charge once on {@link
 * PaymentGateway.TransientPaymentException}, and only reserves inventory after the charge succeeded.
 */
public final class OrderService {

  public record Line(String sku, int quantity, BigDecimal unitPrice) {}

  public record Order(String customerId, List<Line> lines) {
    public BigDecimal total() {
      return lines.stream()
          .map(l -> l.unitPrice().multiply(BigDecimal.valueOf(l.quantity())))
          .reduce(BigDecimal.ZERO, BigDecimal::add);
    }
  }

  public record Receipt(String orderId, String paymentRef, BigDecimal total) {}

  public static class OutOfStockException extends RuntimeException {
    public OutOfStockException(String sku) {
      super("out of stock: " + sku);
    }
  }

  private final PaymentGateway gateway;
  private final InventoryRepository inventory;

  public OrderService(PaymentGateway gateway, InventoryRepository inventory) {
    this.gateway = gateway;
    this.inventory = inventory;
  }

  public Receipt place(Order order) {
    for (Line line : order.lines()) {
      if (inventory.stockOf(line.sku()) < line.quantity()) {
        throw new OutOfStockException(line.sku());
      }
    }
    BigDecimal total = order.total();
    String ref;
    try {
      ref = gateway.charge(order.customerId(), total);
    } catch (PaymentGateway.TransientPaymentException e) {
      ref = gateway.charge(order.customerId(), total);
    }
    for (Line line : order.lines()) {
      inventory.reserve(line.sku(), line.quantity());
    }
    return new Receipt(UUID.randomUUID().toString(), ref, total);
  }
}
