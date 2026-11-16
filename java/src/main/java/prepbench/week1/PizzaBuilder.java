package prepbench.week1;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * A builder for an immutable {@link Pizza} plus a {@link PricingStrategy} to price it.
 * <p>
 * Constraints: {@code size} is required; {@code crust} defaults to REGULAR. {@code addTopping} rejects
 * null/blank immediately ({@link IllegalArgumentException}); everything else is validated in
 * {@link #build()} with {@link IllegalStateException}: missing size, more than 5 toppings, duplicate
 * toppings (case-insensitive, trimmed), and STUFFED crust on a SMALL pizza. The built pizza must be fully
 * immutable: {@code toppings()} is unmodifiable and later builder changes must not leak into it.
 * Pricing: standard = 8/10/12 by size + 1.50 per topping + 2.00 for STUFFED + 1.00 for extra cheese, scale 2.
 * <p>
 * Interview angle: builder vs telescoping constructors, where validation belongs, immutability via copying,
 * and strategy as a functional interface composed with lambdas instead of a class hierarchy.
 */
public final class PizzaBuilder {

    public enum Size { SMALL, MEDIUM, LARGE }

    public enum Crust { THIN, REGULAR, STUFFED }

    /** The product. Only the builder can create one. */
    public static final class Pizza {
        private final Size size;
        private final Crust crust;
        private final List<String> toppings;
        private final boolean extraCheese;

        private Pizza(Size size, Crust crust, List<String> toppings, boolean extraCheese) {
            // TODO defensive copy
            this.size = size;
            this.crust = crust;
            this.toppings = toppings;
            this.extraCheese = extraCheese;
        }

        public Size size() {
            return size;
        }

        public Crust crust() {
            return crust;
        }

        /** Unmodifiable, in the order the toppings were added. */
        public List<String> toppings() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        public boolean extraCheese() {
            return extraCheese;
        }

        public BigDecimal price(PricingStrategy strategy) {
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

        /** {@code Pizza[size=MEDIUM, crust=THIN, toppings=[ham, mushroom], extraCheese=true]} */
        @Override
        public String toString() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    @FunctionalInterface
    public interface PricingStrategy {
        BigDecimal price(Pizza pizza);
    }

    /** 8/10/12 by size + 1.50 per topping + 2.00 if STUFFED + 1.00 if extra cheese. */
    public static PricingStrategy standard() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Wrap another strategy: take {@code percent} (0..100) off, rounded HALF_UP to 2 decimals. */
    public static PricingStrategy percentOff(PricingStrategy base, int percent) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** The lowest price any of the given strategies would charge. At least one strategy is required. */
    public static PricingStrategy cheapestOf(PricingStrategy first, PricingStrategy... others) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    private Size size;
    private Crust crust = Crust.REGULAR;
    private final List<String> toppings = new ArrayList<>();
    private boolean extraCheese;

    public PizzaBuilder size(Size size) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public PizzaBuilder crust(Crust crust) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public PizzaBuilder addTopping(String topping) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public PizzaBuilder extraCheese(boolean extraCheese) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public Pizza build() {
        // TODO validate then construct
        throw new UnsupportedOperationException("TODO");
    }
}
