package prepbench.week1;

import java.util.List;
import java.util.OptionalInt;

/**
 * Exceptions kata: a checked hierarchy for division plus an AutoCloseable that logs its lifecycle.
 */
public final class SafeDivide {

    private SafeDivide() {}

    public static class CalculationException extends Exception {
        public CalculationException(String message) {
            super(message);
        }

        public CalculationException(String message, Throwable cause) {
            super(message, cause);
        }
    }

    public static final class DivisionByZeroException extends CalculationException {
        public DivisionByZeroException(String message) {
            super(message);
        }
    }

    public static final class OverflowException extends CalculationException {
        public OverflowException(String message) {
            super(message);
        }
    }

    public static int divide(int a, int b) throws CalculationException {
        if (b == 0) throw new DivisionByZeroException(a + " / 0");
        // The one int division that overflows: -2^31 / -1 = 2^31, which does not fit.
        if (a == Integer.MIN_VALUE && b == -1) throw new OverflowException(a + " / " + b + " overflows int");
        return a / b;
    }

    public static OptionalInt tryDivide(int a, int b) {
        try {
            return OptionalInt.of(divide(a, b));
        } catch (CalculationException e) {
            return OptionalInt.empty();
        }
    }

    public static int divideOrDefault(int a, int b, int fallback) {
        return tryDivide(a, b).orElse(fallback);
    }

    public static int parseAndDivide(String a, String b) throws CalculationException {
        int x;
        int y;
        try {
            x = Integer.parseInt(a);
            y = Integer.parseInt(b);
        } catch (NumberFormatException e) {
            throw new CalculationException("not an int: " + e.getMessage(), e);
        }
        return divide(x, y);
    }

    public static final class Resource implements AutoCloseable {
        private final String name;
        private final List<String> log;
        private final boolean failOnClose;
        private boolean closed;

        public Resource(String name, List<String> log, boolean failOnClose) {
            this.name = name;
            this.log = log;
            this.failOnClose = failOnClose;
            log.add("open " + name);
        }

        public void use() {
            if (closed) throw new IllegalStateException(name + " is closed");
            log.add("use " + name);
        }

        @Override
        public void close() {
            if (closed) return;
            closed = true;
            log.add("close " + name);
            if (failOnClose) throw new IllegalStateException("close failed: " + name);
        }
    }

    public static List<String> useTwo(List<String> log) {
        try (Resource a = new Resource("a", log, false); Resource b = new Resource("b", log, false)) {
            a.use();
            b.use();
        }
        return log;
    }

    public static void failWhileUsing(List<String> log) throws CalculationException {
        try (Resource r = new Resource("r", log, true)) {
            r.use();
            throw new DivisionByZeroException("boom");
        }
        // close() runs before the exception leaves; its own failure is added via addSuppressed.
    }

    public static int tryCatchFinally(List<String> log, boolean fail) {
        try {
            log.add("try");
            if (fail) throw new IllegalStateException("fail");
            return 1;
        } catch (IllegalStateException e) {
            log.add("catch");
            return 2;
        } finally {
            log.add("finally"); // runs after the return value is computed, before the caller sees it
        }
    }

    public static void rethrowWithFinally(List<String> log) {
        try {
            log.add("try");
            throw new DivisionByZeroException("zero");
        } catch (CalculationException e) {
            log.add("catch");
            throw new IllegalStateException("wrapped", e);
        } finally {
            log.add("finally");
        }
    }
}
