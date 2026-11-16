package prepbench.week1;

import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * A sealed {@link Shape} interface with four record implementations. Records validate their inputs in
 * compact constructors (all lengths > 0, triangle inequality), the interface has a {@code default}
 * {@code kind()} built from a switch on {@code this}, and the static helpers use exhaustive pattern-matching
 * switches (no {@code default} branch: adding a fifth shape must break compilation, not behaviour).
 * <p>
 * Constraints: {@code describe} must report a {@code Rectangle} whose sides are equal as a square using a
 * guarded pattern ({@code case Rectangle(var w, var h) when w == h}). The comparator orders by area, then
 * perimeter, then kind. Wildcards ({@code Collection<? extends Shape>}) so a {@code List<Circle>} is accepted.
 * <p>
 * Interview angle: sealed + records + switch exhaustiveness, why records cannot extend each other and what
 * that does for equals symmetry, comparator chains, PECS.
 */
public final class ShapeHierarchy {

    private ShapeHierarchy() {}

    public sealed interface Shape permits Circle, Rectangle, Square, Triangle {
        double area();

        double perimeter();

        /** "circle", "rectangle", "square" or "triangle". Implement with a switch on {@code this}. */
        default String kind() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    public record Circle(double radius) implements Shape {
        public Circle {
            // TODO validate
        }

        @Override
        public double area() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public double perimeter() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    public record Rectangle(double width, double height) implements Shape {
        public Rectangle {
            // TODO validate
        }

        @Override
        public double area() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public double perimeter() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    public record Square(double side) implements Shape {
        public Square {
            // TODO validate
        }

        @Override
        public double area() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public double perimeter() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    /** Sides a, b, c; must satisfy the triangle inequality strictly. Area by Heron's formula. */
    public record Triangle(double a, double b, double c) implements Shape {
        public Triangle {
            // TODO validate
        }

        @Override
        public double area() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public double perimeter() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    /** Number of straight sides: 0, 4, 4, 3. */
    public static int sides(Shape shape) {
        // TODO exhaustive switch
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * {@code "circle r=1.0"}, {@code "rectangle 2.0x3.0"}, {@code "square 2.0"} (also for a 2.0x2.0
     * rectangle), {@code "triangle 3.0/4.0/5.0"}. Use {@code Double.toString} formatting via string concat.
     */
    public static String describe(Shape shape) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Area ascending, then perimeter ascending, then kind alphabetically. */
    public static Comparator<Shape> byAreaThenPerimeterThenKind() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public static List<Shape> sorted(Collection<? extends Shape> shapes) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public static Optional<Shape> largest(Collection<? extends Shape> shapes) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public static double totalArea(Collection<? extends Shape> shapes) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Sum of areas keyed by {@code kind()}; kinds that do not occur are absent. */
    public static Map<String, Double> totalAreaByKind(Collection<? extends Shape> shapes) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
