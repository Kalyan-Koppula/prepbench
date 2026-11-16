package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.junit.jupiter.api.Test;
import prepbench.week1.ShapeHierarchy.Circle;
import prepbench.week1.ShapeHierarchy.Rectangle;
import prepbench.week1.ShapeHierarchy.Shape;
import prepbench.week1.ShapeHierarchy.Square;
import prepbench.week1.ShapeHierarchy.Triangle;

class ShapeHierarchyTest {

    private static final double EPS = 1e-9;
    private static final Circle UNIT = new Circle(1);
    private static final Square SQ2 = new Square(2);
    private static final Rectangle R14 = new Rectangle(1, 4);
    private static final Triangle T345 = new Triangle(3, 4, 5);

    @Test
    void sealedHierarchyIsClosed() {
        assertTrue(Shape.class.isSealed());
        assertEquals(Set.of(Circle.class, Rectangle.class, Square.class, Triangle.class),
                Set.of(Shape.class.getPermittedSubclasses()));
        for (Class<?> c : Shape.class.getPermittedSubclasses()) {
            assertTrue(c.isRecord(), c + " should be a record");
        }
    }

    @Test
    void areaAndPerimeter() {
        assertEquals(Math.PI, UNIT.area(), EPS);
        assertEquals(2 * Math.PI, UNIT.perimeter(), EPS);
        assertEquals(4, SQ2.area(), EPS);
        assertEquals(8, SQ2.perimeter(), EPS);
        assertEquals(4, R14.area(), EPS);
        assertEquals(10, R14.perimeter(), EPS);
        assertEquals(6, T345.area(), EPS);
        assertEquals(12, T345.perimeter(), EPS);
        assertEquals(Math.sqrt(3) / 4, new Triangle(1, 1, 1).area(), EPS);
    }

    @Test
    void recordsValidateInTheirCompactConstructor() {
        assertThrows(IllegalArgumentException.class, () -> new Circle(0));
        assertThrows(IllegalArgumentException.class, () -> new Circle(-1));
        assertThrows(IllegalArgumentException.class, () -> new Circle(Double.NaN));
        assertThrows(IllegalArgumentException.class, () -> new Rectangle(1, 0));
        assertThrows(IllegalArgumentException.class, () -> new Rectangle(-2, 3));
        assertThrows(IllegalArgumentException.class, () -> new Square(0));
        assertThrows(IllegalArgumentException.class, () -> new Triangle(1, 2, 3), "degenerate: 1 + 2 == 3");
        assertThrows(IllegalArgumentException.class, () -> new Triangle(1, 1, 5));
        assertThrows(IllegalArgumentException.class, () -> new Triangle(5, 1, 1));
        assertThrows(IllegalArgumentException.class, () -> new Triangle(3, 4, -5));
    }

    @Test
    void kindComesFromTheDefaultMethod() {
        assertEquals("circle", UNIT.kind());
        assertEquals("rectangle", R14.kind());
        assertEquals("square", SQ2.kind());
        assertEquals("triangle", T345.kind());
        assertEquals("rectangle", new Rectangle(2, 2).kind(), "kind is about the type, not the measurements");
    }

    @Test
    void sidesIsExhaustive() {
        assertEquals(0, ShapeHierarchy.sides(UNIT));
        assertEquals(4, ShapeHierarchy.sides(R14));
        assertEquals(4, ShapeHierarchy.sides(SQ2));
        assertEquals(3, ShapeHierarchy.sides(T345));
    }

    @Test
    void describeDeconstructsRecordsAndUsesAGuardForSquareRectangles() {
        assertEquals("circle r=1.0", ShapeHierarchy.describe(UNIT));
        assertEquals("rectangle 1.0x4.0", ShapeHierarchy.describe(R14));
        assertEquals("square 2.0", ShapeHierarchy.describe(SQ2));
        assertEquals("square 2.0", ShapeHierarchy.describe(new Rectangle(2, 2)));
        assertEquals("triangle 3.0/4.0/5.0", ShapeHierarchy.describe(T345));
        assertEquals("circle r=2.5", ShapeHierarchy.describe(new Circle(2.5)));
    }

