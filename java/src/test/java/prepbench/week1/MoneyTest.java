package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.Currency;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;
import org.junit.jupiter.api.Test;
import prepbench.week1.Money.CurrencyMismatchException;

class MoneyTest {

    private static final Currency USD = Currency.getInstance("USD");

    @Test
    void amountIsStoredAtTheCurrencyScale() {
        assertEquals(new BigDecimal("10.00"), Money.of("10", "USD").amount());
        assertEquals(2, Money.of("10.5", "USD").amount().scale());
        assertEquals(0, Money.of("100", "JPY").amount().scale());
        assertEquals(USD, Money.of("1", "USD").currency());
    }

    @Test
    void tooMuchPrecisionIsRejectedNotRounded() {
        assertThrows(IllegalArgumentException.class, () -> Money.of("1.005", "USD"));
        assertThrows(IllegalArgumentException.class, () -> Money.of("100.5", "JPY"));
        assertThrows(IllegalArgumentException.class, () -> Money.of(new BigDecimal("0.001"), USD));
        // trailing zeros carry no precision, so they are fine
        assertEquals(Money.of("1.5", "USD"), Money.of("1.500", "USD"));
    }

    @Test
    void unknownCurrencyAndNullsAreRejected() {
        assertThrows(IllegalArgumentException.class, () -> Money.of("1", "XXXX"));
        assertThrows(NullPointerException.class, () -> Money.of((BigDecimal) null, USD));
        assertThrows(NullPointerException.class, () -> Money.of(BigDecimal.ONE, null));
    }

    @Test
    void equalsIgnoresBigDecimalScaleDifferences() {
        BigDecimal a = new BigDecimal("10.0");
        BigDecimal b = new BigDecimal("10.00");
        assertNotEquals(a, b, "the trap: BigDecimal.equals is scale-sensitive");
        assertEquals(Money.of(a, USD), Money.of(b, USD));
        assertEquals(Money.of(a, USD).hashCode(), Money.of(b, USD).hashCode());
    }

    @Test
    void equalsContract() {
        Money m = Money.of("5.00", "USD");
        assertEquals(m, m);
        assertNotEquals(m, null);
        assertNotEquals(m, "USD 5.00");
        assertNotEquals(Money.of("5.00", "USD"), Money.of("5.00", "EUR"));
        assertNotEquals(Money.of("5.00", "USD"), Money.of("5.01", "USD"));
        Set<Money> set = new HashSet<>(List.of(Money.of("5", "USD"), Money.of("5.00", "USD"), Money.of("5", "EUR")));
        assertEquals(2, set.size());
    }

    @Test
    void compareToIsConsistentWithEquals() {
        assertEquals(0, Money.of("5.0", "USD").compareTo(Money.of("5.00", "USD")));
        assertTrue(Money.of("4.99", "USD").compareTo(Money.of("5.00", "USD")) < 0);
        assertTrue(Money.of("-1", "USD").compareTo(Money.of("0", "USD")) < 0);
        assertTrue(Money.of("5.01", "USD").compareTo(Money.of("5.00", "USD")) > 0);
        TreeSet<Money> sorted = new TreeSet<>(List.of(Money.of("3", "USD"), Money.of("1", "USD"), Money.of("2", "USD"), Money.of("1.00", "USD")));
        assertEquals(List.of(Money.of("1", "USD"), Money.of("2", "USD"), Money.of("3", "USD")), List.copyOf(sorted));
    }

    @Test
    void currencyMismatchThrows() {
        Money usd = Money.of("1", "USD");
        Money eur = Money.of("1", "EUR");
        assertThrows(CurrencyMismatchException.class, () -> usd.plus(eur));
        assertThrows(CurrencyMismatchException.class, () -> usd.minus(eur));
        assertThrows(CurrencyMismatchException.class, () -> usd.compareTo(eur));
        assertTrue(new CurrencyMismatchException(USD, Currency.getInstance("EUR")) instanceof IllegalArgumentException,
                "unchecked: a programming error, not a recoverable condition");
    }

