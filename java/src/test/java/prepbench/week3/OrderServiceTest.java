package prepbench.week3;

import static org.junit.jupiter.api.Assertions.fail;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Disabled;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import prepbench.week3.OrderService.Line;
import prepbench.week3.OrderService.Order;

/**
 * Mockito kata: this test class IS the exercise. Unit-test the given {@link OrderService} without a real
 * {@link PaymentGateway} or {@link InventoryRepository}. First delete the {@code @Disabled} line (it keeps the
 * whole-week run green until you start), then replace each {@code fail("TODO")} with the stubbing, action and
 * assertions described in the comment; keep {@code @Mock}/{@code @InjectMocks} and Mockito's strict stubs (an
 * unused stub fails the test, which is the point). Grade with {@code mvn test -Dtest=OrderServiceTest}.
 *
 * <p>Use: {@code when(...).thenReturn/thenThrow/thenAnswer}, consecutive stubbing, {@code ArgumentCaptor},
 * {@code verify(mock, times/never)}, {@code InOrder}, and AssertJ ({@code assertThat}, {@code assertThatThrownBy}).
 *
 * <p>Interview angle: "How would you test a service that calls a payment provider?" Stub the collaborator,
 * verify side effects, and be able to explain why mocks of your own interfaces beat mocking HTTP libraries,
 * and why over-verification couples tests to implementation.
 */
@Disabled("Mockito kata: delete this line to start")
@ExtendWith(MockitoExtension.class)
class OrderServiceTest {

  @Mock PaymentGateway gateway;
  @Mock InventoryRepository inventory;
  @InjectMocks OrderService service;

  private static Order order(String customer, String sku, int qty, String unitPrice) {
    return new Order(customer, List.of(new Line(sku, qty, new BigDecimal(unitPrice))));
  }

  @Test
  void placesOrder_chargesTotal_thenReservesStock() {
    // TODO: stock "sku-1" = 5; charge returns "ref-1". Place 2 x 10.00 and assert the receipt carries
    // paymentRef "ref-1" and total 20.00. Verify charge("c1", 20.00) once, then reserve("sku-1", 2) in that
    // order (InOrder over both mocks).
    fail("TODO");
  }

  @Test
  void outOfStock_failsBeforeCharging() {
    // TODO: stock "sku-1" = 1. Placing 2 units must throw OrderService.OutOfStockException and the gateway
    // must have no interactions at all (verifyNoInteractions).
    fail("TODO");
  }

  @Test
  void declinedPayment_propagates_andReservesNothing() {
    // TODO: stock ok; charge throws PaymentGateway.PaymentDeclinedException. Assert it propagates and that
    // reserve was never called.
    fail("TODO");
  }

  @Test
  void transientFailure_isRetriedExactlyOnce() {
    // TODO: consecutive stubbing: charge throws TransientPaymentException, then returns "ref-2". Assert the
    // receipt has "ref-2" and charge was called exactly twice with the same customer and amount.
    fail("TODO");
  }

  @Test
  void secondTransientFailure_isNotRetriedAgain() {
    // TODO: charge throws TransientPaymentException twice. Assert the second one propagates, charge was
    // called exactly twice, and nothing was reserved.
    fail("TODO");
  }

  @Test
  void chargedAmountIsTheSumOfAllLines() {
    // TODO: an order with two lines (3 x 2.50 and 1 x 5.00, both in stock). Capture the amount passed to
    // charge with an ArgumentCaptor<BigDecimal> and assert it equals 12.50 (compare with
    // isEqualByComparingTo, not equals: scale matters for BigDecimal.equals).
    fail("TODO");
  }
}
