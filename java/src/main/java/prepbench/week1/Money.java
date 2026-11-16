package prepbench.week1;

import java.math.BigDecimal;
import java.util.Currency;
import java.util.List;

/**
 * An immutable money value object: an amount with exactly the currency's number of fraction digits
 * (2 for USD, 0 for JPY) and a {@link Currency}.
 * <p>
 * Constraints: {@code of("1.005", "USD")} is rejected with {@link IllegalArgumentException} (no silent
 * rounding on input), but {@code times} rounds {@code HALF_EVEN} to the currency scale. Mixing currencies
 * in {@code plus}, {@code minus} or {@code compareTo} throws {@link CurrencyMismatchException}.
 * {@code equals}/{@code hashCode}/{@code compareTo} must agree with each other, and
 * {@code of("10.0", "USD")} must equal {@code of("10.00", "USD")} even though their BigDecimals do not.
 * {@code allocate(3)} on 10.00 gives 3.34, 3.33, 3.33: no cent is lost, remainders go to the first parts.
 * <p>
 * Interview angle: why not double, the BigDecimal equals/compareTo trap, the equals/hashCode contract,
 * and what "immutable" really requires of a class.
 */
public final class Money implements Comparable<Money> {

    public static final class CurrencyMismatchException extends IllegalArgumentException {
        public CurrencyMismatchException(Currency a, Currency b) {
            super("currency mismatch: " + a + " vs " + b);
        }
    }

    private final BigDecimal amount;
    private final Currency currency;

    private Money(BigDecimal amount, Currency currency) {
        // TODO normalise scale and validate
        this.amount = amount;
        this.currency = currency;
    }

    public static Money of(BigDecimal amount, Currency currency) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Convenience: {@code Money.of("19.99", "USD")}. Unknown codes throw IllegalArgumentException. */
    public static Money of(String amount, String currencyCode) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public static Money zero(Currency currency) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public BigDecimal amount() {
        return amount;
    }

    public Currency currency() {
        return currency;
    }

    public Money plus(Money other) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public Money minus(Money other) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Multiply and round HALF_EVEN to the currency's scale. */
    public Money times(BigDecimal factor) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public Money negate() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public boolean isZero() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public boolean isNegative() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Split into {@code parts} amounts that sum exactly to this one. The leftover smallest units go one each
     * to the first parts. {@code parts < 1} throws IllegalArgumentException.
     */
    public List<Money> allocate(int parts) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public int compareTo(Money other) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    @Override
    public boolean equals(Object o) {
        // TODO
        return this == o;
    }

    @Override
    public int hashCode() {
        // TODO
        return System.identityHashCode(this);
    }

    /** {@code "USD 10.00"}, {@code "JPY 100"}, {@code "EUR -0.50"}. */
    @Override
    public String toString() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
