package prepbench.week1;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * A sealed {@link Shape} interface with four record implementations and exhaustive pattern switches.
 */
public final class ShapeHierarchy {

    private ShapeHierarchy() {}

    public sealed interface Shape permits Circle, Rectangle, Square, Triangle {
        double area();

        double perimeter();

        default String kind() {
            return switch (this) {
                case Circle c -> "circle";
                case Rectangle r -> "rectangle";
                case Square s -> "square";
                case Triangle t -> "triangle";
            };
        }
    }

    private static void positive(String name, double value) {
        if (!(value > 0)) throw new IllegalArgumentException(name + " must be > 0, was " + value);
    }

    public record Circle(double radius) implements Shape {
        public Circle {
            positive("radius", radius);
        }

        @Override
        public double area() {
            return Math.PI * radius * radius;
        }

        @Override
        public double perimeter() {
            return 2 * Math.PI * radius;
        }
    }

    public record Rectangle(double width, double height) implements Shape {
        public Rectangle {
            positive("width", width);
            positive("height", height);
        }

        @Override
        public double area() {
            return width * height;
        }

        @Override
        public double perimeter() {
            return 2 * (width + height);
        }
    }

    public record Square(double side) implements Shape {
        public Square {
            positive("side", side);
        }

        @Override
        public double area() {
            return side * side;
        }

        @Override
        public double perimeter() {
            return 4 * side;
        }
    }

    public record Triangle(double a, double b, double c) implements Shape {
        public Triangle {
            positive("a", a);
            positive("b", b);
            positive("c", c);
            if (a + b <= c || a + c <= b || b + c <= a) {
                throw new IllegalArgumentException("not a triangle: " + a + "/" + b + "/" + c);
            }
        }

        @Override
        public double area() {
            double s = perimeter() / 2; // Heron
            return Math.sqrt(s * (s - a) * (s - b) * (s - c));
        }

        @Override
        public double perimeter() {
            return a + b + c;
        }
    }

    public static int sides(Shape shape) {
        return switch (shape) {
            case Circle c -> 0;
            case Rectangle r -> 4;
            case Square s -> 4;
            case Triangle t -> 3;
        };
    }

    public static String describe(Shape shape) {
        return switch (shape) {
            case Circle(double r) -> "circle r=" + r;
            // Guarded case must come before the general Rectangle case or it is unreachable.
            case Rectangle(double w, double h) when w == h -> "square " + w;
            case Rectangle(double w, double h) -> "rectangle " + w + "x" + h;
            case Square(double side) -> "square " + side;
            case Triangle(double a, double b, double c) -> "triangle " + a + "/" + b + "/" + c;
        };
    }

    public static Comparator<Shape> byAreaThenPerimeterThenKind() {
        return Comparator.comparingDouble(Shape::area)
                .thenComparingDouble(Shape::perimeter)
                .thenComparing(Shape::kind);
    }

    public static List<Shape> sorted(Collection<? extends Shape> shapes) {
        List<Shape> result = new ArrayList<>(shapes); // the wildcard is why we copy into a List<Shape>
        result.sort(byAreaThenPerimeterThenKind());
        return List.copyOf(result);
    }

    public static Optional<Shape> largest(Collection<? extends Shape> shapes) {
        return shapes.isEmpty() ? Optional.empty() : Optional.of(Collections.max(shapes, byAreaThenPerimeterThenKind()));
    }

    public static double totalArea(Collection<? extends Shape> shapes) {
        return shapes.stream().mapToDouble(Shape::area).sum();
    }

    public static Map<String, Double> totalAreaByKind(Collection<? extends Shape> shapes) {
        return shapes.stream().collect(Collectors.groupingBy(Shape::kind, Collectors.summingDouble(Shape::area)));
    }
}
