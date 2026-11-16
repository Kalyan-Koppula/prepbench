package prepbench.week3;

import java.math.BigDecimal;

/** Given: the collaborator {@link OrderService} charges through. Mocked in {@link MockitoKata}. */
public interface PaymentGateway {

  /**
   * Charges the customer and returns a payment reference.
   *
   * @throws PaymentDeclinedException if the card was declined (do not retry)
   * @throws TransientPaymentException if the gateway hiccupped (safe to retry once)
   */
  String charge(String customerId, BigDecimal amount);

  class PaymentDeclinedException extends RuntimeException {
    public PaymentDeclinedException(String message) {
      super(message);
    }
  }

  class TransientPaymentException extends RuntimeException {
    public TransientPaymentException(String message) {
      super(message);
    }
  }
}
