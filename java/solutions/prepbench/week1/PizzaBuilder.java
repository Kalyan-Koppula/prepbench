package prepbench.week1;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Set;

/**
 * A builder for an immutable {@link Pizza} plus a {@link PricingStrategy} to price it.
 */
public final class PizzaBuilder {

    public enum Size { SMALL, MEDIUM, LARGE }

    public enum Crust { THIN, REGULAR, STUFFED }

    public static final class Pizza {
        private final Size size;
        private final Crust crust;
        private final List<String> toppings;
        private final boolean extraCheese;

        private Pizza(Size size, Crust crust, List<String> toppings, boolean extraCheese) {
            this.size = size;
            this.crust = crust;
            this.toppings = List.copyOf(toppings); // snapshot: the builder keeps mutating its own list
            this.extraCheese = extraCheese;
        }

        public Size size() {
            return size;
        }

        public Crust crust() {
            return crust;
        }

        public List<String> toppings() {
            return toppings; // already unmodifiable
        }

        public boolean extraCheese() {
            return extraCheese;
        }

        public BigDecimal price(PricingStrategy strategy) {
            return strategy.price(this);
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Pizza p
                    && size == p.size
                    && crust == p.crust
                    && extraCheese == p.extraCheese
                    && toppings.equals(p.toppings);
        }

        @Override
        public int hashCode() {
            return Objects.hash(size, crust, toppings, extraCheese);
        }

        @Override
        public String toString() {
            return "Pizza[size=" + size + ", crust=" + crust + ", toppings=" + toppings + ", extraCheese=" + extraCheese + "]";
        }
    }

    @FunctionalInterface
    public interface PricingStrategy {
        BigDecimal price(Pizza pizza);
    }

    public static PricingStrategy standard() {
        return pizza -> {
            BigDecimal base = switch (pizza.size()) {
                case SMALL -> new BigDecimal("8.00");
                case MEDIUM -> new BigDecimal("10.00");
                case LARGE -> new BigDecimal("12.00");
            };
            BigDecimal total = base.add(new BigDecimal("1.50").multiply(BigDecimal.valueOf(pizza.toppings().size())));
            if (pizza.crust() == Crust.STUFFED) total = total.add(new BigDecimal("2.00"));
            if (pizza.extraCheese()) total = total.add(new BigDecimal("1.00"));
            return total.setScale(2, RoundingMode.HALF_UP);
        };
    }

    public static PricingStrategy percentOff(PricingStrategy base, int percent) {
        if (percent < 0 || percent > 100) throw new IllegalArgumentException("percent must be 0..100");
        BigDecimal factor = BigDecimal.valueOf(100 - percent).movePointLeft(2);
        return pizza -> base.price(pizza).multiply(factor).setScale(2, RoundingMode.HALF_UP);
    }

    public static PricingStrategy cheapestOf(PricingStrategy first, PricingStrategy... others) {
        List<PricingStrategy> all = new ArrayList<>(others.length + 1);
        all.add(Objects.requireNonNull(first));
        all.addAll(Arrays.asList(others));
        return pizza -> all.stream().map(s -> s.price(pizza)).min(BigDecimal::compareTo).orElseThrow();
    }

    private Size size;
    private Crust crust = Crust.REGULAR;
    private final List<String> toppings = new ArrayList<>();
    private boolean extraCheese;

    public PizzaBuilder size(Size size) {
        this.size = Objects.requireNonNull(size, "size");
        return this;
    }

    public PizzaBuilder crust(Crust crust) {
        this.crust = Objects.requireNonNull(crust, "crust");
        return this;
    }

    public PizzaBuilder addTopping(String topping) {
        if (topping == null || topping.isBlank()) throw new IllegalArgumentException("topping must not be blank");
        toppings.add(topping.trim());
        return this;
    }

    public PizzaBuilder extraCheese(boolean extraCheese) {
        this.extraCheese = extraCheese;
        return this;
    }

    public Pizza build() {
        if (size == null) throw new IllegalStateException("size is required");
        if (toppings.size() > 5) throw new IllegalStateException("at most 5 toppings, got " + toppings.size());
        Set<String> seen = new HashSet<>();
        for (String t : toppings) {
            if (!seen.add(t.toLowerCase(Locale.ROOT))) throw new IllegalStateException("duplicate topping: " + t);
        }
        if (crust == Crust.STUFFED && size == Size.SMALL) throw new IllegalStateException("stuffed crust needs MEDIUM or LARGE");
        return new Pizza(size, crust, toppings, extraCheese);
    }
}