    @Test
    void recordEqualityIsStructuralAndPerType() {
        assertEquals(new Rectangle(2, 3), new Rectangle(2, 3));
        assertEquals(new Rectangle(2, 3).hashCode(), new Rectangle(2, 3).hashCode());
        assertNotEquals(new Rectangle(2, 3), new Rectangle(3, 2));
        // Same area, same perimeter, same shape on paper, different type: not equal, and records make this
        // symmetric by construction because they are final and cannot extend each other.
        assertNotEquals(new Rectangle(2, 2), SQ2);
        assertNotEquals(SQ2, new Rectangle(2, 2));
        assertEquals(new Rectangle(2, 2).area(), SQ2.area(), EPS);
    }

    @Test
    void theInheritancePitfallRecordsAvoid() {
        // A hand-written equals using instanceof in a non-final class breaks symmetry once a subclass adds
        // state. Records cannot be extended, so this cannot happen to them.
        class Point {
            final int x;
            final int y;
            Point(int x, int y) { this.x = x; this.y = y; }
            @Override public boolean equals(Object o) { return o instanceof Point p && p.x == x && p.y == y; }
            @Override public int hashCode() { return 31 * x + y; }
        }
        class ColorPoint extends Point {
            final String color;
            ColorPoint(int x, int y, String color) { super(x, y); this.color = color; }
            @Override public boolean equals(Object o) { return o instanceof ColorPoint cp && super.equals(o) && cp.color.equals(color); }
        }
        Point p = new Point(1, 2);
        ColorPoint cp = new ColorPoint(1, 2, "red");
        assertTrue(p.equals(cp), "Point sees a ColorPoint as just a Point...");
        assertFalse(cp.equals(p), "...but ColorPoint disagrees: the symmetry rule of equals is violated");
    }

    @Test
    void comparatorOrdersByAreaThenPerimeterThenKind() {
        Comparator<Shape> cmp = ShapeHierarchy.byAreaThenPerimeterThenKind();
        assertTrue(cmp.compare(UNIT, SQ2) < 0, "area 3.14 < 4");
        assertTrue(cmp.compare(SQ2, R14) < 0, "equal area 4: perimeter 8 < 10");
        assertTrue(cmp.compare(new Rectangle(2, 2), SQ2) < 0, "equal area and perimeter: \"rectangle\" < \"square\"");
        assertEquals(0, cmp.compare(SQ2, new Square(2)));
        assertTrue(cmp.compare(T345, R14) > 0);
    }

    @Test
    void sortedAndLargestAcceptSubtypeCollections() {
        List<Shape> all = List.of(T345, R14, UNIT, SQ2);
        assertEquals(List.of(UNIT, SQ2, R14, T345), ShapeHierarchy.sorted(all));
        assertEquals(Optional.of(T345), ShapeHierarchy.largest(all));
        assertEquals(Optional.empty(), ShapeHierarchy.largest(List.of()));
        assertEquals(List.of(), ShapeHierarchy.sorted(Set.of()));

        List<Circle> circles = List.of(new Circle(3), new Circle(1), new Circle(2));
        assertEquals(List.of(new Circle(1), new Circle(2), new Circle(3)), ShapeHierarchy.sorted(circles));
        assertEquals(Optional.of(new Circle(3)), ShapeHierarchy.largest(circles));
    }

    @Test
    void sortedDoesNotMutateItsInput() {
        List<Shape> input = new java.util.ArrayList<>(List.of(T345, UNIT));
        ShapeHierarchy.sorted(input);
        assertEquals(List.of(T345, UNIT), input);
    }

    @Test
    void totals() {
        assertEquals(Math.PI + 4 + 4 + 6, ShapeHierarchy.totalArea(List.of(UNIT, SQ2, R14, T345)), EPS);
        assertEquals(0, ShapeHierarchy.totalArea(List.of()), EPS);
        Map<String, Double> byKind = ShapeHierarchy.totalAreaByKind(List.of(UNIT, SQ2, R14, T345, new Square(1)));
        assertEquals(Set.of("circle", "square", "rectangle", "triangle"), byKind.keySet());
        assertEquals(5, byKind.get("square"), EPS);
        assertEquals(4, byKind.get("rectangle"), EPS);
        assertEquals(Math.PI, byKind.get("circle"), EPS);
        assertEquals(Map.of(), ShapeHierarchy.totalAreaByKind(List.of()));
    }
}
