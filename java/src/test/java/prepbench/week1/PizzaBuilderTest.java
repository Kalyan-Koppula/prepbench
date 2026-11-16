package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;
import prepbench.week1.PizzaBuilder.Crust;
import prepbench.week1.PizzaBuilder.Pizza;
import prepbench.week1.PizzaBuilder.PricingStrategy;
import prepbench.week1.PizzaBuilder.Size;

class PizzaBuilderTest {

    private static PizzaBuilder medium() {
        return new PizzaBuilder().size(Size.MEDIUM);
    }

    @Test
    void buildsWithRequiredFieldAndDefaults() {
        Pizza p = medium().build();
        assertEquals(Size.MEDIUM, p.size());
        assertEquals(Crust.REGULAR, p.crust());
        assertEquals(List.of(), p.toppings());
        assertFalse(p.extraCheese());
    }

    @Test
    void fluentCallsReturnTheSameBuilder() {
        PizzaBuilder b = new PizzaBuilder();
        assertSame(b, b.size(Size.LARGE));
        assertSame(b, b.crust(Crust.THIN));
        assertSame(b, b.addTopping("ham"));
        assertSame(b, b.extraCheese(true));
        Pizza p = b.build();
        assertEquals(Size.LARGE, p.size());
        assertEquals(Crust.THIN, p.crust());
        assertEquals(List.of("ham"), p.toppings());
        assertTrue(p.extraCheese());
    }

    @Test
    void toppingsKeepInsertionOrderAndAreTrimmed() {
        Pizza p = medium().addTopping("ham").addTopping(" mushroom ").addTopping("olives").build();
        assertEquals(List.of("ham", "mushroom", "olives"), p.toppings());
    }

    @Test
    void missingSizeFailsAtBuildNotEarlier() {
        PizzaBuilder b = new PizzaBuilder().addTopping("ham").crust(Crust.THIN);
        IllegalStateException e = assertThrows(IllegalStateException.class, b::build);
        assertTrue(e.getMessage().toLowerCase().contains("size"));
        assertThrows(NullPointerException.class, () -> new PizzaBuilder().size(null));
        assertThrows(NullPointerException.class, () -> new PizzaBuilder().crust(null));
    }

    @Test
    void blankToppingsAreRejectedImmediately() {
        assertThrows(IllegalArgumentException.class, () -> medium().addTopping(null));
        assertThrows(IllegalArgumentException.class, () -> medium().addTopping(""));
        assertThrows(IllegalArgumentException.class, () -> medium().addTopping("   "));
    }

    @Test
    void buildValidatesBusinessRules() {
        PizzaBuilder six = medium();
        for (String t : List.of("a", "b", "c", "d", "e", "f")) six.addTopping(t);
        assertThrows(IllegalStateException.class, six::build);

        PizzaBuilder five = medium();
        for (String t : List.of("a", "b", "c", "d", "e")) five.addTopping(t);
        assertEquals(5, five.build().toppings().size());

        assertThrows(IllegalStateException.class, () -> medium().addTopping("Ham").addTopping("ham ").build(), "duplicate ignoring case/space");
        assertThrows(IllegalStateException.class, () -> new PizzaBuilder().size(Size.SMALL).crust(Crust.STUFFED).build());
        assertEquals(Crust.STUFFED, new PizzaBuilder().size(Size.MEDIUM).crust(Crust.STUFFED).build().crust());
    }

    @Test
    void builtPizzaIsImmutable() {
        PizzaBuilder b = medium().addTopping("ham");
        Pizza p = b.build();
        b.addTopping("pineapple").extraCheese(true).size(Size.LARGE);
        assertEquals(List.of("ham"), p.toppings(), "builder changes must not leak into an already built pizza");
        assertEquals(Size.MEDIUM, p.size());
        assertFalse(p.extraCheese());
        assertThrows(UnsupportedOperationException.class, () -> p.toppings().add("x"));
        assertThrows(UnsupportedOperationException.class, () -> p.toppings().clear());
        assertEquals(List.of("ham", "pineapple"), b.build().toppings(), "the builder itself keeps working");
    }