    @Test
    void arithmeticReturnsNewInstancesAndLeavesOperandsAlone() {
        Money ten = Money.of("10.00", "USD");
        Money three = Money.of("3.00", "USD");
        assertEquals(Money.of("13.00", "USD"), ten.plus(three));
        assertEquals(Money.of("7.00", "USD"), ten.minus(three));
        assertEquals(Money.of("-7.00", "USD"), three.minus(ten));
        assertEquals(Money.of("-10.00", "USD"), ten.negate());
        assertEquals(Money.of("10.00", "USD"), ten, "plus/minus must not mutate");
        assertEquals(Money.of("3.00", "USD"), three);
    }

    @Test
    void timesRoundsHalfEvenToCurrencyScale() {
        Money price = Money.of("10.00", "USD");
        assertEquals(Money.of("0.80", "USD"), price.times(new BigDecimal("0.08")));
        // 10.00 * 0.0825 = 0.825 -> HALF_EVEN -> 0.82
        assertEquals(Money.of("0.82", "USD"), price.times(new BigDecimal("0.0825")));
        // 10.00 * 0.0835 = 0.835 -> HALF_EVEN -> 0.84
        assertEquals(Money.of("0.84", "USD"), price.times(new BigDecimal("0.0835")));
        assertEquals(Money.of("1250", "JPY"), Money.of("1000", "JPY").times(new BigDecimal("1.2499")));
        assertEquals(Money.of("0.00", "USD"), price.times(BigDecimal.ZERO));
    }

    @Test
    void signPredicates() {
        assertTrue(Money.zero(USD).isZero());
        assertTrue(Money.of("0.00", "USD").isZero());
        assertFalse(Money.of("0.01", "USD").isZero());
        assertTrue(Money.of("-0.01", "USD").isNegative());
        assertFalse(Money.zero(USD).isNegative());
    }

    @Test
    void allocateSplitsWithoutLosingACent() {
        List<Money> parts = Money.of("10.00", "USD").allocate(3);
        assertEquals(List.of(Money.of("3.34", "USD"), Money.of("3.33", "USD"), Money.of("3.33", "USD")), parts);

        assertEquals(List.of(Money.of("0.01", "USD"), Money.of("0.01", "USD"), Money.of("0.00", "USD")),
                Money.of("0.02", "USD").allocate(3));
        assertEquals(List.of(Money.of("5.00", "USD"), Money.of("5.00", "USD")), Money.of("10.00", "USD").allocate(2));
        assertEquals(List.of(Money.of("10.00", "USD")), Money.of("10.00", "USD").allocate(1));
        assertEquals(List.of(Money.of("34", "JPY"), Money.of("33", "JPY"), Money.of("33", "JPY")),
                Money.of("100", "JPY").allocate(3));
    }

    @Test
    void allocateSumsBackToTheOriginalForAnyPartCount() {
        Money total = Money.of("123.45", "USD");
        for (int n = 1; n <= 20; n++) {
            Money sum = total.allocate(n).stream().reduce(Money.zero(USD), Money::plus);
            assertEquals(total, sum, "n=" + n);
        }
    }

    @Test
    void allocateNegativeAmountsAndBadPartCounts() {
        assertEquals(List.of(Money.of("-3.34", "USD"), Money.of("-3.33", "USD"), Money.of("-3.33", "USD")),
                Money.of("-10.00", "USD").allocate(3));
        assertThrows(IllegalArgumentException.class, () -> Money.of("1", "USD").allocate(0));
        assertThrows(IllegalArgumentException.class, () -> Money.of("1", "USD").allocate(-2));
    }

    @Test
    void toStringIsCodeSpaceAmount() {
        assertEquals("USD 10.00", Money.of("10", "USD").toString());
        assertEquals("JPY 100", Money.of("100", "JPY").toString());
        assertEquals("EUR -0.50", Money.of("-0.5", "EUR").toString());
        assertEquals("USD 1000000.00", Money.of("1000000", "USD").toString(), "no scientific notation");
    }
}
