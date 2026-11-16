package prepbench.week1;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Currency;
import java.util.List;
import java.util.Objects;

/**
 * An immutable money value object: an amount with exactly the currency's number of fraction digits and a
 * {@link Currency}.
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
        Objects.requireNonNull(amount, "amount");
        this.currency = Objects.requireNonNull(currency, "currency");
        int scale = currency.getDefaultFractionDigits();
        try {
            // UNNECESSARY = throw if any precision would be lost; "10.0" -> "10.00" is lossless.
            this.amount = amount.setScale(scale, RoundingMode.UNNECESSARY);
        } catch (ArithmeticException e) {
            throw new IllegalArgumentException(amount + " has more than " + scale + " fraction digits for " + currency, e);
        }
    }

    public static Money of(BigDecimal amount, Currency currency) {
        return new Money(amount, currency);
    }

    public static Money of(String amount, String currencyCode) {
        return new Money(new BigDecimal(amount), Currency.getInstance(currencyCode));
    }

    public static Money zero(Currency currency) {
        return new Money(BigDecimal.ZERO, currency);
    }

    public BigDecimal amount() {
        return amount;
    }

    public Currency currency() {
        return currency;
    }

    public Money plus(Money other) {
        return new Money(amount.add(sameCurrency(other).amount), currency);
    }

    public Money minus(Money other) {
        return new Money(amount.subtract(sameCurrency(other).amount), currency);
    }

    public Money times(BigDecimal factor) {
        BigDecimal product = amount.multiply(factor).setScale(currency.getDefaultFractionDigits(), RoundingMode.HALF_EVEN);
        return new Money(product, currency);
    }

    public Money negate() {
        return new Money(amount.negate(), currency);
    }

    public boolean isZero() {
        return amount.signum() == 0;
    }

    public boolean isNegative() {
        return amount.signum() < 0;
    }

    public List<Money> allocate(int parts) {
        if (parts < 1) throw new IllegalArgumentException("parts must be >= 1");
        // Work in the smallest unit so the remainder is an integer count of cents.
        long units = amount.movePointRight(currency.getDefaultFractionDigits()).longValueExact();
        long base = units / parts;
        long remainder = units - base * parts; // sign follows the amount
        List<Money> result = new ArrayList<>(parts);
        for (int i = 0; i < parts; i++) {
            long share = base + (i < Math.abs(remainder) ? Long.signum(remainder) : 0);
            result.add(new Money(BigDecimal.valueOf(share, currency.getDefaultFractionDigits()), currency));
        }
        return List.copyOf(result);
    }

    @Override
    public int compareTo(Money other) {
        return amount.compareTo(sameCurrency(other).amount);
    }

    @Override
    public boolean equals(Object o) {
        // Scale is normalised in the constructor, so BigDecimal.equals is safe here.
        return o instanceof Money m && amount.equals(m.amount) && currency.equals(m.currency);
    }

    @Override
    public int hashCode() {
        return Objects.hash(amount, currency);
    }

    @Override
    public String toString() {
        return currency.getCurrencyCode() + " " + amount.toPlainString();
    }

    private Money sameCurrency(Money other) {
        if (!currency.equals(other.currency)) throw new CurrencyMismatchException(currency, other.currency);
        return other;
    }
}