    @Test
    void valueEqualityAndToString() {
        Pizza a = medium().crust(Crust.THIN).addTopping("ham").addTopping("mushroom").extraCheese(true).build();
        Pizza b = medium().crust(Crust.THIN).addTopping("ham").addTopping("mushroom").extraCheese(true).build();
        assertEquals(a, b);
        assertEquals(a.hashCode(), b.hashCode());
        assertNotEquals(a, medium().crust(Crust.THIN).addTopping("mushroom").addTopping("ham").extraCheese(true).build(),
                "topping order is part of the value");
        assertNotEquals(a, medium().crust(Crust.THIN).addTopping("ham").addTopping("mushroom").build());
        assertNotEquals(a, null);
        assertEquals("Pizza[size=MEDIUM, crust=THIN, toppings=[ham, mushroom], extraCheese=true]", a.toString());
        assertEquals("Pizza[size=MEDIUM, crust=REGULAR, toppings=[], extraCheese=false]", medium().build().toString());
    }

    @Test
    void standardPricing() {
        PricingStrategy std = PizzaBuilder.standard();
        assertEquals(new BigDecimal("8.00"), new PizzaBuilder().size(Size.SMALL).build().price(std));
        assertEquals(new BigDecimal("10.00"), medium().build().price(std));
        assertEquals(new BigDecimal("12.00"), new PizzaBuilder().size(Size.LARGE).build().price(std));
        assertEquals(new BigDecimal("13.00"), medium().addTopping("a").addTopping("b").build().price(std));
        assertEquals(new BigDecimal("12.00"), medium().crust(Crust.STUFFED).build().price(std));
        assertEquals(new BigDecimal("11.00"), medium().extraCheese(true).build().price(std));
        assertEquals(new BigDecimal("19.50"), new PizzaBuilder().size(Size.LARGE).crust(Crust.STUFFED).extraCheese(true)
                .addTopping("a").addTopping("b").addTopping("c").build().price(std));
    }

    @Test
    void percentOffWrapsAnotherStrategyAndRounds() {
        PricingStrategy std = PizzaBuilder.standard();
        Pizza p = medium().addTopping("a").build(); // 11.50
        assertEquals(new BigDecimal("11.50"), p.price(std));
        assertEquals(new BigDecimal("10.35"), p.price(PizzaBuilder.percentOff(std, 10)));
        // 11.50 * 0.85 = 9.775 -> HALF_UP -> 9.78
        assertEquals(new BigDecimal("9.78"), p.price(PizzaBuilder.percentOff(std, 15)));
        assertEquals(new BigDecimal("11.50"), p.price(PizzaBuilder.percentOff(std, 0)));
        assertEquals(new BigDecimal("0.00"), p.price(PizzaBuilder.percentOff(std, 100)));
        // decorators compose: 10% off twice is not 20% off
        assertEquals(new BigDecimal("9.32"), p.price(PizzaBuilder.percentOff(PizzaBuilder.percentOff(std, 10), 10)));
        assertThrows(IllegalArgumentException.class, () -> PizzaBuilder.percentOff(std, 101));
        assertThrows(IllegalArgumentException.class, () -> PizzaBuilder.percentOff(std, -1));
    }

    @Test
    void customStrategiesAreJustLambdas() {
        PricingStrategy flat = pizza -> new BigDecimal("9.99");
        PricingStrategy perTopping = pizza -> BigDecimal.valueOf(pizza.toppings().size()).multiply(new BigDecimal("4.00"));
        Pizza loaded = medium().addTopping("a").addTopping("b").addTopping("c").build();
        Pizza plain = medium().build();

        PricingStrategy best = PizzaBuilder.cheapestOf(PizzaBuilder.standard(), flat, perTopping);
        assertEquals(new BigDecimal("9.99"), loaded.price(best), "standard 14.50, flat 9.99, perTopping 12.00");
        assertEquals(new BigDecimal("0.00"), plain.price(best).setScale(2), "perTopping gives 0 for no toppings");
        assertEquals(new BigDecimal("9.99"), plain.price(PizzaBuilder.cheapestOf(flat)));
    }
}
